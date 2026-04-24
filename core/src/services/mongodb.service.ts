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

export interface AiFeedback {
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
    scoreBreakdown: {
        technical: number;
        communication: number;
        problemSolving: number;
        clarity: number;
    };
    generatedAt: Date;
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
    /** AI-generated post-interview feedback report */
    aiFeedback?: AiFeedback;
    /** LiveKit Egress recording URL */
    recordingUrl?: string;
    /** Panel session ID if this interview was part of a panel */
    panelSessionId?: string;
}

// Panel Session (multi-person interview room)

export interface PanelQAEntry {
    byIdentity: string;
    byName: string;
    byRole: string;
    isAgent: boolean;
    question: string;
    timestamp: string;
}

export interface PanelMember {
    identity: string;
    name: string;
    role: string;
    isAgent: boolean;
}

export interface PanelSession {
    sessionId: string;
    roomName: string;
    candidateUserId: string;
    topic: string;
    panelists: PanelMember[];
    questionsAsked: PanelQAEntry[];
    createdAt: Date;
    endedAt: Date | null;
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
    | 'dsa_attempt_start'
    | 'dsa_pseudo_submit'
    | 'dsa_hint_request'
    | 'dsa_solution_view'
    | 'dsa_mark_understood'
    | 'dsa_re_attempt'
    | 'dl_session_start'
    | 'dl_simulate'
    | 'dl_answer_submit'
    | 'dl_session_end'
    | 'error'
    | string;

// ── DSA Interfaces ─────────────────────────────────────────────────────────────

export interface DsaTestCase {
    id: string;
    input: string;
    expectedOutput: string;
    isHidden: boolean; // Hidden cases run on Submit only, not Run
}

export interface DsaProblem {
    id: string;
    title: string;
    description: string;
    difficulty: 'easy' | 'medium' | 'hard';
    category: string;
    tags: string[];
    solution: string;
    solutionExplanation: string;
    /** Starter code per language (optional) */
    starterCode?: Record<string, string>;
    /** Test cases — visible + hidden */
    testCases: DsaTestCase[];
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface DsaAttempt {
    id: string;
    userId: string;
    problemId: string;
    status: 'in_trial' | 'solution_viewed' | 're_attempt';
    trialStartedAt: Date;
    trialEndsAt: Date;
    solutionViewedAt?: Date;
    markedUnderstoodAt?: Date;
    isBlocked: boolean;
    hintsUsedToday: number;
    lastHintDate: string;
    totalHintsUsed: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface DsaSubmission {
    id: string;
    submittedAt: Date;
    pseudoCode: string;
    aiFeedback: string;
    isHintRequest: boolean;
    aiModel: string;
}

export interface DsaConversation {
    id: string;
    attemptId: string;
    userId: string;
    problemId: string;
    submissions: DsaSubmission[];
    createdAt: Date;
    updatedAt: Date;
}

export interface DsaCodeTestResult {
    testCaseId: string;
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    time?: number;   // ms
    memory?: number; // KB
    isHidden: boolean;
}

export interface DsaCodeSubmission {
    id: string;
    attemptId: string;
    userId: string;
    problemId: string;
    language: string;  // 'python' | 'javascript' | 'java' | 'c' | 'cpp'
    languageId: number; // Judge0 language ID
    code: string;
    testResults: DsaCodeTestResult[];
    passedCount: number;
    totalCount: number;
    /** 'accepted' | 'wrong_answer' | 'runtime_error' | 'time_limit' | 'compile_error' */
    verdict: string;
    submittedAt: Date;
}

export interface DsaAdminConfig {
    trialDays: number;
    maxHintsPerDay: number;
    aiModel: string;
    systemPromptFeedback: string;
    systemPromptHint: string;
    updatedBy: string;
    updatedAt: Date;
}

// ── Digital Logic Interfaces ────────────────────────────────────────────────

export type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR' | 'BUFFER' | 'CUSTOM' | string;

export interface DlGateInput {
    sourceId: string;
    sourcePort?: number; // 0-based index for sub-circuits with multiple outputs
}

export interface DlGate {
    id: string;
    type: GateType;
    /** If type is 'CUSTOM', the ID of the sub-circuit to evaluate. */
    subCircuitId?: string;
    /** IDs or DlGateInput objects of upstream gates or raw input-port names. */
    inputs: (string | DlGateInput)[];
    label?: string;
}

export interface DlCircuit {
    id: string;
    title: string;
    description: string;
    difficulty: 'easy' | 'medium' | 'hard';
    category: string;
    tags: string[];
    /** Named input ports, e.g. ["A", "B", "C"]. */
    inputs: string[];
    /** IDs of gates whose outputs are the circuit outputs. 
     * For multi-output circuits, can be ["gateId:0", "gateId:1"] etc. */
    outputs: string[];
    gates: DlGate[];
    /** Prose description used for Qdrant KB indexing. */
    conceptualNotes: string;
    /** Whether this circuit is a reusable component. */
    isComponent?: boolean;
    ownerId?: string; // If isComponent is true, who owns it
    createdBy: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface DlQuestion {
    id: string;
    questionText: string;
    questionType: 'simulation' | 'conceptual' | 'design';
    /** For simulation questions: the input vector used. */
    inputVector?: Record<string, number>;
    /** Server-side expected output (not sent to client until session ends). */
    expectedOutput?: Record<string, number>;
    userAnswer?: string;
    aiEvaluation?: string;
    rating?: number;
    askedAt: Date;
    answeredAt?: Date;
}

export interface DlAiFeedback {
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
    generatedAt: Date;
}

export interface DlSession {
    id: string;
    userId: string;
    circuitId: string;
    status: 'active' | 'completed';
    questionsAsked: DlQuestion[];
    score?: number;
    summary?: string;
    aiFeedback?: DlAiFeedback;
    startedAt: Date;
    endedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface DlAdminConfig {
    aiModel: string;
    systemPromptQuestion: string;
    systemPromptEvaluate: string;
    systemPromptFinal: string;
    maxQuestionsPerSession: number;
    updatedBy: string;
    updatedAt: Date;
}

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

    // Panel Sessions
    // ------------------------------------------------

    async savePanelSession(session: PanelSession): Promise<string | null> {
        if (!this.db) return null;
        const result = await this.db.collection<PanelSession>('panel_sessions').insertOne(session);
        return result.insertedId.toString();
    }

    async appendPanelQuestion(sessionId: string, entry: PanelQAEntry): Promise<void> {
        if (!this.db) return;
        await this.db.collection<PanelSession>('panel_sessions').updateOne(
            { sessionId },
            { $push: { questionsAsked: entry } as any },
            { upsert: false }
        );
    }

    async endPanelSession(sessionId: string): Promise<void> {
        if (!this.db) return;
        await this.db.collection<PanelSession>('panel_sessions').updateOne(
            { sessionId },
            { $set: { endedAt: new Date() } }
        );
    }

    async getPanelSession(sessionId: string): Promise<PanelSession | null> {
        if (!this.db) return null;
        return this.db.collection<PanelSession>('panel_sessions').findOne({ sessionId }) ?? null;
    }

    async getPanelSessionsByCandidate(candidateUserId: string): Promise<PanelSession[]> {
        if (!this.db) return [];
        return this.db.collection<PanelSession>('panel_sessions')
            .find({ candidateUserId })
            .sort({ createdAt: -1 })
            .toArray();
    }

    // ------------------------------------------------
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

    async updateInterviewAiFeedback(sessionId: string, userId: string, aiFeedback: AiFeedback): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection('interview_sessions')
            .updateOne({ sessionId, userId }, { $set: { aiFeedback } });
        return result.modifiedCount > 0;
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

    // ────────────────────────────────────────────
    // DSA Admin Config (singleton)
    // ────────────────────────────────────────────

    private readonly DSA_CONFIG_KEY = 'singleton';

    async getDsaAdminConfig(): Promise<DsaAdminConfig> {
        const defaults: DsaAdminConfig = {
            trialDays: 3,
            maxHintsPerDay: 3,
            aiModel: 'gpt-4o-mini',
            systemPromptFeedback:
                'You are an expert DSA mentor. The user has submitted a pseudo-code or plain-English explanation of their approach to a DSA problem. Evaluate correctness, completeness, time/space complexity awareness, and edge-case handling. Be encouraging but honest. Keep feedback under 300 words.',
            systemPromptHint:
                'You are an expert DSA mentor. The user is attempting a DSA problem and needs a hint. Do NOT give away the solution. Provide a single, focused hint that nudges them in the right direction without revealing the answer. Keep the hint under 100 words.',
            updatedBy: 'system',
            updatedAt: new Date(),
        };
        if (!this.db) return defaults;
        const doc = await this.db
            .collection<DsaAdminConfig & { _key: string }>('dsa_admin_config')
            .findOne({ _key: this.DSA_CONFIG_KEY });
        if (!doc) return defaults;
        const { _key: _k, ...rest } = doc as DsaAdminConfig & { _key: string; _id?: unknown };
        void _k;
        return { ...defaults, ...rest };
    }

    async updateDsaAdminConfig(
        data: Partial<Omit<DsaAdminConfig, 'updatedAt'>>,
        updatedBy: string
    ): Promise<DsaAdminConfig> {
        const current = await this.getDsaAdminConfig();
        const updated: DsaAdminConfig = { ...current, ...data, updatedBy, updatedAt: new Date() };
        if (this.db) {
            await this.db
                .collection<DsaAdminConfig & { _key: string }>('dsa_admin_config')
                .updateOne(
                    { _key: this.DSA_CONFIG_KEY },
                    { $set: { ...updated, _key: this.DSA_CONFIG_KEY } },
                    { upsert: true }
                );
        }
        return updated;
    }

    // ────────────────────────────────────────────
    // DSA Problems
    // ────────────────────────────────────────────

    async createDsaProblem(problem: DsaProblem): Promise<string> {
        if (this.db) {
            await this.db.collection<DsaProblem>('dsa_problems').insertOne(problem);
        }
        return problem.id;
    }

    async getDsaProblemById(id: string): Promise<DsaProblem | null> {
        if (!this.db) return null;
        return (await this.db.collection<DsaProblem>('dsa_problems').findOne({ id })) ?? null;
    }

    async listDsaProblems(filters?: { difficulty?: string; category?: string }): Promise<DsaProblem[]> {
        if (!this.db) return [];
        const filter: Record<string, unknown> = {};
        if (filters?.difficulty) filter.difficulty = filters.difficulty;
        if (filters?.category) filter.category = filters.category;
        return this.db
            .collection<DsaProblem>('dsa_problems')
            .find(filter)
            .sort({ createdAt: -1 })
            .toArray();
    }

    async updateDsaProblem(
        id: string,
        data: Partial<Omit<DsaProblem, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<DsaProblem | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DsaProblem>('dsa_problems')
                .findOneAndUpdate(
                    { id },
                    { $set: { ...data, updatedAt: new Date() } },
                    { returnDocument: 'after' }
                )) ?? null
        );
    }

    async deleteDsaProblem(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('dsa_problems').deleteOne({ id });
        return result.deletedCount > 0;
    }

    // ────────────────────────────────────────────
    // DSA Attempts
    // ────────────────────────────────────────────

    async createDsaAttempt(attempt: DsaAttempt): Promise<string> {
        if (this.db) {
            await this.db.collection<DsaAttempt>('dsa_attempts').insertOne(attempt);
        }
        return attempt.id;
    }

    async getDsaAttemptById(id: string): Promise<DsaAttempt | null> {
        if (!this.db) return null;
        return (await this.db.collection<DsaAttempt>('dsa_attempts').findOne({ id })) ?? null;
    }

    async getActiveAttemptForUser(userId: string, problemId: string): Promise<DsaAttempt | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DsaAttempt>('dsa_attempts')
                .findOne(
                    { userId, problemId, isBlocked: false },
                    { sort: { createdAt: -1 } }
                )) ?? null
        );
    }

    async getLatestAttemptForUser(userId: string, problemId: string): Promise<DsaAttempt | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DsaAttempt>('dsa_attempts')
                .findOne({ userId, problemId }, { sort: { createdAt: -1 } })) ?? null
        );
    }

    async updateDsaAttempt(
        id: string,
        data: Partial<Omit<DsaAttempt, 'id' | 'userId' | 'problemId' | 'createdAt'>>
    ): Promise<DsaAttempt | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DsaAttempt>('dsa_attempts')
                .findOneAndUpdate(
                    { id },
                    { $set: { ...data, updatedAt: new Date() } },
                    { returnDocument: 'after' }
                )) ?? null
        );
    }

    async listAllDsaAttemptsPaginated(
        page: number,
        limit: number,
        filters?: { userId?: string; problemId?: string; status?: string }
    ): Promise<{ attempts: DsaAttempt[]; total: number }> {
        if (!this.db) return { attempts: [], total: 0 };
        const filter: Record<string, unknown> = {};
        if (filters?.userId) filter.userId = filters.userId;
        if (filters?.problemId) filter.problemId = filters.problemId;
        if (filters?.status) filter.status = filters.status;
        const skip = (page - 1) * limit;
        const [attempts, total] = await Promise.all([
            this.db
                .collection<DsaAttempt>('dsa_attempts')
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('dsa_attempts').countDocuments(filter),
        ]);
        return { attempts, total };
    }

    async getUserDsaAttempts(userId: string): Promise<DsaAttempt[]> {
        if (!this.db) return [];
        return this.db
            .collection<DsaAttempt>('dsa_attempts')
            .find({ userId })
            .sort({ createdAt: -1 })
            .toArray();
    }

    // ────────────────────────────────────────────
    // DSA Conversations
    // ────────────────────────────────────────────

    async createDsaConversation(conversation: DsaConversation): Promise<string> {
        if (this.db) {
            await this.db.collection<DsaConversation>('dsa_conversations').insertOne(conversation);
        }
        return conversation.id;
    }

    async getDsaConversationByAttemptId(attemptId: string): Promise<DsaConversation | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DsaConversation>('dsa_conversations')
                .findOne({ attemptId })) ?? null
        );
    }

    async appendDsaSubmission(
        attemptId: string,
        submission: DsaSubmission
    ): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection<DsaConversation>('dsa_conversations')
            .updateOne(
                { attemptId },
                { $push: { submissions: submission }, $set: { updatedAt: new Date() } }
            );
        return result.modifiedCount > 0;
    }

    // ────────────────────────────────────────────
    // DSA Code Submissions
    // ────────────────────────────────────────────

    async saveCodeSubmission(submission: DsaCodeSubmission): Promise<string> {
        if (this.db) {
            await this.db.collection<DsaCodeSubmission>('dsa_code_submissions').insertOne(submission);
        }
        return submission.id;
    }

    async getCodeSubmissions(attemptId: string): Promise<DsaCodeSubmission[]> {
        if (!this.db) return [];
        return this.db
            .collection<DsaCodeSubmission>('dsa_code_submissions')
            .find({ attemptId })
            .sort({ submittedAt: -1 })
            .toArray();
    }

    async getCodeSubmissionStats(problemId: string): Promise<{
        total: number;
        accepted: number;
        languageCounts: Record<string, number>;
        avgPassRate: number;
    }> {
        if (!this.db) return { total: 0, accepted: 0, languageCounts: {}, avgPassRate: 0 };
        const submissions = await this.db
            .collection<DsaCodeSubmission>('dsa_code_submissions')
            .find({ problemId })
            .toArray();
        const total = submissions.length;
        const accepted = submissions.filter(s => s.verdict === 'accepted').length;
        const languageCounts: Record<string, number> = {};
        let totalPassRate = 0;
        for (const s of submissions) {
            languageCounts[s.language] = (languageCounts[s.language] ?? 0) + 1;
            totalPassRate += s.totalCount > 0 ? s.passedCount / s.totalCount : 0;
        }
        return { total, accepted, languageCounts, avgPassRate: total > 0 ? totalPassRate / total : 0 };
    }

    // ────────────────────────────────────────────
    // Dashboard Analytics
    // ────────────────────────────────────────────


    async getScoreTrend(userId: string, limit = 20): Promise<{ date: string; score: number; topic: string }[]> {
        if (!this.db) return [];
        const sessions = await this.db
            .collection<InterviewSession>('interview_sessions')
            .find({ userId })
            .sort({ endedAt: -1 })
            .limit(limit)
            .project<{ score: number; topicName: string; endedAt: Date }>({ score: 1, topicName: 1, endedAt: 1 })
            .toArray();
        return sessions
            .reverse()
            .map((s) => ({ date: s.endedAt.toISOString(), score: s.score ?? 0, topic: s.topicName ?? '' }));
    }

    async getWeakAreas(userId: string, threshold = 60): Promise<{ topic: string; averageScore: number; count: number }[]> {
        if (!this.db) return [];
        const pipeline = [
            { $match: { userId } },
            {
                $group: {
                    _id: '$topicName',
                    averageScore: { $avg: '$score' },
                    count: { $sum: 1 },
                },
            },
            { $match: { averageScore: { $lt: threshold } } },
            { $sort: { averageScore: 1 } },
            { $limit: 10 },
        ];
        const results = await this.db
            .collection<InterviewSession>('interview_sessions')
            .aggregate<{ _id: string; averageScore: number; count: number }>(pipeline)
            .toArray();
        return results.map((r) => ({ topic: r._id, averageScore: Math.round(r.averageScore), count: r.count }));
    }

    async getTopicAverageScoreAllUsers(topic: string): Promise<{ platformAverage: number; total: number }> {
        if (!this.db) return { platformAverage: 0, total: 0 };
        // Escape regex special characters to prevent regex injection
        const escapedTopic = topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pipeline = [
            { $match: { topicName: { $regex: new RegExp(escapedTopic, 'i') } } },
            { $group: { _id: null, platformAverage: { $avg: '$score' }, total: { $sum: 1 } } },
        ];
        const results = await this.db
            .collection<InterviewSession>('interview_sessions')
            .aggregate<{ _id: null; platformAverage: number; total: number }>(pipeline)
            .toArray();
        if (results.length === 0) return { platformAverage: 0, total: 0 };
        return { platformAverage: Math.round(results[0].platformAverage), total: results[0].total };
    }

    // ────────────────────────────────────────────
    // Digital Logic – Admin Config (singleton)
    // ────────────────────────────────────────────

    private readonly DL_CONFIG_KEY = 'singleton';

    async getDlAdminConfig(): Promise<DlAdminConfig> {
        const defaults: DlAdminConfig = {
            aiModel: 'gpt-4o-mini',
            systemPromptQuestion:
                'You are an expert digital logic instructor conducting a simulation interview. Generate a focused question about the provided circuit. Mix simulation questions (ask the user to determine output for a given input vector), conceptual questions (explain gate behaviour, truth tables, Boolean algebra), and design questions (how would you modify the circuit). Return valid JSON only.',
            systemPromptEvaluate:
                'You are an expert digital logic instructor. Evaluate the user\'s answer to the interview question about a digital logic circuit. Be constructive and accurate. Return valid JSON only.',
            systemPromptFinal:
                'You are an expert digital logic instructor. Generate a final assessment for the completed digital logic simulation interview. Return valid JSON only.',
            maxQuestionsPerSession: 5,
            updatedBy: 'system',
            updatedAt: new Date(),
        };
        if (!this.db) return defaults;
        const doc = await this.db
            .collection<DlAdminConfig & { _key: string }>('dl_admin_config')
            .findOne({ _key: this.DL_CONFIG_KEY });
        if (!doc) return defaults;
        const { _key: _k, ...rest } = doc as DlAdminConfig & { _key: string; _id?: unknown };
        void _k;
        return { ...defaults, ...rest };
    }

    async updateDlAdminConfig(
        data: Partial<Omit<DlAdminConfig, 'updatedAt'>>,
        updatedBy: string
    ): Promise<DlAdminConfig> {
        const current = await this.getDlAdminConfig();
        const updated: DlAdminConfig = { ...current, ...data, updatedBy, updatedAt: new Date() };
        if (this.db) {
            await this.db
                .collection<DlAdminConfig & { _key: string }>('dl_admin_config')
                .updateOne(
                    { _key: this.DL_CONFIG_KEY },
                    { $set: { ...updated, _key: this.DL_CONFIG_KEY } },
                    { upsert: true }
                );
        }
        return updated;
    }

    // ────────────────────────────────────────────
    // Digital Logic – Circuits
    // ────────────────────────────────────────────

    async createDlCircuit(circuit: DlCircuit): Promise<string> {
        if (this.db) {
            await this.db.collection<DlCircuit>('dl_circuits').insertOne(circuit);
        }
        return circuit.id;
    }

    async getDlCircuitById(id: string): Promise<DlCircuit | null> {
        if (!this.db) return null;
        return (await this.db.collection<DlCircuit>('dl_circuits').findOne({ id })) ?? null;
    }

    async listDlCircuits(filters?: { difficulty?: string; category?: string }): Promise<DlCircuit[]> {
        if (!this.db) return [];
        const filter: Record<string, unknown> = {};
        if (filters?.difficulty) filter.difficulty = filters.difficulty;
        if (filters?.category) filter.category = filters.category;
        return this.db
            .collection<DlCircuit>('dl_circuits')
            .find(filter)
            .sort({ createdAt: -1 })
            .toArray();
    }

    async updateDlCircuit(
        id: string,
        data: Partial<Omit<DlCircuit, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<DlCircuit | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DlCircuit>('dl_circuits')
                .findOneAndUpdate(
                    { id },
                    { $set: { ...data, updatedAt: new Date() } },
                    { returnDocument: 'after' }
                )) ?? null
        );
    }

    async deleteDlCircuit(id: string): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection('dl_circuits').deleteOne({ id });
        return result.deletedCount > 0;
    }

    // ────────────────────────────────────────────
    // Digital Logic – Sessions
    // ────────────────────────────────────────────

    async createDlSession(session: DlSession): Promise<string> {
        if (this.db) {
            await this.db.collection<DlSession>('dl_sessions').insertOne(session);
        }
        return session.id;
    }

    async getDlSessionById(id: string, userId: string): Promise<DlSession | null> {
        if (!this.db) return null;
        return (await this.db.collection<DlSession>('dl_sessions').findOne({ id, userId })) ?? null;
    }

    async updateDlSession(
        id: string,
        data: Partial<Omit<DlSession, 'id' | 'userId' | 'circuitId' | 'createdAt'>>
    ): Promise<DlSession | null> {
        if (!this.db) return null;
        return (
            (await this.db
                .collection<DlSession>('dl_sessions')
                .findOneAndUpdate(
                    { id },
                    { $set: { ...data, updatedAt: new Date() } },
                    { returnDocument: 'after' }
                )) ?? null
        );
    }

    async appendDlQuestion(sessionId: string, question: DlQuestion): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db
            .collection<DlSession>('dl_sessions')
            .updateOne(
                { id: sessionId },
                { $push: { questionsAsked: question }, $set: { updatedAt: new Date() } }
            );
        return result.modifiedCount > 0;
    }

    async updateDlQuestion(
        sessionId: string,
        questionId: string,
        data: Partial<Pick<DlQuestion, 'userAnswer' | 'aiEvaluation' | 'rating' | 'answeredAt'>>
    ): Promise<boolean> {
        if (!this.db) return false;
        const setFields: Record<string, unknown> = { updatedAt: new Date() };
        for (const [key, value] of Object.entries(data)) {
            setFields[`questionsAsked.$[q].${key}`] = value;
        }
        const result = await this.db
            .collection<DlSession>('dl_sessions')
            .updateOne(
                { id: sessionId },
                { $set: setFields },
                { arrayFilters: [{ 'q.id': questionId }] }
            );
        return result.modifiedCount > 0;
    }

    async getUserDlSessionsPaginated(
        userId: string,
        page: number,
        limit: number
    ): Promise<{ sessions: DlSession[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection<DlSession>('dl_sessions')
                .find({ userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('dl_sessions').countDocuments({ userId }),
        ]);
        return { sessions, total };
    }

    async listAllDlSessionsPaginated(
        page: number,
        limit: number,
        filters?: { userId?: string; circuitId?: string; status?: string }
    ): Promise<{ sessions: DlSession[]; total: number }> {
        if (!this.db) return { sessions: [], total: 0 };
        const filter: Record<string, unknown> = {};
        if (filters?.userId) filter.userId = filters.userId;
        if (filters?.circuitId) filter.circuitId = filters.circuitId;
        if (filters?.status) filter.status = filters.status;
        const skip = (page - 1) * limit;
        const [sessions, total] = await Promise.all([
            this.db
                .collection<DlSession>('dl_sessions')
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .toArray(),
            this.db.collection('dl_sessions').countDocuments(filter),
        ]);
        return { sessions, total };
    }

    // ── Agent Requests ─────────────────────────────────────────────────────────

    async createAgentRequest(req: Omit<AgentRequest, 'id' | 'createdAt' | 'updatedAt'>): Promise<AgentRequest | null> {
        if (!this.db) return null;
        const { randomUUID } = await import('crypto');
        const doc: AgentRequest = {
            ...req,
            id: randomUUID(),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        await this.db.collection<AgentRequest>('agent_requests').insertOne(doc);
        return doc;
    }


    async listAgentRequests(filter?: { userId?: string; status?: string }): Promise<AgentRequest[]> {
        if (!this.db) return [];
        const q: Record<string, unknown> = {};
        if (filter?.userId) q.userId = filter.userId;
        if (filter?.status) q.status = filter.status;
        return this.db.collection<AgentRequest>('agent_requests').find(q).sort({ createdAt: -1 }).toArray();
    }

    async getAgentRequest(id: string): Promise<AgentRequest | null> {
        if (!this.db) return null;
        return this.db.collection<AgentRequest>('agent_requests').findOne({ id });
    }

    async updateAgentRequest(id: string, patch: Partial<AgentRequest>): Promise<boolean> {
        if (!this.db) return false;
        const result = await this.db.collection<AgentRequest>('agent_requests').updateOne(
            { id },
            { $set: { ...patch, updatedAt: new Date() } }
        );
        return result.modifiedCount > 0;
    }

    async updateAgentRequestStep(id: string, stepIndex: number, stepPatch: Partial<BuildStep>): Promise<boolean> {
        if (!this.db) return false;
        const setFields: Record<string, unknown> = { updatedAt: new Date() };
        for (const [k, v] of Object.entries(stepPatch)) {
            setFields[`buildSteps.${stepIndex}.${k}`] = v;
        }
        const result = await this.db.collection<AgentRequest>('agent_requests').updateOne(
            { id },
            { $set: setFields }
        );
        return result.modifiedCount > 0;
    }
}

// ── Agent Request types (exported for use in controllers) ──────────────────

export interface BuildStep {
    key: string;
    label: string;
    detail: string;
    status: 'pending' | 'running' | 'done' | 'error';
    startedAt?: Date;
    completedAt?: Date;
}

export interface AgentRequest {
    id: string;
    userId: string;
    userName: string;
    userEmail?: string;
    domain: string;
    title: string;
    description: string;
    useCase: string;
    status: 'pending' | 'approved' | 'building' | 'published' | 'rejected';
    buildSteps: BuildStep[];
    rejectionReason?: string;
    agentId?: string;
    interviewTypeId?: string;
    kbDocCount?: number;
    createdAt: Date;
    updatedAt: Date;
}

export const DEFAULT_BUILD_STEPS: BuildStep[] = [
    { key: 'approved',       label: 'Request Approved',           detail: 'Admin reviewed and approved your request',          status: 'pending' },
    { key: 'agent',          label: 'Creating AI Agent',          detail: 'Configuring LLM, STT, and TTS models',              status: 'pending' },
    { key: 'interview_type', label: 'Setting Up Interview Type',  detail: 'Defining subtopics and evaluation criteria',        status: 'pending' },
    { key: 'google_scrape',  label: 'Scraping Google Scholar',    detail: 'Finding authoritative articles and research papers', status: 'pending' },
    { key: 'yt_scrape',      label: 'Processing YouTube Videos',  detail: 'Extracting transcripts from tutorial videos',       status: 'pending' },
    { key: 'kb_index',       label: 'Indexing Knowledge Base',    detail: 'Chunking and embedding documents for AI retrieval', status: 'pending' },
    { key: 'test',           label: 'Running Test Interview',     detail: 'Verifying agent quality with a sample session',     status: 'pending' },
    { key: 'publish',        label: 'Publishing Agent',           detail: 'Making the agent available for interviews',         status: 'pending' },
];

export const mongoDBService = new MongoDBService();

