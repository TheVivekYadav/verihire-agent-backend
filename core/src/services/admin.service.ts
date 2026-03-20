/**
 * Admin Service
 *
 * Provides admin-only operations for managing interview types,
 * knowledge base entries, and viewing global system statistics.
 *
 * Interview Types let admins define custom interview categories
 * (e.g. "Operating Systems") with associated knowledge base materials
 * that the voice agent can draw from during interviews.
 *
 * Knowledge Base entries are indexed into the vector store so the
 * agent can retrieve semantically relevant context per interview type.
 */

import { getMongoDB } from '../config/mongodb';
import { getSession } from '../config/database';
import { vectorService } from './vector.service';
import { getClerkClient } from '../config/clerk';
import { livekitConfig } from '../config/livekit';
import { RoomServiceClient, AccessToken } from 'livekit-server-sdk';
import type { Integer } from 'neo4j-driver';

// ── Interfaces ─────────────────────────────────────────────────────────────────

export interface AgentConfig {
    id: string;
    name: string;
    description: string;
    llmModel: string;                   // e.g. "gpt-4o-mini", "gpt-4o"
    sttModel: string;                   // e.g. "nova-3", "nova-2"
    ttsVoice: string;                   // e.g. "alloy", "nova", "echo"
    temperature?: number;               // 0.0 – 2.0
    systemPromptTemplate?: string;      // overrides the default built-in prompt
    greeting?: string;                  // custom opening line for the agent
    createdBy: string;                  // admin userId
    createdAt: Date;
    updatedAt: Date;
}

export interface InterviewType {
    id: string;
    name: string;
    description: string;
    category: 'core' | 'dev' | 'custom';
    subtopics: string[];
    agentConfigId?: string;             // assigned AgentConfig.id (optional)
    createdBy: string;   // admin userId
    createdAt: Date;
    updatedAt: Date;
}

export interface KnowledgeBaseEntry {
    id: string;
    interviewTypeId: string;
    title: string;
    contentType: 'youtube_transcript' | 'text' | 'github_repo' | 'book';
    content: string;        // raw text / transcript
    sourceUrl?: string;     // original URL if applicable
    createdBy: string;      // admin userId
    createdAt: Date;
}

export interface AdminStats {
    totalUsers: number;
    totalInterviews: number;
    totalInterviewTypes: number;
    totalKnowledgeBaseEntries: number;
    recentInterviews: {
        userId: string;
        topicName: string;
        score: number;
        endedAt: Date;
    }[];
}

export interface DbOverview {
    mongodb: {
        available: boolean;
        collections: { name: string; count: number }[];
    };
    neo4j: {
        available: boolean;
        nodeCounts: { label: string; count: number }[];
    };
    qdrant: {
        available: boolean;
        info: string;
    };
    livekit: {
        url: string;
    };
}

export interface RoomInfo {
    name: string;
    numParticipants: number;
    creationTime: string;
    metadata?: string;
}

export interface RoomInviteLink {
    token: string;
    serverUrl: string;
    roomName: string;
    expiresIn: string;
}

// ── AdminService ───────────────────────────────────────────────────────────────

export class AdminService {
    private get db() {
        return getMongoDB();
    }

    // ── Interview Types ──────────────────────────────────────────────────────

    async createInterviewType(
        adminUserId: string,
        data: Pick<InterviewType, 'name' | 'description' | 'category' | 'subtopics'>
    ): Promise<InterviewType> {
        const now = new Date();
        const entry: InterviewType = {
            id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            ...data,
            createdBy: adminUserId,
            createdAt: now,
            updatedAt: now,
        };

        if (this.db) {
            await this.db.collection<InterviewType>('interview_types').insertOne(entry);
        }

        return entry;
    }

    async getInterviewTypes(): Promise<InterviewType[]> {
        if (!this.db) return [];
        return this.db
            .collection<InterviewType>('interview_types')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();
    }

    async getInterviewTypeById(id: string): Promise<InterviewType | null> {
        if (!this.db) return null;
        const doc = await this.db.collection<InterviewType>('interview_types').findOne({ id });
        return doc ?? null;
    }

    async updateInterviewType(
        id: string,
        data: Partial<Pick<InterviewType, 'name' | 'description' | 'category' | 'subtopics'>>
    ): Promise<InterviewType | null> {
        if (!this.db) return null;
        const result = await this.db
            .collection<InterviewType>('interview_types')
            .findOneAndUpdate(
                { id },
                { $set: { ...data, updatedAt: new Date() } },
                { returnDocument: 'after' }
            );
        return result ?? null;
    }

