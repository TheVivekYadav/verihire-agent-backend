import { getSession } from '../config/database';

export interface InterviewResultData {
    topic: string;
    score?: number;
    summary?: string;
    details?: Record<string, unknown>;
}

export class InterviewService {
    async saveInterviewResult(userId: string, data: InterviewResultData) {
        const session = getSession();
        try {
            console.log(`[Interview] Saving result for user: ${userId}, topic: ${data.topic}`);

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
                    details: JSON.stringify(data.details) // Store details as JSON string
                }
            );

            console.log(`[Interview] Interview saved successfully`);
            return result.records[0].get('i').properties;
        } catch (error) {
            console.error(`[Interview] Error saving interview:`, error);
            throw error;
        } finally {
            await session.close();
        }
    }
}

export const interviewService = new InterviewService();
