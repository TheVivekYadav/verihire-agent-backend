import { getSession } from '../config/database';
import { mongoDBService } from './mongodb.service';
import { vectorService } from './vector.service';

export interface InterviewResultData {
    topic: string;
    score?: number;
    summary?: string;
    details?: Record<string, unknown>;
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
                startedAt: now,
                endedAt: now,
            });

            // 3. Index summary in vector store for semantic retrieval
            if (data.summary) {
                vectorService.upsert(
                    `interview:${interviewProps.id}`,
                    data.summary,
                    { userId, topic: data.topic, score: data.score }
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

    async getInterviewHistory(userId: string) {
        return mongoDBService.getInterviewSessions(userId);
    }
}

export const interviewService = new InterviewService();
