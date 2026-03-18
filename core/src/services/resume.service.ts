import { getSession } from '../config/database';
import { mongoDBService } from './mongodb.service';
import { vectorService } from './vector.service';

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
 * Very lightweight resume text parser.
 *
 * A production system would use a dedicated NLP service (e.g. an LLM call
 * or a library like `resume-parser`). This implementation uses regex heuristics
 * so that the endpoint works out-of-the-box with zero additional dependencies.
 */
export class ResumeService {
    parseResumeText(text: string): ParsedResume {
        const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

        const parsed: ParsedResume = {
            skills: [],
            experience: [],
            education: [],
        };

        // ── Basic contact extraction ──────────────────────────────────────────
        const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) parsed.email = emailMatch[0];

        const phoneMatch = text.match(/(?:\+?\d[\d\s\-().]{7,}\d)/);
        if (phoneMatch) parsed.phone = phoneMatch[0].trim();

        const linkedinMatch = text.match(/linkedin\.com\/in\/[\w-]+/i);
        if (linkedinMatch) parsed.linkedinUrl = `https://${linkedinMatch[0]}`;

        const githubMatch = text.match(/github\.com\/[\w-]+/i);
        if (githubMatch) parsed.githubUrl = `https://${githubMatch[0]}`;

        // First non-empty line that isn't an email/phone is treated as the name
        for (const line of lines) {
            if (!line.match(/[@\d]/) && line.length > 2 && line.length < 60) {
                parsed.name = line;
                break;
            }
        }

        // ── Section detection ─────────────────────────────────────────────────
        const skillsKeywords = /^(skills|technical skills|core competencies|technologies|tech stack)/i;
        const expKeywords = /^(experience|work experience|professional experience|employment)/i;
        const eduKeywords = /^(education|academic background|qualifications)/i;
        const summaryKeywords = /^(summary|profile|about|objective|career objective)/i;

        type Section = 'none' | 'skills' | 'experience' | 'education' | 'summary';
        let section: Section = 'none';
        const sectionContent: Record<string, string[]> = {
            skills: [], experience: [], education: [], summary: [],
        };

        for (const line of lines) {
            if (skillsKeywords.test(line)) { section = 'skills'; continue; }
            if (expKeywords.test(line)) { section = 'experience'; continue; }
            if (eduKeywords.test(line)) { section = 'education'; continue; }
            if (summaryKeywords.test(line)) { section = 'summary'; continue; }
            if (section !== 'none') sectionContent[section].push(line);
        }

        // ── Skills ────────────────────────────────────────────────────────────
        const skillText = sectionContent.skills.join(' ');
        parsed.skills = skillText
            .split(/[,|•·\n]+/)
            .map((s) => s.trim())
            .filter((s) => s.length > 1 && s.length < 40);

        // ── Summary ───────────────────────────────────────────────────────────
        if (sectionContent.summary.length > 0) {
            parsed.summary = sectionContent.summary.join(' ');
        }

        // ── Experience (simple block detection) ───────────────────────────────
        // Looks for lines that look like "Role at Company" or standalone company-name lines
        const expLines = sectionContent.experience;
        let i = 0;
        while (i < expLines.length) {
            const line = expLines[i];
            const atMatch = line.match(/^(.+?)\s+(?:at|@|–|-)\s+(.+)$/i);
            if (atMatch) {
                parsed.experience.push({
                    role: atMatch[1].trim(),
                    company: atMatch[2].trim(),
                    duration: expLines[i + 1] || '',
                    description: expLines[i + 2] || '',
                });
                i += 3;
            } else {
                i++;
            }
        }

        // ── Education ─────────────────────────────────────────────────────────
        const eduLines = sectionContent.education;
        let j = 0;
        while (j < eduLines.length) {
            const line = eduLines[j];
            const degreeMatch = line.match(/(B\.?Tech|M\.?Tech|BCA|MCA|B\.?E|M\.?E|MBA|Ph\.?D|Bachelor|Master|Diploma)/i);
            if (degreeMatch) {
                const yearMatch = line.match(/\b(19|20)\d{2}\b/);
                parsed.education.push({
                    institution: eduLines[j + 1] || line,
                    degree: degreeMatch[0],
                    field: line.replace(degreeMatch[0], '').replace(/[^a-zA-Z ]/g, '').trim() || 'Computer Science',
                    year: yearMatch ? yearMatch[0] : '',
                });
                j += 2;
            } else {
                j++;
            }
        }

        return parsed;
    }

    async saveResumeToProfile(userId: string, text: string): Promise<ParsedResume> {
        const parsed = this.parseResumeText(text);

        // 1. Persist raw + parsed data to MongoDB
        await mongoDBService.saveResumeData(userId, text, parsed as unknown as Record<string, unknown>);

        // 2. Index resume summary in vector store for semantic retrieval
        const indexText = [
            parsed.name,
            parsed.summary,
            parsed.skills.join(' '),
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

            // Experience
            for (const exp of parsed.experience) {
                await session.run(
                    `
                    MATCH (u:User {userId: $userId})
                    MERGE (e:Experience {company: $company, role: $role, duration: $duration})
                    ON CREATE SET e.id = randomUUID(), e.description = $description
                    ON MATCH  SET e.description = $description
                    MERGE (u)-[:HAS_EXPERIENCE]->(e)
                    `,
                    exp
                );
            }

            // Education
            for (const edu of parsed.education) {
                await session.run(
                    `
                    MATCH (u:User {userId: $userId})
                    MERGE (d:Education {institution: $institution, degree: $degree, field: $field})
                    ON CREATE SET d.id = randomUUID(), d.year = $year
                    ON MATCH  SET d.year = $year
                    MERGE (u)-[:HAS_EDUCATION]->(d)
                    `,
                    edu
                );
            }
        } finally {
            await session.close();
        }

        return parsed;
    }
}

export const resumeService = new ResumeService();
