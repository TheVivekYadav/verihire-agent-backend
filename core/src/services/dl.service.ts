/**
 * Digital Logic Simulation Interview Service
 *
 * Orchestrates the full DL simulation interview workflow:
 *   - Circuit CRUD (admin)
 *   - Session lifecycle: start, probe, answer, hint, complete
 *   - Qdrant vector indexing for circuits and session summaries
 *   - Dual-write to the main interview store (Neo4j + MongoDB) on completion
 *
 * Mirrors the architectural pattern established in dsa.service.ts.
 */

import crypto from 'crypto';
import {
    DigitalLogicCircuit,
    DlAdminConfig,
    DlConversationTurn,
    DlSimSession,
    mongoDBService,
} from './mongodb.service';
import { dlSimulatorService } from './dlSimulator.service';
import { dlAIService } from './dlAI.service';
import { vectorService } from './vector.service';
import { interviewService } from './interview.service';

// How many Q&A turns constitute a "complete" session (minimum)
const MIN_QA_TURNS = 3;
// Maximum score points awarded per correct answer turn
const MAX_SCORE_PER_TURN = 20;
// Cap total score at 100
const MAX_TOTAL_SCORE = 100;

export class DlService {
    // ────────────────────────────────────────────
    // Admin Config
    // ────────────────────────────────────────────

    async getAdminConfig(): Promise<DlAdminConfig> {
        return mongoDBService.getDlAdminConfig();
    }

    async updateAdminConfig(
        adminId: string,
        data: Partial<Omit<DlAdminConfig, 'updatedAt'>>
    ): Promise<DlAdminConfig> {
        return mongoDBService.updateDlAdminConfig(data, adminId);
    }

    // ────────────────────────────────────────────
    // Circuit Management (admin)
    // ────────────────────────────────────────────

    /**
     * Create a new circuit problem.
     * Validates the topology by running the simulator, then indexes in Qdrant.
     */
    async createCircuit(
        adminId: string,
        data: Omit<DigitalLogicCircuit, 'id' | 'truthTable' | 'createdBy' | 'createdAt' | 'updatedAt'>
    ): Promise<DigitalLogicCircuit> {
        const now = new Date();

        // Generate (or validate) the truth table from the component topology
        const truthTable = data.circuitType === 'combinational'
            ? dlSimulatorService.generateTruthTable(data.components, data.inputSignals, data.outputSignals)
            : []; // sequential circuits require externally supplied truth tables

        const circuit: DigitalLogicCircuit = {
            ...data,
            id: crypto.randomUUID(),
            truthTable,
            createdBy: adminId,
            createdAt: now,
            updatedAt: now,
        };

        await mongoDBService.createDlCircuit(circuit);

        // Index in Qdrant for semantic search
        await this._indexCircuit(circuit);

        return circuit;
    }

    async updateCircuit(
        id: string,
        data: Partial<Omit<DigitalLogicCircuit, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<DigitalLogicCircuit | null> {
        const updated = await mongoDBService.updateDlCircuit(id, data);
        if (updated) {
            await this._indexCircuit(updated);
        }
        return updated;
    }

    async deleteCircuit(id: string): Promise<boolean> {
        const deleted = await mongoDBService.deleteDlCircuit(id);
        if (deleted) {
            await vectorService.delete(`dl_circuit:${id}`).catch((err) => {
                console.warn(`[DL] Failed to remove circuit ${id} from vector store:`, err);
            });
        }
        return deleted;
    }

    async listCircuits(filters?: {
        difficulty?: string;
        circuitType?: string;
        tags?: string[];
    }): Promise<DigitalLogicCircuit[]> {
        return mongoDBService.listDlCircuits(filters);
    }

    async getCircuitById(id: string): Promise<DigitalLogicCircuit | null> {
        return mongoDBService.getDlCircuitById(id);
    }

    /**
     * Semantic search over circuits using Qdrant.
     * Returns hydrated circuit objects ordered by similarity.
     */
    async searchCircuits(
        query: string,
        topK = 5,
        filters?: { difficulty?: string; circuitType?: string }
    ): Promise<DigitalLogicCircuit[]> {
        const must = [{ key: 'type', value: 'dl_circuit' }];
        if (filters?.difficulty) must.push({ key: 'difficulty', value: filters.difficulty });
        if (filters?.circuitType) must.push({ key: 'circuitType', value: filters.circuitType });

        const hits = await vectorService.search(query, topK, { must });
        const circuits = await Promise.all(
            hits.map((h) => mongoDBService.getDlCircuitById(h.metadata.circuitId as string))
        );
        return circuits.filter((c): c is DigitalLogicCircuit => c !== null);
    }

    // ────────────────────────────────────────────
    // Session Lifecycle
    // ────────────────────────────────────────────

    /**
     * Start a new simulation interview session for a given circuit.
     * If the user already has an active session for this circuit, resume it.
     */
    async startSession(
        userId: string,
        circuitId: string
    ): Promise<{ session: DlSimSession; isNew: boolean; openingQuestion: string }> {
        const circuit = await mongoDBService.getDlCircuitById(circuitId);
        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        const config = await mongoDBService.getDlAdminConfig();
        const now = new Date();

        // Create a fresh session every time (unlike DSA attempts, no trial window)
        const session: DlSimSession = {
            id: crypto.randomUUID(),
            userId,
            circuitId,
            circuitSnapshot: circuit,
            status: 'active',
            conversationHistory: [],
            inputVectorsApplied: [],
            score: 0,
            summary: '',
            hintsUsed: 0,
            startedAt: now,
            updatedAt: now,
        };

        // Generate opening question
        const openingQuestion = await dlAIService.generateOpeningQuestion(
            circuit,
            config.systemPromptSimulation,
            config.aiModel
        );

        // Append the opening question as an assistant turn
        const firstTurn: DlConversationTurn = {
            role: 'assistant',
            content: openingQuestion,
            timestamp: now,
        };
        session.conversationHistory = [firstTurn];

        await mongoDBService.createDlSimSession(session);

        return { session, isNew: true, openingQuestion };
    }

    async getSession(userId: string, sessionId: string): Promise<DlSimSession | null> {
        return mongoDBService.getDlSimSessionById(sessionId, userId);
    }

    async listSessions(
        userId: string,
        page = 1,
        limit = 20
    ): Promise<{ sessions: DlSimSession[]; total: number }> {
        return mongoDBService.listDlSimSessionsForUser(userId, page, limit);
    }

    /**
     * Apply an input vector to the circuit simulator and record the result.
     * Does NOT call OpenAI — purely deterministic simulation.
     */
    async probeCircuit(
        userId: string,
        sessionId: string,
        inputs: Record<string, 0 | 1>
    ): Promise<{ outputs: Record<string, 0 | 1>; allSignals: Record<string, 0 | 1> }> {
        const session = await mongoDBService.getDlSimSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status !== 'active') {
            throw Object.assign(new Error('Session is not active'), { statusCode: 400 });
        }

        const circuit = session.circuitSnapshot;
        const result = dlSimulatorService.evaluateWithInputs(circuit, inputs);

        const probe = {
            inputs,
            actualOutputs: result.outputs,
            timestamp: new Date(),
        };

        await mongoDBService.appendDlInputProbe(sessionId, userId, probe);

        return result;
    }

