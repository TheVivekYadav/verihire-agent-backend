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

import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import type { Integer } from 'neo4j-driver';
import { getClerkClient } from '../config/clerk';
import { getSession } from '../config/database';
import { livekitConfig } from '../config/livekit';
import { getMongoDB } from '../config/mongodb';
import { vectorService } from './vector.service';

// ── Interfaces ─────────────────────────────────────────────────────────────────

export interface InterviewType {
    id: string;
    name: string;
    description: string;
    category: 'core' | 'dev' | 'custom';
    subtopics: string[];
    /** Optional ID of the VoiceAgentConfig assigned to this interview type. */
    agentConfigId?: string;
    /** Display name of the assigned agent (denormalised for quick reads). */
    agentConfigName?: string;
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

export interface DestroyRoomResult {
    roomName: string;
    destroyed: boolean;
}

// ── AdminService ───────────────────────────────────────────────────────────────

export class AdminService {
    private get db() {
        return getMongoDB();
    }

    // ── Interview Types ──────────────────────────────────────────────────────

    async createInterviewType(
        adminUserId: string,
        data: Pick<InterviewType, 'name' | 'description' | 'category' | 'subtopics'> & {
            agentConfigId?: string;
            agentConfigName?: string;
        }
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
        data: Partial<Pick<InterviewType, 'name' | 'description' | 'category' | 'subtopics' | 'agentConfigId' | 'agentConfigName'>>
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

    // ── Knowledge Base ───────────────────────────────────────────────────────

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

        // Chunk long content before indexing to avoid blowing out the LLM
        // context window.  Each chunk is indexed as a separate vector with the
        // same metadata so search still surfaces the correct entry.
        const KB_CHUNK_SIZE = 1500; // ~300-400 tokens; keeps individual chunks within model context limits
        const text = `${entry.title}\n\n${entry.content}`;
        const chunks: string[] = [];
        for (let i = 0; i < text.length; i += KB_CHUNK_SIZE) {
            chunks.push(text.slice(i, i + KB_CHUNK_SIZE));
        }

        const baseMetadata = {
            type: 'knowledge_base',
            interviewTypeId: entry.interviewTypeId,
            contentType: entry.contentType,
            title: entry.title,
            sourceUrl: entry.sourceUrl ?? null,
        };

        for (let i = 0; i < chunks.length; i++) {
            const chunkId = chunks.length === 1 ? `knowledge:${entry.id}` : `knowledge:${entry.id}:${i}`;
            await vectorService.upsert(chunkId, chunks[i], baseMetadata);
        }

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
                credits: Number((u.publicMetadata as Record<string, unknown> | undefined)?.credits ?? 0),
                role: (u.publicMetadata?.role as string) ?? 'user',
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

    async updateUserCredits(userId: string, credits: number): Promise<boolean> {
        try {
            const clerk = getClerkClient();
            const user = await clerk.users.getUser(userId);
            const existing = (user.publicMetadata as Record<string, unknown>) || {};
            await clerk.users.updateUserMetadata(userId, {
                publicMetadata: { ...existing, credits: Math.max(0, Math.floor(credits)) },
            });
            return true;
        } catch {
            return false;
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

    async createRoom(
        roomName: string,
        options?: { emptyTimeout?: number; metadata?: string }
    ): Promise<RoomInfo> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );
        const room = await client.createRoom({
            name: roomName,
            emptyTimeout: options?.emptyTimeout ?? 300, // default 5 minutes
            ...(options?.metadata ? { metadata: options.metadata } : {}),
        });
        return {
            name: room.name,
            numParticipants: room.numParticipants,
            creationTime: new Date(Number(room.creationTime) * 1000).toISOString(),
            metadata: room.metadata,
        };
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

    /**
     * Forcefully closes a room and disconnects all participants.
     */
    async destroyRoom(roomName: string): Promise<DestroyRoomResult> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );

        await client.deleteRoom(roomName);

        return {
            roomName,
            destroyed: true,
        };
    }

    /**
     * Remove (kick/ban) a participant from a room.
     */
    async removeParticipant(roomName: string, participantIdentity: string): Promise<{ roomName: string; participantIdentity: string; removed: boolean }> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );

        await client.removeParticipant(roomName, participantIdentity);

        return { roomName, participantIdentity, removed: true };
    }

    /**
     * Mute (or unmute) a specific published track for a participant.
     * Passing muted=true silences them; muted=false un-mutes.
     */
    async muteParticipantTrack(
        roomName: string,
        participantIdentity: string,
        trackSid: string,
        muted: boolean
    ): Promise<{ roomName: string; participantIdentity: string; trackSid: string; muted: boolean }> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );

        await client.mutePublishedTrack(roomName, participantIdentity, trackSid, muted);

        return { roomName, participantIdentity, trackSid, muted };
    }

    /**
     * List all participants in a room.
     */
    async listParticipants(roomName: string): Promise<{ identity: string; name: string; joinedAt: string; tracks: { sid: string; source: string; muted: boolean }[] }[]> {
        const client = new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret
        );

        const participants = await client.listParticipants(roomName);
        return participants.map((p) => ({
            identity: p.identity,
            name: p.name,
            joinedAt: new Date(Number(p.joinedAt) * 1000).toISOString(),
            tracks: p.tracks.map((t) => ({
                sid: t.sid,
                source: t.source.toString(),
                muted: t.muted,
            })),
        }));
    }
}

export const adminService = new AdminService();
