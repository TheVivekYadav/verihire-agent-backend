import { getSession } from '../config/database';
import { mongoDBService } from './mongodb.service';
import type { AiFeedback } from './mongodb.service';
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
    async generateFeedback(interviewId: string, userId: string): Promise<AiFeedback> {
        const mongoSession = await mongoDBService.getInterviewSessionById(interviewId, userId);
        if (!mongoSession) {
            throw new Error('Interview not found');
        }

        const openaiApiKey = process.env.OPENAI_API_KEY;
        if (!openaiApiKey) {
            throw new Error('AI feedback not available – OPENAI_API_KEY not set');
        }

        const transcript = mongoSession.questionsAsked
            .map((q, i) => `Q${i + 1}: ${q.question}\nAnswer: ${q.userAnswer || '(no answer)'}\nRating: ${q.rating ?? 'N/A'}/10\nFeedback: ${q.feedback || ''}`)
            .join('\n\n');

        const prompt = `You are an expert technical interviewer. Analyze the following interview transcript and generate a structured feedback report.

Topic: ${mongoSession.topicName}
Overall Score: ${mongoSession.score}/100

Transcript:
${transcript}

Respond with ONLY a valid JSON object (no markdown) with this exact structure:
{
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "weaknesses": ["weakness 1", "weakness 2", "weakness 3"],
  "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"],
  "scoreBreakdown": {
    "technical": <number 0-100>,
    "communication": <number 0-100>,
    "problemSolving": <number 0-100>,
    "clarity": <number 0-100>
  }
}`;

        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${openaiApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: 'You are an expert technical interviewer. Return only valid JSON.' },
                    { role: 'user', content: prompt },
                ],
                temperature: 0.3,
                max_tokens: 1000,
            }),
        });

        if (!resp.ok) {
            const errText = await resp.text();
            console.error('[Interview] OpenAI feedback error:', errText);
            throw new Error('AI feedback generation failed');
        }

        const data = (await resp.json()) as { choices: { message: { content: string } }[] };
        const rawContent = data.choices?.[0]?.message?.content ?? '{}';

        let parsed: Omit<AiFeedback, 'generatedAt'>;
        try {
            parsed = JSON.parse(rawContent) as Omit<AiFeedback, 'generatedAt'>;
        } catch (parseErr) {
            console.warn('[Interview] Initial JSON parse failed, attempting markdown extraction:', parseErr);
            const jsonMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/);
            try {
                parsed = jsonMatch
                    ? (JSON.parse(jsonMatch[1]) as Omit<AiFeedback, 'generatedAt'>)
                    : (() => { throw new Error('No JSON found in response'); })();
            } catch (fallbackErr) {
                console.error('[Interview] Failed to parse AI feedback response:', fallbackErr, 'Raw content:', rawContent.slice(0, 200));
                parsed = { strengths: [], weaknesses: [], recommendations: [], scoreBreakdown: { technical: 0, communication: 0, problemSolving: 0, clarity: 0 } };
            }
        }

        const aiFeedback: AiFeedback = { ...parsed, generatedAt: new Date() };
        await mongoDBService.updateInterviewAiFeedback(interviewId, userId, aiFeedback);
        return aiFeedback;
    }
}

export const interviewService = new InterviewService();
