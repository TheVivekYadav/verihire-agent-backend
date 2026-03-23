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
    /** Whether this session is publicly visible on the platform */
    isPublic?: boolean;
}

/**
 * Inline tool entry embedded in a VoiceAgentConfig's `tools` array.
 * Intentionally minimal — just the four fields the LLM needs at runtime.
 * Contrast with AgentTool below, which is the full library record with
 * identity, ownership, and lifecycle metadata.
 */
export interface VoiceAgentTool {
    name: string;
    description: string;
    parameters: any; // JSON schema for parameters
    webhookUrl: string;
}

/** A reusable tool definition stored in the agent_tools library. */
export interface AgentTool {
    id: string;
    /** Function name used by the LLM (e.g. "evaluate_answer"). No spaces. */
    name: string;
    description: string;
    /** JSON schema for the tool parameters. */
    parameters: any;
    /** Backend endpoint to POST to when the tool is invoked. */
    webhookUrl: string;
    /** Whether this is a built-in system tool vs. an admin-created one. */
    isBuiltIn: boolean;
    createdBy?: string;
    createdAt: Date;
    updatedAt: Date;
}

/** Configuration for a managed voice agent that can be assigned to interviews. */
export interface VoiceAgentConfig {
    id: string;
    /** Human-readable display name, also used as a unique key when assigning agents. */
    name: string;
    description?: string;
    /** Whether this config drives an interview or a profile-building session. */
    agentType: 'interview' | 'profile';
    /** OpenAI model used for the LLM (e.g. "gpt-4o-mini"). */
    llmModel: string;
    /** Deepgram STT model (e.g. "nova-3"). */
    sttModel: string;
    /** OpenAI TTS voice (e.g. "alloy"). */
    ttsVoice: string;
    /** Optional system-prompt override. When set the agent ignores the default
     *  topic-based instructions and uses this text instead. */
    customInstructions?: string;
    
    /** Optional array of dynamic tools that the agent can call. */
    tools?: VoiceAgentTool[];
    /** Optional webhook URL called when the agent enters the session to fetch dynamic context. */
    onEnterWebhook?: string;
    
    isActive: boolean;
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export type ActivityEventType =
    | 'profile_view'
    | 'profile_update'
    | 'resume_upload'
    | 'resume_delete'
    | 'interview_start'
    | 'interview_save'
    | 'interview_delete'
    | 'github_link'
    | 'linkedin_update'
    | 'admin_role_change'
    | 'admin_interview_visibility'
    | 'admin_kb_add'
    | 'admin_kb_delete'
    | 'admin_type_create'
    | 'admin_type_update'
    | 'admin_type_delete'
    | 'admin_agent_create'
    | 'admin_agent_update'
    | 'admin_agent_delete'
    | 'agent_tool_call'
    | 'agent_interview_end'
    | 'agent_context_fetch'
    | 'agent_kb_search'
    | 'error'
    | string;

export interface ActivityLog {
    userId: string;
    event: ActivityEventType;
    path: string;
    method: string;
    statusCode?: number;
    details?: Record<string, unknown>;
    error?: string;
    timestamp: Date;
    ip?: string;
    userAgent?: string;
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

    async deleteResume(userId: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('resumes').deleteMany({ userId });
        return result.deletedCount > 0;
    }

    // ────────────────────────────────────────────
    // Extended Interview Session Methods
    // ────────────────────────────────────────────

    async getInterviewSessionById(sessionId: string, userId: string): Promise<InterviewSession | null> {
        if (!this.db) return null;
        const doc = await this.db
            .collection<InterviewSession>('interview_sessions')
            .findOne({ sessionId, userId });
        return doc ?? null;
    }

    async deleteInterviewSession(sessionId: string, userId: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection('interview_sessions')
            .deleteOne({ sessionId, userId });
        return result.deletedCount > 0;
    }