    /**
     * Submit a text answer from the candidate.
     * The AI evaluates it and optionally generates a follow-up question.
     * Updates the session score incrementally.
     */
    async submitAnswer(
        userId: string,
        sessionId: string,
        userMessage: string
    ): Promise<{
        feedback: string;
        isCorrect: boolean;
        followUpQuestion: string | null;
        updatedScore: number;
        sessionComplete: boolean;
    }> {
        const session = await mongoDBService.getDlSimSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status !== 'active') {
            throw Object.assign(new Error('Session is not active'), { statusCode: 400 });
        }

        const config = await mongoDBService.getDlAdminConfig();
        const circuit = session.circuitSnapshot;
        const now = new Date();

        // Append user turn
        const userTurn: DlConversationTurn = { role: 'user', content: userMessage, timestamp: now };
        await mongoDBService.appendDlConversationTurn(sessionId, userId, userTurn);

        // Evaluate the answer
        const evaluation = await dlAIService.evaluateAnswer(
            circuit,
            [...session.conversationHistory, userTurn],
            userMessage,
            config.systemPromptEvaluation,
            config.aiModel
        );

        // Update score (capped)
        const scoreIncrement = Math.round((evaluation.partialScore / 10) * MAX_SCORE_PER_TURN);
        const updatedScore = Math.min(MAX_TOTAL_SCORE, session.score + scoreIncrement);

        // Append assistant feedback turn
        const assistantContent = evaluation.followUpQuestion
            ? `${evaluation.feedback}\n\n${evaluation.followUpQuestion}`
            : evaluation.feedback;
        const assistantTurn: DlConversationTurn = {
            role: 'assistant',
            content: assistantContent,
            timestamp: new Date(),
        };

        await mongoDBService.appendDlConversationTurn(sessionId, userId, assistantTurn);

        // Determine if session is naturally complete (no more follow-up + min turns reached)
        const userTurnsCount =
            session.conversationHistory.filter((t) => t.role === 'user').length + 1; // +1 for current
        const sessionComplete = !evaluation.followUpQuestion && userTurnsCount >= MIN_QA_TURNS;

        // Persist updated score
        await mongoDBService.updateDlSimSession(sessionId, userId, { score: updatedScore });

