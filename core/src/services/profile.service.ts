import { getSession } from '../config/database';
import { gitHubService } from './github.service';
import { vectorService } from './vector.service';

export interface ProfileNode {
    id: string;
    label: string;
    [key: string]: string | number | boolean | null;
}

export interface ProfileLink {
    source: string;
    target: string;
    label: string;
}

export interface ProfileGraph {
    nodes: ProfileNode[];
    links: ProfileLink[];
}

export interface ProfileUpdateData {
    name?: string;
    email?: string;
    [key: string]: string | number | boolean | null | undefined;
}

export interface ExperienceEntry {
    company: string;
    role: string;
    duration: string;
    description?: string;
}

export interface EducationEntry {
    institution: string;
    degree: string;
    field: string;
    year?: string;
}

export interface AgentProfileData {
    name?: string;
    email?: string;
    skills?: string[];
    experience?: ExperienceEntry[];
    education?: EducationEntry[];
}

export interface FullProfile {
    name?: string;
    email?: string;
    linkedinUrl?: string;
    githubUrl?: string;
    skills: string[];
    experience: { company: string; role: string; duration: string; description?: string }[];
    education: { institution: string; degree: string; field: string; year?: string }[];
}

export class ProfileService {
    async getProfile(userId: string) {
        const session = getSession();
        try {
            console.debug(`[Profile] Fetching profile for user: ${userId}`);

            const result = await session.run(
                `
        MATCH (u:User {userId: $userId})
        RETURN u
        `,
                { userId }
            );

            if (result.records.length === 0) {
                console.debug(`[Profile] No profile found for user: ${userId}`);
                return null;
            }

            const userNode = result.records[0].get('u');
            const profile = userNode.properties;

            console.debug(`[Profile] Profile found for user: ${userId}`);
            return profile;
        } catch (error) {
            console.error(`[Profile] Error fetching profile:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    /**
     * Fetch the user's full profile including connected Skills, Experience,
     * and Education nodes.  Used by the interview context webhook so the agent
     * can ask personalised questions.
     */
    async getFullProfile(userId: string): Promise<FullProfile | null> {
        const session = getSession();
        try {
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:HAS_SKILL]->(s:Skill)
                OPTIONAL MATCH (u)-[:HAS_EXPERIENCE]->(e:Experience)
                OPTIONAL MATCH (u)-[:HAS_EDUCATION]->(edu:Education)
                RETURN u,
                       collect(DISTINCT s.name)               AS skills,
                       collect(DISTINCT {
                           company:     e.company,
                           role:        e.role,
                           duration:    e.duration,
                           description: e.description
                       })                                      AS experience,
                       collect(DISTINCT {
                           institution: edu.institution,
                           degree:      edu.degree,
                           field:       edu.field,
                           year:        edu.year
                       })                                      AS education
                `,
                { userId }
            );

            if (result.records.length === 0) return null;

            const r = result.records[0];
            const u = r.get('u')?.properties ?? {};

            const skills: string[] = (r.get('skills') as (string | null)[]).filter(Boolean) as string[];

            const experience = (r.get('experience') as Record<string, unknown>[])
                .filter((e) => e.company)
                .map((e) => ({
                    company: String(e.company ?? ''),
                    role: String(e.role ?? ''),
                    duration: String(e.duration ?? ''),
                    ...(e.description ? { description: String(e.description) } : {}),
                }));

            const education = (r.get('education') as Record<string, unknown>[])
                .filter((e) => e.institution)
                .map((e) => ({
                    institution: String(e.institution ?? ''),
                    degree: String(e.degree ?? ''),
                    field: String(e.field ?? ''),
                    ...(e.year ? { year: String(e.year) } : {}),
                }));

            return {
                name: u.name,
                email: u.email,
                linkedinUrl: u.linkedinUrl,
                githubUrl: u.githubUrl,
                skills,
                experience,
                education,
            };
        } catch (error) {
            console.error(`[Profile] Error fetching full profile:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async updateProfile(userId: string, data: ProfileUpdateData) {
        const session = getSession();
        try {
            console.debug(`[Profile] Updating profile for user: ${userId}`);

            await session.run(
                `
        MERGE (u:User {userId: $userId})
        SET u += $data
        SET u.updatedAt = datetime()
        RETURN u
        `,
                { userId, data }
            );

            console.debug(`[Profile] Profile updated successfully for user: ${userId}`);
            return { success: true };
        } catch (error) {
            console.error(`[Profile] Error updating profile:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async getProfileGraph(userId: string): Promise<ProfileGraph> {
        const session = getSession();
        try {
            console.debug(`[Profile:Graph] Fetching graph for user ${userId}`);

            const result = await session.run(
                `
        MATCH (u:User {userId: $userId})
        OPTIONAL MATCH (u)-[r]->(connected)
        RETURN u, r, connected
        `,
                { userId }
            );

            console.debug(`[Profile:Graph] Query returned ${result.records.length} records`);

            const nodes: ProfileNode[] = [];
            const links: ProfileLink[] = [];
            const nodeMap = new Map<string, ProfileNode>();

            result.records.forEach((record: import('neo4j-driver').Record, index: number) => {
                // Add user node
                const userNode = record.get('u');
                if (userNode && !nodeMap.has(userNode.properties.userId)) {
                    const node: ProfileNode = {
                        id: userNode.properties.userId,
                        label: userNode.labels[0] || 'User',
                        ...userNode.properties,
                    };
                    nodeMap.set(node.id, node);
                    nodes.push(node);
                    console.debug(`[Profile:Graph] User node added:`, userNode.properties);
                }

                // Add connected nodes and relationships
                const rel = record.get('r');
                const connectedNode = record.get('connected');

                if (connectedNode && rel) {
                    const nodeId = connectedNode.properties.id ||
                        connectedNode.properties.name ||
                        connectedNode.properties.title ||
                        connectedNode.identity.toString();

                    console.debug(`[Profile:Graph] Record ${index}: Relationship ${rel.type} -> ${connectedNode.labels[0]} (id: ${nodeId})`);

                    if (!nodeMap.has(nodeId)) {
                        const node: ProfileNode = {
                            id: nodeId,
                            label: connectedNode.labels[0] || 'Node',
                            ...connectedNode.properties,
                        };
                        nodeMap.set(nodeId, node);
                        nodes.push(node);
                    }

                    // Add relationship
                    links.push({
                        source: userNode.properties.userId,
                        target: nodeId,
                        label: rel.type,
                    });
                }
            });

            console.debug(`[Profile:Graph] Returning ${nodes.length} nodes and ${links.length} links`);
            return { nodes, links };
        } catch (error) {
            console.error(`[Profile] Error fetching graph:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async saveAgentProfile(userId: string, profileData: AgentProfileData): Promise<ProfileGraph> {
        const session = getSession();
        try {
            console.debug(`[Agent] Saving profile for user: ${userId}`, profileData);

            // Create or update User node
            if (profileData.name || profileData.email) {
                await session.run(
                    `
                    MERGE (u:User {userId: $userId})
                    SET u.name = COALESCE($name, u.name)
                    SET u.email = COALESCE($email, u.email)
                    SET u.updatedAt = datetime()
                    RETURN u
                    `,
                    {
                        userId,
                        name: profileData.name,
                        email: profileData.email,
                    }
                );
                console.debug(`[Agent] User node created/updated`);
            }

            // Add Skills
            if (profileData.skills && Array.isArray(profileData.skills)) {
                for (const skill of profileData.skills) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (s:Skill {name: $skillName})
                        MERGE (u)-[:HAS_SKILL]->(s)
                        `,
                        { userId, skillName: skill }
                    );
                }
                console.debug(`[Agent] Added ${profileData.skills.length} skills`);
            }

            // Add Experience
            if (profileData.experience && Array.isArray(profileData.experience)) {
                for (const exp of profileData.experience) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (e:Experience {
                            company: $company,
                            role: $role,
                            duration: $duration
                        })
                        ON CREATE SET e.id = randomUUID(), e.description = $description
                        ON MATCH SET e.description = $description
                        MERGE (u)-[:HAS_EXPERIENCE]->(e)
                        `,
                        {
                            userId,
                            company: exp.company,
                            role: exp.role,
                            duration: exp.duration,
                            description: exp.description,
                        }
                    );
                }
                console.debug(`[Agent] Added/Updated ${profileData.experience.length} experiences`);
            }

            // Add Education
            if (profileData.education && Array.isArray(profileData.education)) {
                for (const edu of profileData.education) {
                    await session.run(
                        `
                        MATCH (u:User {userId: $userId})
                        MERGE (e:Education {
                            institution: $institution,
                            degree: $degree,
                            field: $field
                        })
                        ON CREATE SET e.id = randomUUID(), e.year = $year
                        ON MATCH SET e.year = $year
                        MERGE (u)-[:HAS_EDUCATION]->(e)
                        `,
                        {
                            userId,
                            institution: edu.institution,
                            degree: edu.degree,
                            field: edu.field,
                            year: edu.year,
                        }
                    );
                }
                console.debug(`[Agent] Added/Updated ${profileData.education.length} education entries`);
            }

            // Return the updated graph
            const graph = await this.getProfileGraph(userId);
            console.debug(`[Agent] Profile saved successfully. Graph has ${graph.nodes.length} nodes`);
            return graph;
        } catch (error) {
            console.error(`[Agent] Error saving profile:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const profileService = new ProfileService();

// ────────────────────────────────────────────────────────────────────────────
// Skill graph & learning path
// ────────────────────────────────────────────────────────────────────────────

export interface SkillGraphNode {
    id: string;
    label: string;
    type: 'user' | 'skill' | 'practiced';
    avgScore?: number;
    sessions?: number;
    lastScore?: number;
}

export interface SkillGraphLink {
    source: string;
    target: string;
    type: 'HAS_SKILL' | 'PRACTICED';
    avgScore?: number;
}

export interface SkillGraph {
    nodes: SkillGraphNode[];
    links: SkillGraphLink[];
}

export interface LearningPathItem {
    topic: string;
    currentScore: number;
    sessions: number;
    reason: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const PROFICIENT_THRESHOLD = 70;
const WEAK_THRESHOLD = 40;

export class SkillGraphService {
    /**
     * Returns a D3-ready skill graph for the user.
     * Combines HAS_SKILL edges (profile skills) and PRACTICED edges (interview history).
     */
    async getSkillGraph(userId: string): Promise<SkillGraph> {
        const session = getSession();
        try {
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:HAS_SKILL]->(s:Skill)
                OPTIONAL MATCH (u)-[p:PRACTICED]->(ps:Skill)
                RETURN
                    u.userId AS userId,
                    u.name   AS userName,
                    collect(DISTINCT {name: s.name}) AS profileSkills,
                    collect(DISTINCT {
                        name:      ps.name,
                        avgScore:  p.avgScore,
                        sessions:  p.sessions,
                        lastScore: p.lastScore
                    }) AS practicedSkills
                `,
                { userId }
            );

            if (result.records.length === 0) {
                return { nodes: [], links: [] };
            }

            const r = result.records[0];
            const userName: string = r.get('userName') || 'Me';

            const nodes: SkillGraphNode[] = [];
            const links: SkillGraphLink[] = [];
            const seen = new Set<string>();

            // User centre node
            nodes.push({ id: userId, label: userName, type: 'user' });

            // Profile skills (HAS_SKILL)
            const profileSkills = (r.get('profileSkills') as { name: string | null }[])
                .filter((s) => s.name);
            for (const s of profileSkills) {
                const id = `skill:${s.name}`;
                if (!seen.has(id)) {
                    nodes.push({ id, label: s.name!, type: 'skill' });
                    seen.add(id);
                }
                links.push({ source: userId, target: id, type: 'HAS_SKILL' });
            }

            // Practiced skills (PRACTICED from interview history)
            const practicedSkills = (r.get('practicedSkills') as {
                name: string | null;
                avgScore: number | null;
                sessions: number | null;
                lastScore: number | null;
            }[]).filter((s) => s.name);

            for (const s of practicedSkills) {
                const id = `skill:${s.name}`;
                if (!seen.has(id)) {
                    nodes.push({
                        id,
                        label: s.name!,
                        type: 'practiced',
                        avgScore: s.avgScore ?? undefined,
                        sessions: s.sessions ?? undefined,
                        lastScore: s.lastScore ?? undefined,
                    });
                    seen.add(id);
                } else {
                    // Enrich existing node with practice data
                    const existing = nodes.find((n) => n.id === id);
                    if (existing) {
                        existing.avgScore = s.avgScore ?? undefined;
                        existing.sessions = s.sessions ?? undefined;
                        existing.lastScore = s.lastScore ?? undefined;
                        if (existing.type === 'skill') existing.type = 'practiced';
                    }
                }
                links.push({
                    source: userId,
                    target: id,
                    type: 'PRACTICED',
                    avgScore: s.avgScore ?? undefined,
                });
            }

            return { nodes, links };
        } catch (error) {
            console.error('[SkillGraph] Error:', error);
            throw error;
        } finally {
            await session.close();
        }
    }

    /**
     * Returns 3–5 recommended topics the user should focus on, ordered by
     * lowest average score first.  Topics the user has never practiced are
     * included with a score of 0.
     */
    async getLearningPath(userId: string): Promise<LearningPathItem[]> {
        const session = getSession();
        try {
            // Fetch practiced topics with their running avg
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[p:PRACTICED]->(s:Skill)
                RETURN
                    collect({
                        name:     s.name,
                        avgScore: p.avgScore,
                        sessions: p.sessions
                    }) AS practiced
                `,
                { userId }
            );

            if (result.records.length === 0) return [];

            const practiced = (result.records[0].get('practiced') as {
                name: string | null;
                avgScore: number | null;
                sessions: number | null;
            }[]).filter((x) => x.name);

            // Weak topics: practiced but avg < 70
            const weak: LearningPathItem[] = practiced
                .filter((x) => (x.avgScore ?? 0) < PROFICIENT_THRESHOLD)
                .map((x) => ({
                    topic: x.name!,
                    currentScore: Math.round(x.avgScore ?? 0),
                    sessions: x.sessions ?? 0,
                    reason: (x.avgScore ?? 0) < WEAK_THRESHOLD ? 'Needs significant work' : 'Room to improve',
                }))
                .sort((a, b) => a.currentScore - b.currentScore);

            return weak.slice(0, 5);
        } catch (error) {
            console.error('[LearningPath] Error:', error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const skillGraphService = new SkillGraphService();

// ────────────────────────────────────────────────────────────────────────────
// Profile completeness
// ────────────────────────────────────────────────────────────────────────────

export class ProfileCompletenessService {
    async getProfileCompleteness(userId: string): Promise<{
        score: number;
        checks: Record<string, boolean>;
    }> {
        const session = getSession();
        try {
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                OPTIONAL MATCH (u)-[:HAS_SKILL]->(s:Skill)
                OPTIONAL MATCH (u)-[:HAS_EXPERIENCE]->(e:Experience)
                OPTIONAL MATCH (u)-[:HAS_EDUCATION]->(edu:Education)
                OPTIONAL MATCH (u)-[:COMPLETED]->(i:Interview)
                RETURN
                    u.name        AS name,
                    u.email       AS email,
                    u.linkedinUrl AS linkedinUrl,
                    u.githubUrl   AS githubUrl,
                    count(DISTINCT s)   AS skillCount,
                    count(DISTINCT e)   AS expCount,
                    count(DISTINCT edu) AS eduCount,
                    count(DISTINCT i)   AS interviewCount
                `,
                { userId }
            );

            if (result.records.length === 0) {
                return { score: 0, checks: {} };
            }

            const r = result.records[0];
            const checks = {
                hasName: Boolean(r.get('name')),
                hasEmail: Boolean(r.get('email')),
                hasLinkedIn: Boolean(r.get('linkedinUrl')),
                hasGitHub: Boolean(r.get('githubUrl')),
                hasSkills: (r.get('skillCount')?.toNumber() ?? 0) > 0,
                hasExperience: (r.get('expCount')?.toNumber() ?? 0) > 0,
                hasEducation: (r.get('eduCount')?.toNumber() ?? 0) > 0,
                hasCompletedInterview: (r.get('interviewCount')?.toNumber() ?? 0) > 0,
            };

            const passed = Object.values(checks).filter(Boolean).length;
            const score = Math.round((passed / Object.keys(checks).length) * 100);

            return { score, checks };
        } catch (error) {
            console.error(`[Profile] Error calculating completeness:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const profileCompletenessService = new ProfileCompletenessService();

// ────────────────────────────────────────────────────────────────────────────
// Skill management
// ────────────────────────────────────────────────────────────────────────────

export class SkillService {
    async removeSkill(userId: string, skillName: string): Promise<boolean> {
        const session = getSession();
        try {
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})-[r:HAS_SKILL]->(s:Skill {name: $skillName})
                DELETE r
                RETURN count(r) AS deleted
                `,
                { userId, skillName }
            );
            return (result.records[0]?.get('deleted')?.toNumber() ?? 0) > 0;
        } catch (error) {
            console.error(`[Profile] Error removing skill:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const skillService = new SkillService();

// ────────────────────────────────────────────────────────────────────────────
// GitHub integration
// ────────────────────────────────────────────────────────────────────────────

export class GitHubProfileService {
    async linkGitHub(userId: string, githubUsername: string): Promise<Record<string, unknown>> {
        const result = await gitHubService.scrapeProfile(githubUsername);

        // Persist GitHub-derived skills to Neo4j
        const session = getSession();
        try {
            await session.run(
                `
                MERGE (u:User {userId: $userId})
                SET u.githubUrl   = $githubUrl
                SET u.githubLogin = $login
                SET u.updatedAt   = datetime()
                RETURN u
                `,
                {
                    userId,
                    githubUrl: result.profile.html_url,
                    login: result.profile.login,
                }
            );

            for (const lang of result.languages) {
                await session.run(
                    `
                    MATCH (u:User {userId: $userId})
                    MERGE (s:Skill {name: $skill})
                    MERGE (u)-[:HAS_SKILL]->(s)
                    `,
                    { userId, skill: lang }
                );
            }
        } finally {
            await session.close();
        }

        // Index in vector store so the interview agent can retrieve relevant context
        const indexText = [
            result.profile.bio,
            result.languages.join(' '),
            result.topics.join(' '),
        ].filter(Boolean).join(' ');
        if (indexText.trim()) {
            vectorService.upsert(`github:${userId}`, indexText, { userId, type: 'github' });
        }

        return {
            githubUrl: result.profile.html_url,
            languages: result.languages,
            topics: result.topics,
            topRepos: result.topRepos,
        };
    }
}

export const gitHubProfileService = new GitHubProfileService();

// ────────────────────────────────────────────────────────────────────────────
// LinkedIn URL storage (scraping LinkedIn is against their ToS;
// we store the URL so the AI agent can reference it during the interview)
// ────────────────────────────────────────────────────────────────────────────

export class LinkedInProfileService {
    async saveLinkedInUrl(userId: string, linkedinUrl: string): Promise<void> {
        const session = getSession();
        try {
            await session.run(
                `
                MERGE (u:User {userId: $userId})
                SET u.linkedinUrl = $linkedinUrl
                SET u.updatedAt   = datetime()
                `,
                { userId, linkedinUrl }
            );
        } finally {
            await session.close();
        }
    }
}

export const linkedInProfileService = new LinkedInProfileService();