    async deleteInterviewType(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('interview_types').deleteOne({ id });
        return result.deletedCount > 0;
    }

    async assignAgentToInterviewType(
        interviewTypeId: string,
        agentConfigId: string | null
    ): Promise<InterviewType | null> {
        if (!this.db) return null;
        const result = await this.db
            .collection<InterviewType>('interview_types')
            .findOneAndUpdate(
                { id: interviewTypeId },
                { $set: { agentConfigId: agentConfigId ?? undefined, updatedAt: new Date() } },
                { returnDocument: 'after' }
            );
        return result ?? null;
    }

    // ── Agent Configs ────────────────────────────────────────────────────────

    async createAgentConfig(
        adminUserId: string,
        data: Pick<AgentConfig, 'name' | 'description' | 'llmModel' | 'sttModel' | 'ttsVoice' | 'temperature' | 'systemPromptTemplate' | 'greeting'>
    ): Promise<AgentConfig> {
        const now = new Date();
        const entry: AgentConfig = {
            id: `agent_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            ...data,
            createdBy: adminUserId,
            createdAt: now,
            updatedAt: now,
        };
        if (this.db) {
            await this.db.collection<AgentConfig>('agent_configs').insertOne(entry);
        }
        return entry;
    }

    async getAgentConfigs(): Promise<AgentConfig[]> {
        if (!this.db) return [];
        return this.db
            .collection<AgentConfig>('agent_configs')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();
    }

    async getAgentConfigById(id: string): Promise<AgentConfig | null> {
        if (!this.db) return null;
        const doc = await this.db.collection<AgentConfig>('agent_configs').findOne({ id });
        return doc ?? null;
    }

    async updateAgentConfig(
        id: string,
        data: Partial<Pick<AgentConfig, 'name' | 'description' | 'llmModel' | 'sttModel' | 'ttsVoice' | 'temperature' | 'systemPromptTemplate' | 'greeting'>>
    ): Promise<AgentConfig | null> {
        if (!this.db) return null;
        const result = await this.db
            .collection<AgentConfig>('agent_configs')
            .findOneAndUpdate(
                { id },
                { $set: { ...data, updatedAt: new Date() } },
                { returnDocument: 'after' }
            );
        return result ?? null;
    }

    async deleteAgentConfig(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('agent_configs').deleteOne({ id });
        return result.deletedCount > 0;
    }

    /**
     * Resolve the agent config assigned to a given interview-type ID.
     * Called by the voice agent at session start.
     * Returns null if the interview type has no assigned agent or DB is unavailable.
     */
    async getAgentConfigForTopic(topicId: string): Promise<AgentConfig | null> {
        if (!this.db) return null;
        const interviewType = await this.db
            .collection<InterviewType>('interview_types')
            .findOne({ id: topicId });
        if (!interviewType?.agentConfigId) return null;
        return this.getAgentConfigById(interviewType.agentConfigId);
    }


    async addKnowledgeBaseEntry(
        adminUserId: string,
        data: Pick<KnowledgeBaseEntry, 'interviewTypeId' | 'title' | 'contentType' | 'content' | 'sourceUrl'>
    ): Promise<KnowledgeBaseEntry> {
        const now = new Date();
        const entry: KnowledgeBaseEntry = {
            id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            ...data,
            createdBy: adminUserId,
            createdAt: now,
        };

        if (this.db) {
            await this.db.collection<KnowledgeBaseEntry>('knowledge_base').insertOne(entry);
        }

        // Index in vector store for semantic retrieval by the agent
        const vectorId = `knowledge:${entry.id}`;
        const vectorText = `${entry.title}\n\n${entry.content}`;
        await vectorService.upsert(vectorId, vectorText, {
            type: 'knowledge_base',
            interviewTypeId: entry.interviewTypeId,
            contentType: entry.contentType,
            title: entry.title,
            sourceUrl: entry.sourceUrl ?? null,
        });

        return entry;
    }

    async getKnowledgeBaseEntries(interviewTypeId?: string): Promise<KnowledgeBaseEntry[]> {
        if (!this.db) return [];
        const filter: Record<string, unknown> = {};
        if (interviewTypeId) filter.interviewTypeId = interviewTypeId;
        return this.db
            .collection<KnowledgeBaseEntry>('knowledge_base')
            .find(filter)
            .sort({ createdAt: -1 })
            .toArray();
    }

    async deleteKnowledgeBaseEntry(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('knowledge_base').deleteOne({ id });
        if (result.deletedCount > 0) {
            // Remove from vector store
            await vectorService.delete(`knowledge:${id}`);
            return true;
        }
        return false;
    }

    /**
     * Search the knowledge base for entries relevant to a given interview type
     * and query. Called by the voice agent to retrieve context during interviews.
     */
    async searchKnowledgeBase(
        interviewTypeId: string,
        query: string,
        topK = 5
    ): Promise<{ id: string; title: string; content: string; score: number }[]> {
        const results = await vectorService.search(query, topK * 2);
        return results
            .filter((r) => r.metadata?.interviewTypeId === interviewTypeId)
            .slice(0, topK)
            .map((r) => ({
                id: r.id,
                title: (r.metadata?.title as string) ?? '',
                content: r.text,
                score: r.score,
            }));
    }

    // ── Global Stats ─────────────────────────────────────────────────────────

    async getStats(): Promise<AdminStats> {
        const defaultStats: AdminStats = {
            totalUsers: 0,
            totalInterviews: 0,
            totalInterviewTypes: 0,
            totalKnowledgeBaseEntries: 0,
            recentInterviews: [],
        };

        // Fetch Clerk user count
        try {
            const clerk = getClerkClient();
            const userList = await clerk.users.getUserList({ limit: 1 });
            defaultStats.totalUsers = userList.totalCount;
        } catch {
            // Clerk call failed – keep 0
        }

        if (!this.db) return defaultStats;

        const [totalInterviews, totalInterviewTypes, totalKnowledgeBaseEntries, recentDocs] =
            await Promise.all([
                this.db.collection('interview_sessions').countDocuments({}),
                this.db.collection('interview_types').countDocuments({}),
                this.db.collection('knowledge_base').countDocuments({}),
                this.db
                    .collection('interview_sessions')
                    .find({}, { projection: { userId: 1, topicName: 1, score: 1, endedAt: 1 } })
                    .sort({ endedAt: -1 })
                    .limit(10)
                    .toArray(),
            ]);

        return {
            ...defaultStats,
            totalInterviews,
            totalInterviewTypes,
            totalKnowledgeBaseEntries,
            recentInterviews: recentDocs.map((d) => ({
                userId: d.userId as string,
                topicName: d.topicName as string,
                score: (d.score as number) ?? 0,
                endedAt: d.endedAt as Date,
            })),
        };
    }

    // ── User Management ──────────────────────────────────────────────────────

    async listUsers(page = 1, limit = 20): Promise<{ users: unknown[]; totalCount: number }> {
        try {
            const clerk = getClerkClient();
            const offset = (page - 1) * limit;
            const result = await clerk.users.getUserList({ limit, offset });
            const users = result.data.map((u) => ({
                id: u.id,
                email: u.emailAddresses[0]?.emailAddress ?? '',
                name: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.username,
                isPaid: u.publicMetadata?.isPaid === true,
                role: (u.publicMetadata?.role as string) ?? 'user',
                credits: typeof u.publicMetadata?.credits === 'number' ? u.publicMetadata.credits : 0,
                creditSource: (u.publicMetadata?.creditSource as 'gifted' | 'paid' | undefined) ?? null,
                createdAt: new Date(u.createdAt),
            }));
            return { users, totalCount: result.totalCount };
        } catch {
            return { users: [], totalCount: 0 };
        }
    }

    async updateUserRole(userId: string, role: 'user' | 'admin'): Promise<boolean> {
        try {
            const clerk = getClerkClient();
            // Read existing metadata first so we don't overwrite other fields (e.g. isPaid)
            const user = await clerk.users.getUser(userId);
            const existing = (user.publicMetadata as Record<string, unknown>) || {};
            await clerk.users.updateUserMetadata(userId, {
                publicMetadata: { ...existing, role },
            });
            return true;
        } catch {
            return false;
        }
    }

    async updateUserSubscription(userId: string, isPaid: boolean): Promise<boolean> {
        try {
            const clerk = getClerkClient();
            // Read existing metadata first so we don't overwrite other fields (e.g. role)
            const user = await clerk.users.getUser(userId);
            const existing = (user.publicMetadata as Record<string, unknown>) || {};
            await clerk.users.updateUserMetadata(userId, {
                publicMetadata: { ...existing, isPaid },
            });
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Gift a number of interview credits to a user.
     * Adds to any existing credits and records the source as 'gifted'.
     * Returns the updated credit total, or null on failure.
     */
    async giftCredits(
        userId: string,
        credits: number
    ): Promise<{ credits: number; creditSource: 'gifted' } | null> {
        try {
            const clerk = getClerkClient();
            const user = await clerk.users.getUser(userId);
            const existing = (user.publicMetadata as Record<string, unknown>) || {};
            const currentCredits = typeof existing.credits === 'number' ? existing.credits : 0;
            const newCredits = currentCredits + credits;
            await clerk.users.updateUserMetadata(userId, {
                publicMetadata: { ...existing, credits: newCredits, creditSource: 'gifted' },
            });
            return { credits: newCredits, creditSource: 'gifted' };
        } catch {
            return null;
        }
    }
    // ── DB Overview ──────────────────────────────────────────────────────────

    async getDbOverview(): Promise<DbOverview> {
        const overview: DbOverview = {
            mongodb: { available: false, collections: [] },
            neo4j: { available: false, nodeCounts: [] },
            qdrant: { available: false, info: 'Not configured' },
            livekit: { url: livekitConfig.url },
        };

        // MongoDB stats
        if (this.db) {
            try {
                const collectionNames = [
                    'interview_sessions',
                    'interview_types',
                    'knowledge_base',
                    'resumes',
                    'interview_questions',
                    'activity_logs',
                    'agent_configs',
                ];
                const counts = await Promise.all(
                    collectionNames.map(async (name) => ({
                        name,
                        count: await this.db!.collection(name).countDocuments({}),
                    }))
                );
                overview.mongodb = { available: true, collections: counts };
            } catch {
                overview.mongodb = { available: false, collections: [] };
            }
        }

        // Neo4j stats
        const neo4jSession = getSession();
        try {
            const result = await neo4jSession.run(
                `CALL apoc.meta.stats() YIELD labels RETURN labels`
            );
            if (result.records.length > 0) {
                const labels = result.records[0].get('labels') as Record<string, number>;
                overview.neo4j = {
                    available: true,
                    nodeCounts: Object.entries(labels).map(([label, count]) => ({ label, count })),
                };
            }
        } catch {
            // apoc not available – fall back to basic count
            try {
                const result = await neo4jSession.run(
                    `MATCH (n) RETURN labels(n)[0] AS label, count(n) AS count ORDER BY count DESC`
                );
                overview.neo4j = {
                    available: true,
                    nodeCounts: result.records.map((r) => ({
                        label: (r.get('label') as string) ?? 'Unknown',
                        count: (r.get('count') as Integer).toNumber?.() ?? Number(r.get('count')),
                    })),
                };
            } catch {
                overview.neo4j = { available: false, nodeCounts: [] };
            }
        } finally {
            await neo4jSession.close();
        }

        // Qdrant stats
        try {
            const qdrantUrl = process.env.QDRANT_URL;
            if (qdrantUrl) {
                overview.qdrant = { available: true, info: `Connected at ${qdrantUrl}` };
            } else {
                overview.qdrant = { available: false, info: 'QDRANT_URL not set' };
            }
        } catch {
            overview.qdrant = { available: false, info: 'Connection failed' };
        }

        return overview;
    }

    // ── Room Management ───────────────────────────────────────────────────────

    async listRooms(): Promise<RoomInfo[]> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );
        const rooms = await client.listRooms();
        return rooms.map((r) => ({
            name: r.name,
            numParticipants: r.numParticipants,
            creationTime: new Date(Number(r.creationTime) * 1000).toISOString(),
            metadata: r.metadata,
        }));
    }

    async createRoomInviteLink(
        roomName: string,
        participantIdentity: string,
        participantName: string
    ): Promise<RoomInviteLink> {
        const token = new AccessToken(
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
            {
                identity: participantIdentity,
                name: participantName,
                ttl: '1h',
            }
        );
        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canPublishData: true,
            canSubscribe: true,
        });
        const jwt = await token.toJwt();
        return {
            token: jwt,
            serverUrl: livekitConfig.url,
            roomName,
            expiresIn: '1 hour',
        };
    }
}

export const adminService = new AdminService();
