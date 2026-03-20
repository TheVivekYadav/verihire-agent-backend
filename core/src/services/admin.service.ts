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
import { vectorService } from './vector.service';
import { getClerkClient } from '../config/clerk';

// ── Interfaces ─────────────────────────────────────────────────────────────────

export interface InterviewType {
    id: string;
    name: string;
    description: string;
    category: 'core' | 'dev' | 'custom';
    subtopics: string[];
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
            await clerk.users.updateUserMetadata(userId, {
                publicMetadata: { role },
            });
            return true;
        } catch {
            return false;
        }
    }

    // ── Interview Sessions (DB browser) ──────────────────────────────────────

    async listInterviewSessions(
        page = 1,
        limit = 20,
        userId?: string
    ): Promise<{ sessions: Record<string, unknown>[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const filter: Record<string, unknown> = userId ? { userId } : {};
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection('interview_sessions')
                .find(filter, {
                    projection: {
                        sessionId: 1, userId: 1, topicName: 1, score: 1,
                        startedAt: 1, endedAt: 1, summary: 1,
                    },
                })
                .sort({ endedAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray() as Promise<Record<string, unknown>[]>,
            this.db.collection('interview_sessions').countDocuments(filter),
        ]);
        return { sessions, total };
    }

    async deleteInterviewSession(sessionId: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection('interview_sessions')
            .deleteOne({ sessionId });
        return result.deletedCount > 0;
    }

    async getInterviewSessionDetail(sessionId: string): Promise<Record<string, unknown> | null> {
        if (!this.db) return null;
        const doc = await this.db
            .collection('interview_sessions')
            .findOne({ sessionId });
        return (doc as Record<string, unknown> | null) ?? null;
    }
}

export const adminService = new AdminService();