    async getInterviewSessionsPaginated(
        userId: string,
        page: number,
        limit: number
    ): Promise<{ sessions: InterviewSession[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection<InterviewSession>('interview_sessions')
                .find({ userId })
                .sort({ endedAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('interview_sessions').countDocuments({ userId }),
        ]);
        return { sessions, total };
    }

    // ────────────────────────────────────────────
    // Public Interviews
    // ────────────────────────────────────────────

    async getPublicInterviewSessions(
        page: number,
        limit: number
    ): Promise<{ sessions: InterviewSession[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection<InterviewSession>('interview_sessions')
                .find({ isPublic: true })
                .sort({ endedAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('interview_sessions').countDocuments({ isPublic: true }),
        ]);
        return { sessions, total };
    }

    async setInterviewSessionVisibility(
        sessionId: string,
        isPublic: boolean
    ): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection('interview_sessions')
            .updateOne({ sessionId }, { $set: { isPublic } });
        return result.modifiedCount > 0;
    }

    async getAllInterviewSessionsPaginated(
        page: number,
        limit: number
    ): Promise<{ sessions: InterviewSession[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection<InterviewSession>('interview_sessions')
                .find({})
                .sort({ endedAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('interview_sessions').countDocuments({}),
        ]);
        return { sessions, total };
    }

    // ────────────────────────────────────────────
    // Voice Agent Configs
    // ────────────────────────────────────────────

    async saveVoiceAgentConfig(config: VoiceAgentConfig): Promise<string | null> {
        if (!this.db) return null;
        await this.db.collection<VoiceAgentConfig>('voice_agent_configs').insertOne(config);
        return config.id;
    }

    async getVoiceAgentConfigs(activeOnly = false): Promise<VoiceAgentConfig[]> {
        if (!this.db) return [];
        const filter: Record<string, unknown> = activeOnly ? { isActive: true } : {};
        return this.db
            .collection<VoiceAgentConfig>('voice_agent_configs')
            .find(filter)
            .sort({ createdAt: -1 })
            .toArray();
    }

    async getVoiceAgentConfigById(id: string): Promise<VoiceAgentConfig | null> {
        if (!this.db) return null;
        return (await this.db.collection<VoiceAgentConfig>('voice_agent_configs').findOne({ id })) ?? null;
    }

    async getVoiceAgentConfigByName(name: string): Promise<VoiceAgentConfig | null> {
        if (!this.db) return null;
        return (await this.db.collection<VoiceAgentConfig>('voice_agent_configs').findOne({ name })) ?? null;
    }

    async updateVoiceAgentConfig(
        id: string,
        data: Partial<Omit<VoiceAgentConfig, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<VoiceAgentConfig | null> {
        if (!this.db) return null;
        const result = await this.db
            .collection<VoiceAgentConfig>('voice_agent_configs')
            .findOneAndUpdate(
                { id },
                { $set: { ...data, updatedAt: new Date() } },
                { returnDocument: 'after' }
            );
        return result ?? null;
    }

    async deleteVoiceAgentConfig(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('voice_agent_configs').deleteOne({ id });
        return result.deletedCount > 0;
    }

    // ────────────────────────────────────────────
    // Activity Logs
    // ────────────────────────────────────────────

    async logActivity(log: ActivityLog): Promise<void> {
        if (!this.db) return;
        try {
            await this.db.collection<ActivityLog>('activity_logs').insertOne(log);
        } catch (err) {
            console.error('[MongoDBService] Failed to insert activity log:', err);
        }
    }

    // ────────────────────────────────────────────
    // Agent Tools Library
    // ────────────────────────────────────────────

    async saveAgentTool(tool: AgentTool): Promise<string | null> {
        if (!this.db) return null;
        await this.db.collection<AgentTool>('agent_tools').insertOne(tool);
        return tool.id;
    }

    async getAgentTools(): Promise<AgentTool[]> {
        if (!this.db) return [];
        return this.db
            .collection<AgentTool>('agent_tools')
            .find({})
            .sort({ createdAt: -1 })
            .toArray();
    }

    async getAgentToolById(id: string): Promise<AgentTool | null> {
        if (!this.db) return null;
        return (await this.db.collection<AgentTool>('agent_tools').findOne({ id })) ?? null;
    }

    async updateAgentTool(
        id: string,
        data: Partial<Omit<AgentTool, 'id' | 'createdBy' | 'createdAt' | 'isBuiltIn'>>
    ): Promise<AgentTool | null> {
        if (!this.db) return null;
        const result = await this.db
            .collection<AgentTool>('agent_tools')
            .findOneAndUpdate(
                { id },
                { $set: { ...data, updatedAt: new Date() } },
                { returnDocument: 'after' }
            );
        return result ?? null;
    }

    async deleteAgentTool(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('agent_tools').deleteOne({ id });
        return result.deletedCount > 0;
    }

    async getActivityLogs(options: {
        userId?: string;
        event?: string;
        page: number;
        limit: number;
        from?: Date;
        to?: Date;
    }): Promise<{ logs: ActivityLog[]; total: number }> {
        if (!this.db) return { logs: [], total: 0 };
        const filter: Record<string, unknown> = {};
        if (options.userId) filter.userId = options.userId;
        if (options.event) filter.event = options.event;
        if (options.from || options.to) {
            const rangeFilter: Record<string, Date> = {};
            if (options.from) rangeFilter.$gte = options.from;
            if (options.to) rangeFilter.$lte = options.to;
            filter.timestamp = rangeFilter;
        }
        const skip = (options.page - 1) * options.limit;
        const [logs, total] = await Promise.all([
            this.db
                .collection<ActivityLog>('activity_logs')
                .find(filter)
                .sort({ timestamp: -1 })
                .skip(skip)
                .limit(options.limit)
                .toArray(),
            this.db.collection('activity_logs').countDocuments(filter),
        ]);
        return { logs, total };
    }
}

export const mongoDBService = new MongoDBService();
