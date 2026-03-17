import { getMongoDB } from '../config/mongodb';

export interface InterviewQuestion {
    topicId: string;
    topicName: string;
    subtopic: string;
    question: string;
    difficulty: 'easy' | 'medium' | 'hard';
    expectedKeyPoints: string[];
    createdAt?: Date;
}

export interface InterviewSession {
    sessionId: string;
    userId: string;
    topicId: string;
    topicName: string;
    score: number;
    summary: string;
    questionsAsked: {
        question: string;
        userAnswer: string;
        rating: number;
        feedback: string;
    }[];
    startedAt: Date;
    endedAt: Date;
}

export class MongoDBService {
    private get db() {
        return getMongoDB();
    }

    // ────────────────────────────────────────────
    // Interview Sessions
    // ────────────────────────────────────────────

    async saveInterviewSession(session: InterviewSession): Promise<string | null> {
        if (!this.db) {
            console.warn('[MongoDB] Not connected – interview session not saved to MongoDB');
            return null;
        }
        const result = await this.db.collection<InterviewSession>('interview_sessions').insertOne(session);
        return result.insertedId.toString();
    }

    async getInterviewSessions(userId: string): Promise<InterviewSession[]> {
        if (!this.db) return [];
        return this.db
            .collection<InterviewSession>('interview_sessions')
            .find({ userId })
            .sort({ endedAt: -1 })
            .limit(20)
            .toArray();
    }

    async getInterviewSessionsByTopic(userId: string, topicId: string): Promise<InterviewSession[]> {
        if (!this.db) return [];
        return this.db
            .collection<InterviewSession>('interview_sessions')
            .find({ userId, topicId })
            .sort({ endedAt: -1 })
            .toArray();
    }

    // ────────────────────────────────────────────
    // Interview Questions Bank
    // ────────────────────────────────────────────

    async saveQuestion(question: InterviewQuestion): Promise<string | null> {
        if (!this.db) return null;
        const doc = { ...question, createdAt: new Date() };
        const result = await this.db.collection<InterviewQuestion>('interview_questions').insertOne(doc);
        return result.insertedId.toString();
    }

    async getQuestionsByTopic(topicId: string, difficulty?: string): Promise<InterviewQuestion[]> {
        if (!this.db) return [];
        const filter: Record<string, unknown> = { topicId };
        if (difficulty) filter.difficulty = difficulty;
        return this.db
            .collection<InterviewQuestion>('interview_questions')
            .find(filter)
            .limit(20)
            .toArray();
    }

    // ────────────────────────────────────────────
    // User Resume Data
    // ────────────────────────────────────────────

    async saveResumeData(userId: string, raw: string, parsed: Record<string, unknown>): Promise<string | null> {
        if (!this.db) return null;
        const result = await this.db.collection('resumes').insertOne({
            userId,
            rawText: raw,
            parsedData: parsed,
            uploadedAt: new Date(),
        });
        return result.insertedId.toString();
    }

    async getLatestResume(userId: string): Promise<Record<string, unknown> | null> {
        if (!this.db) return null;
        const doc = await this.db
            .collection('resumes')
            .findOne({ userId }, { sort: { uploadedAt: -1 } });
        return doc ?? null;
    }
}

export const mongoDBService = new MongoDBService();
