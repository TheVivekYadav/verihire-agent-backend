import { getSession } from '../config/database';
import { mongoDBService } from './mongodb.service';
import { vectorService } from './vector.service';
import { OpenAI } from 'openai';

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'fake_key_to_prevent_startup_crash'
});

export interface ParsedResume {
    name?: string;
    email?: string;
    phone?: string;
    skills: string[];
    experience: {
        company: string;
        role: string;
        duration: string;
        description: string;
    }[];
    education: {
        institution: string;
        degree: string;
        field: string;
        year: string;
    }[];
    linkedinUrl?: string;
    githubUrl?: string;
    summary?: string;
}

/**
 * Intelligent resume parser utilizing OpenAI.
 */
export class ResumeService {
    async parseResumeText(text: string): Promise<ParsedResume> {
        if (!process.env.OPENAI_API_KEY) {
            console.warn('⚠ OPENAI_API_KEY not set - unable to intelligently parse the resume');
            return { skills: [], experience: [], education: [] };
        }

        try {
            const response = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                response_format: { type: 'json_object' },
                messages: [
                    {
                        role: 'system',
                        content: `You are an expert HR resume parser. Given a chunk of extracted resume text, you must extract ALL relevant information and output strictly a JSON object matching this schema interface:
export interface ParsedResume {
    name?: string;
    email?: string;
    phone?: string;
    skills: string[]; // an array of technical and soft skills
    experience: {
        company: string;
        role: string;
        duration: string;
        description: string;
    }[];
    education: {
        institution: string;
        degree: string;
        field: string;
        year: string;
    }[];
    linkedinUrl?: string; // must start with https:// if it exists
    githubUrl?: string; // must start with https:// if it exists
    summary?: string; // a short professional summary
}
Ensure the output is ONLY this JSON object and nothing else. Extract as much rich detail as possible.`
                    },
                    {
                        role: 'user',
                        content: text,
                    }
                ]
            });

            const parsedContent = response.choices[0].message.content;
            if (parsedContent) {
                return JSON.parse(parsedContent) as ParsedResume;
            }
        } catch (error) {
            console.error('[OpenAI Resume Parse Error]', error);
        }

        // Fallback on failure
        return { skills: [], experience: [], education: [] };
    }

    async saveResumeToProfile(userId: string, text: string): Promise<ParsedResume> {
        const parsed = await this.parseResumeText(text);

        // 1. Persist raw + parsed data to MongoDB
        await mongoDBService.saveResumeData(userId, text, parsed as unknown as Record<string, unknown>);

        // 2. Index resume summary in vector store for semantic retrieval
        const indexText = [
            parsed.name,
            parsed.summary,
            parsed.skills?.join(' ') || '',
        ].filter(Boolean).join(' ');
        
        if (indexText.trim()) {
            await vectorService.upsert(`resume:${userId}`, indexText, { userId, type: 'resume' });
        }

        // 3. Write structured data to Neo4j (graph DB)
        const session = getSession();
        try {
            // Create / update User node
            if (parsed.name || parsed.email) {
                await session.run(
                    `
                    MERGE (u:User {userId: $userId})
                    SET u.name = COALESCE($name, u.name)
                    SET u.email = COALESCE($email, u.email)
                    SET u.phone = COALESCE($phone, u.phone)
                    SET u.linkedinUrl = COALESCE($linkedinUrl, u.linkedinUrl)
                    SET u.githubUrl = COALESCE($githubUrl, u.githubUrl)
                    SET u.summary = COALESCE($summary, u.summary)
                    SET u.updatedAt = datetime()
                    RETURN u
                    `,
                    {
                        userId,
                        name: parsed.name ?? null,
                        email: parsed.email ?? null,
                        phone: parsed.phone ?? null,
                        linkedinUrl: parsed.linkedinUrl ?? null,
                        githubUrl: parsed.githubUrl ?? null,
                        summary: parsed.summary ?? null,
                    }
                );
            }

            // Skills
            if (Array.isArray(parsed.skills)) {
                for (const skill of parsed.skills) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (s:Skill {name: $skill})
                        MERGE (u)-[:HAS_SKILL]->(s)
                        `,
                        { userId, skill }
                    );
                }
            }

            // Experience
            if (Array.isArray(parsed.experience)) {
                for (const exp of parsed.experience) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (e:Experience {company: $company, role: $role, duration: $duration})
                        ON CREATE SET e.id = randomUUID(), e.description = $description
                        ON MATCH  SET e.description = $description
                        MERGE (u)-[:HAS_EXPERIENCE]->(e)
                        `,
                        { ...exp, userId }
                    );
                }
            }

            // Education
            if (Array.isArray(parsed.education)) {
                for (const edu of parsed.education) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (d:Education {institution: $institution, degree: $degree, field: $field})
                        ON CREATE SET d.id = randomUUID(), d.year = $year
                        ON MATCH  SET d.year = $year
                        MERGE (u)-[:HAS_EDUCATION]->(d)
                        `,
                        { ...edu, userId }
                    );
                }
            }
        } finally {
            await session.close();
        }

        return parsed;
    }
}

export const resumeService = new ResumeService();