        return {
            feedback: evaluation.feedback,
            isCorrect: evaluation.isCorrect,
            followUpQuestion: evaluation.followUpQuestion,
            updatedScore,
            sessionComplete,
        };
    }

    /**
     * Request a hint during an active session.
     * Enforces maxHintsPerSession from admin config.
     */
    async requestHint(
        userId: string,
        sessionId: string
    ): Promise<{ hint: string; hintsRemaining: number }> {
        const session = await mongoDBService.getDlSimSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status !== 'active') {
            throw Object.assign(new Error('Session is not active'), { statusCode: 400 });
        }

        const config = await mongoDBService.getDlAdminConfig();

        if (session.hintsUsed >= config.maxHintsPerSession) {
            throw Object.assign(
                new Error(
                    `Hint limit reached (${config.maxHintsPerSession}/${config.maxHintsPerSession}) for this session.`
                ),
                { statusCode: 429 }
            );
        }

        const hint = await dlAIService.generateHint(
            session.circuitSnapshot,
            session.conversationHistory,
            config.systemPromptHint,
            config.aiModel
        );

        const newHintsUsed = session.hintsUsed + 1;
        const now = new Date();

        // Append hint as assistant turn
        const hintTurn: DlConversationTurn = { role: 'assistant', content: `💡 Hint: ${hint}`, timestamp: now };
        await mongoDBService.appendDlConversationTurn(sessionId, userId, hintTurn);
        await mongoDBService.updateDlSimSession(sessionId, userId, { hintsUsed: newHintsUsed });

        return {
            hint,
            hintsRemaining: Math.max(0, config.maxHintsPerSession - newHintsUsed),
        };
    }

    /**
     * Complete a simulation session:
     *   1. Generate AI feedback report.
     *   2. Build a summary.
     *   3. Index the session summary in Qdrant.
     *   4. Dual-write to the main interview store (Neo4j + MongoDB).
     */
    async completeSession(
        userId: string,
        sessionId: string
    ): Promise<{ session: DlSimSession; aiFeedback: import('./mongodb.service').AiFeedback }> {
        const session = await mongoDBService.getDlSimSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status === 'completed') {
            // Idempotent — return what's already stored
            const existing = await mongoDBService.getDlSimSessionById(sessionId, userId);
            return { session: existing!, aiFeedback: existing!.aiFeedback! };
        }
        if (session.status !== 'active') {
            throw Object.assign(new Error('Session is not active'), { statusCode: 400 });
        }

        const config = await mongoDBService.getDlAdminConfig();
        const circuit = session.circuitSnapshot;
        const now = new Date();

        // Build summary
        const userTurns = session.conversationHistory.filter((t) => t.role === 'user');
        const summary = `Digital Logic simulation interview on "${circuit.title}" (${circuit.difficulty}, ${circuit.circuitType}). ` +
            `Score: ${session.score}/100. ${userTurns.length} Q&A exchange(s). ` +
            `${session.inputVectorsApplied.length} circuit probe(s). ` +
            `Hints used: ${session.hintsUsed}/${config.maxHintsPerSession}.`;

        // Generate AI feedback
        const updatedSession = { ...session, summary, status: 'completed' as const, endedAt: now };
        const aiFeedback = await dlAIService.generateFinalFeedback(
            updatedSession,
            config.systemPromptSimulation,
            config.aiModel
        );

        // Persist completed state
        const saved = await mongoDBService.updateDlSimSession(sessionId, userId, {
            status: 'completed',
            summary,
            aiFeedback,
            endedAt: now,
        });

        // Index session summary in Qdrant for semantic search
        await vectorService.upsert(
            `dl_session:${sessionId}`,
            summary,
            { userId, sessionId, circuitId: circuit.id, score: session.score, type: 'dl_session' }
        ).catch((err) => {
            console.warn('[DL] Failed to index session in vector store:', err);
        });

        // Dual-write to the main interview store so dashboard/history picks it up
        await interviewService.saveInterviewResult(userId, {
            topic: `Digital Logic — ${circuit.title}`,
            score: session.score,
            summary,
            details: userTurns.map((t, i) => ({
                question: session.conversationHistory.filter((h) => h.role === 'assistant')[i]?.content ?? '',
                answer: t.content,
                rating: 0,
                feedback: '',
            })) as unknown as Record<string, unknown>,
            startedAt: session.startedAt,
        }).catch((err) => {
            console.warn('[DL] Failed to dual-write to interview store:', err);
        });

        return { session: saved ?? updatedSession, aiFeedback };
    }

    /**
     * Semantic search over a user's past DL simulation sessions.
     */
    async searchSessions(
        userId: string,
        query: string,
        topK = 5
    ): Promise<{ id: string; score: number; text: string; metadata: Record<string, unknown> }[]> {
        const candidateK = Math.max(topK * 5, 20);
        const results = await vectorService.search(query, candidateK);
        return results
            .filter((r) => r.metadata?.userId === userId && r.metadata?.type === 'dl_session')
            .slice(0, topK);
    }

    // ────────────────────────────────────────────
    // Private helpers
    // ────────────────────────────────────────────

    private async _indexCircuit(circuit: DigitalLogicCircuit): Promise<void> {
        const text = [
            circuit.title,
            circuit.description,
            circuit.expectedBehavior,
            circuit.tags.join(' '),
        ]
            .filter(Boolean)
            .join('. ');

        await vectorService.upsert(`dl_circuit:${circuit.id}`, text, {
            type: 'dl_circuit',
            circuitId: circuit.id,
            difficulty: circuit.difficulty,
            circuitType: circuit.circuitType,
        }).catch((err) => {
            console.warn('[DL] Failed to index circuit in vector store:', err);
        });
    }
}

export const dlService = new DlService();
