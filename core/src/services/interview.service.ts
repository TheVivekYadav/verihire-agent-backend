import { getSession } from '../config/database';
import { mongoDBService } from './mongodb.service';
import { vectorService } from './vector.service';

export interface InterviewResultData {
    topic: string;
    score?: number;
    summary?: string;
    details?: Record<string, unknown>;
    startedAt?: Date;
}

export class InterviewService {
    async saveInterviewResult(userId: string, data: InterviewResultData) {
        const session = getSession();
        const now = new Date();
        try {
            console.log(`[Interview] Saving result for user: ${userId}, topic: ${data.topic}`);

            // 1. Persist to Neo4j (graph DB)
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})
                CREATE (i:Interview {
                    id: randomUUID(),
                    topic: $topic,
                    score: $score,
                    summary: $summary,
                    date: datetime(),
                    details: $details
                })
                MERGE (u)-[:COMPLETED]->(i)
                RETURN i
                `,
                {
                    userId,
                    topic: data.topic,
                    score: data.score,
                    summary: data.summary,
                    details: JSON.stringify(data.details)
                }
            );

            const interviewProps = result.records[0].get('i').properties;

            // 1b. Upsert PRACTICED relationship with running average for skill-graph queries.
            // ON MATCH: Cypher evaluates all RHS from the current state before applying SET,
            // so (totalScore + score) / (sessions + 1) gives the correct new avg even though
            // sessions hasn't been incremented yet at evaluation time.
            const score = data.score ?? 0;
            await session.run(
                `
                MATCH (u:User {userId: $userId})
                MERGE (s:Skill {name: $topic})
                MERGE (u)-[p:PRACTICED]->(s)
                ON CREATE SET
                    p.sessions   = 1,
                    p.totalScore = $score,
                    p.lastScore  = $score,
                    p.avgScore   = toFloat($score),
                    p.lastAt     = datetime()
                ON MATCH SET
                    p.avgScore   = toFloat(p.totalScore + $score) / (p.sessions + 1),
                    p.totalScore = p.totalScore + $score,
                    p.sessions   = p.sessions + 1,
                    p.lastScore  = $score,
                    p.lastAt     = datetime()
                `,
                { userId, topic: data.topic, score }
            );

            // 2. Dual-write to MongoDB for rich querying
            const detailsArray = Array.isArray(data.details)
                ? data.details as { question: string; answer: string; rating: number; feedback: string }[]
                : [];

            await mongoDBService.saveInterviewSession({
                sessionId: interviewProps.id,
                userId,
                topicId: data.topic.toLowerCase().replace(/\s+/g, '_'),
                topicName: data.topic,
                score: data.score ?? 0,
                summary: data.summary ?? '',
                questionsAsked: detailsArray.map((d) => ({
                    question: d.question ?? '',
                    userAnswer: d.answer ?? '',
                    rating: d.rating ?? 0,
                    feedback: d.feedback ?? '',
                })),
                startedAt: data.startedAt ?? now,
                endedAt: now,
            });

            // 3. Index summary in vector store for semantic retrieval
            if (data.summary) {
                await vectorService.upsert(
                    `interview:${interviewProps.id}`,
                    data.summary,
                    { userId, topic: data.topic, score: data.score, type: 'interview' }
                );
            }

            console.log(`[Interview] Interview saved successfully`);
            return interviewProps;
        } catch (error) {
            console.error(`[Interview] Error saving interview:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async getInterviewHistory(userId: string, page = 1, limit = 20) {
        return mongoDBService.getInterviewSessionsPaginated(userId, page, limit);
    }

    async searchSimilarInterviews(userId: string, query: string, topK = 5): Promise<{ id: string; score: number; text: string; metadata: Record<string, unknown> }[]> {
        // Fetch a larger candidate set before filtering by owner and type so
        // that we still return topK results even when the store contains many
        // entries belonging to other users or different types.
        const candidateK = Math.max(topK * 5, 20);
        const results = await vectorService.search(query, candidateK);
        return results
            .filter((r) => r.metadata?.userId === userId && r.metadata?.type === 'interview')
            .slice(0, topK);
    }

    async getInterviewById(userId: string, interviewId: string) {
        const session = getSession();
        try {
            // Fetch from MongoDB for rich data
            const mongoSession = await mongoDBService.getInterviewSessionById(interviewId, userId);
            if (mongoSession) return mongoSession;

            // Fall back to Neo4j if not in MongoDB
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})-[:COMPLETED]->(i:Interview {id: $interviewId})
                RETURN i
                `,
                { userId, interviewId }
            );
            if (result.records.length === 0) return null;
            return result.records[0].get('i').properties;
        } catch (error) {
            console.error(`[Interview] Error fetching interview by id:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }

    async deleteInterview(userId: string, interviewId: string): Promise<boolean> {
        const session = getSession();
        try {
            // Delete from MongoDB – best-effort; log and continue on failure
            try {
                await mongoDBService.deleteInterviewSession(interviewId, userId);
            } catch (mongoErr) {
                console.warn(`[Interview] MongoDB deletion failed for ${interviewId}:`, mongoErr);
            }

            // Remove from vector store
            await vectorService.delete(`interview:${interviewId}`);

            // Delete from Neo4j
            const result = await session.run(
                `
                MATCH (u:User {userId: $userId})-[r:COMPLETED]->(i:Interview {id: $interviewId})
                DELETE r, i
                RETURN count(i) AS deleted
                `,
                { userId, interviewId }
            );
            const deleted = result.records[0]?.get('deleted')?.toNumber() ?? 0;
            return deleted > 0;
        } catch (error) {
            console.error(`[Interview] Error deleting interview:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const interviewService = new InterviewService();
