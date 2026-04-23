/**
 * Digital Logic Service
 *
 * Orchestrates the complete digital logic simulation interview workflow:
 *   - Circuit CRUD (admin)
 *   - Live simulation (user)
 *   - Session lifecycle: start → ask → answer → end
 *   - Qdrant KB indexing of circuit notes and completed sessions
 */

import crypto from 'crypto';
import type { DlCircuit, DlQuestion } from './mongodb.service';
import { mongoDBService } from './mongodb.service';
import { dlAIService } from './dlAI.service';
import { dlSimulatorService } from './dlSimulator.service';
import { vectorService } from './vector.service';

export class DlService {
    // ────────────────────────────────────────────
    // Admin Config
    // ────────────────────────────────────────────

    async getAdminConfig() {
        return mongoDBService.getDlAdminConfig();
    }

    async updateAdminConfig(
        adminId: string,
        data: Parameters<typeof mongoDBService.updateDlAdminConfig>[0]
    ) {
        return mongoDBService.updateDlAdminConfig(data, adminId);
    }

    // ────────────────────────────────────────────
    // Circuit Management (admin)
    // ────────────────────────────────────────────

    async createCircuit(
        adminId: string,
        data: Omit<DlCircuit, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
    ): Promise<DlCircuit> {
        const errors = await dlSimulatorService.validateCircuit({
            ...data,
            id: 'temp',
            createdBy: adminId,
            createdAt: new Date(),
            updatedAt: new Date(),
        }, (id) => this.getCircuit(id));
        if (errors.length > 0) {
            throw Object.assign(new Error(errors.join('; ')), { statusCode: 400 });
        }

        const now = new Date();
        const circuit: DlCircuit = {
            ...data,
            id: crypto.randomUUID(),
            createdBy: adminId,
            createdAt: now,
            updatedAt: now,
        };

        await mongoDBService.createDlCircuit(circuit);

        // Index conceptual notes in Qdrant for KB retrieval
        if (circuit.conceptualNotes) {
            await vectorService.upsert(
                `dl_circuit:${circuit.id}`,
                `${circuit.title}\n${circuit.description}\n${circuit.conceptualNotes}`,
                { type: 'dl_circuit', circuitId: circuit.id, title: circuit.title }
            );
        }

        return circuit;
    }

    async updateCircuit(
        id: string,
        data: Partial<Omit<DlCircuit, 'id' | 'createdBy' | 'createdAt'>>
    ): Promise<DlCircuit | null> {
        const updated = await mongoDBService.updateDlCircuit(id, data);
        if (!updated) return null;

        // Re-index in Qdrant if notes changed
        if (data.conceptualNotes !== undefined) {
            await vectorService.upsert(
                `dl_circuit:${id}`,
                `${updated.title}\n${updated.description}\n${updated.conceptualNotes}`,
                { type: 'dl_circuit', circuitId: id, title: updated.title }
            );
        }

        return updated;
    }

    async deleteCircuit(id: string): Promise<boolean> {
        const deleted = await mongoDBService.deleteDlCircuit(id);
        if (deleted) {
            await vectorService.delete(`dl_circuit:${id}`);
        }
        return deleted;
    }

    async listCircuits(filters?: { difficulty?: string; category?: string; isComponent?: boolean; ownerId?: string }): Promise<Omit<DlCircuit, 'conceptualNotes'>[]> {
        const circuits = await mongoDBService.listDlCircuits(filters);
        return circuits.map(({ conceptualNotes: _cn, ...rest }) => { void _cn; return rest; });
    }

    async getCircuit(id: string): Promise<DlCircuit | null> {
        return mongoDBService.getDlCircuitById(id);
    }

    // ────────────────────────────────────────────
    // Live Simulation
    // ────────────────────────────────────────────

    async simulate(
        circuitId: string,
        inputs: Record<string, number>
    ): Promise<{ signals: Record<string, number>; outputs: Record<string, number> }> {
        const circuit = await mongoDBService.getDlCircuitById(circuitId);
        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        // Validate all required inputs are provided and are 0/1
        for (const inp of circuit.inputs) {
            if (inputs[inp] === undefined) {
                throw Object.assign(
                    new Error(`Missing input value for port "${inp}"`),
                    { statusCode: 400 }
                );
            }
            if (inputs[inp] !== 0 && inputs[inp] !== 1) {
                throw Object.assign(
                    new Error(`Input "${inp}" must be 0 or 1`),
                    { statusCode: 400 }
                );
            }
        }

        const signals = await dlSimulatorService.evaluate(circuit, inputs, (id) => this.getCircuit(id));
        const outputs = dlSimulatorService.extractOutputs(circuit, signals);
        return { signals, outputs };
    }

    async generateTruthTable(circuitId: string) {
        const circuit = await mongoDBService.getDlCircuitById(circuitId);
        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }
        const rows = await dlSimulatorService.generateTruthTable(circuit, (id) => this.getCircuit(id));
        const headers = [...circuit.inputs, ...circuit.outputs];
        return { headers, rows };
    }

    async observeSimulation(
        circuitId: string,
        inputs: Record<string, number>,
        signals: Record<string, number>,
        interactionCount: number
    ) {
        const [circuit, config] = await Promise.all([
            mongoDBService.getDlCircuitById(circuitId),
            mongoDBService.getDlAdminConfig(),
        ]);
        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }
        return dlAIService.generateObservation(circuit, inputs, signals, interactionCount, config);
    }

    // ────────────────────────────────────────────
    // Session Lifecycle
    // ────────────────────────────────────────────

    async startSession(userId: string, circuitId: string) {
        const circuit = await mongoDBService.getDlCircuitById(circuitId);
        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        const now = new Date();
        const session = await mongoDBService.createDlSession({
            id: crypto.randomUUID(),
            userId,
            circuitId,
            status: 'active',
            questionsAsked: [],
            startedAt: now,
            createdAt: now,
            updatedAt: now,
        });

        return mongoDBService.getDlSessionById(session, userId);
    }

    async getSession(userId: string, sessionId: string) {
        const session = await mongoDBService.getDlSessionById(sessionId, userId);
        if (!session) return null;

        // Mask expectedOutput in questions before sending to client
        return {
            ...session,
            questionsAsked: session.questionsAsked.map(({ expectedOutput: _eo, ...rest }) => {
                void _eo;
                return rest;
            }),
        };
    }

    async askNextQuestion(userId: string, sessionId: string) {
        const session = await mongoDBService.getDlSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status === 'completed') {
            throw Object.assign(new Error('Session is already completed'), { statusCode: 400 });
        }

        const [circuit, config] = await Promise.all([
            mongoDBService.getDlCircuitById(session.circuitId),
            mongoDBService.getDlAdminConfig(),
        ]);

        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        if (session.questionsAsked.length >= config.maxQuestionsPerSession) {
            throw Object.assign(
                new Error('Maximum questions reached. Please end the session.'),
                { statusCode: 400 }
            );
        }

        // Fetch KB context from Qdrant
        const kbResults = await vectorService.search(
            `${circuit.title} digital logic gates`,
            5,
            { must: [{ key: 'type', value: 'dl_circuit' }] }
        );
        const kbContext = kbResults.map((r) => r.text).join('\n\n');

        // Generate question from AI
        const generated = await dlAIService.generateQuestion(
            circuit,
            session.questionsAsked,
            kbContext,
            config
        );

        const question: DlQuestion = {
            id: crypto.randomUUID(),
            questionText: generated.questionText,
            questionType: generated.questionType,
            askedAt: new Date(),
        };

        // For simulation questions, run the simulator to get expected output
        if (generated.questionType === 'simulation' && generated.inputVector) {
            const signals = await dlSimulatorService.evaluate(circuit, generated.inputVector, (id) => this.getCircuit(id));
            question.inputVector = generated.inputVector;
            question.expectedOutput = dlSimulatorService.extractOutputs(circuit, signals);
        }

        await mongoDBService.appendDlQuestion(sessionId, question);

        // Return question without expectedOutput
        const { expectedOutput: _eo, ...safeQuestion } = question;
        void _eo;
        return { question: safeQuestion };
    }

    async submitAnswer(
        userId: string,
        sessionId: string,
        questionId: string,
        answer: string
    ) {
        const session = await mongoDBService.getDlSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status === 'completed') {
            throw Object.assign(new Error('Session is already completed'), { statusCode: 400 });
        }

        const question = session.questionsAsked.find((q) => q.id === questionId);
        if (!question) {
            throw Object.assign(new Error('Question not found'), { statusCode: 404 });
        }
        if (question.userAnswer !== undefined) {
            throw Object.assign(new Error('Question already answered'), { statusCode: 400 });
        }

        const [circuit, config] = await Promise.all([
            mongoDBService.getDlCircuitById(session.circuitId),
            mongoDBService.getDlAdminConfig(),
        ]);

        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        const simResult =
            question.questionType === 'simulation' && question.expectedOutput
                ? question.expectedOutput
                : null;

        const { evaluation, rating } = await dlAIService.evaluateAnswer(
            question,
            answer,
            circuit,
            simResult,
            config
        );

        const now = new Date();
        await mongoDBService.updateDlQuestion(sessionId, questionId, {
            userAnswer: answer,
            aiEvaluation: evaluation,
            rating,
            answeredAt: now,
        });

        return { evaluation, rating };
    }

    async endSession(userId: string, sessionId: string) {
        const session = await mongoDBService.getDlSessionById(sessionId, userId);
        if (!session) {
            throw Object.assign(new Error('Session not found'), { statusCode: 404 });
        }
        if (session.status === 'completed') {
            // Idempotent — return existing result
            return session;
        }

        const [circuit, config] = await Promise.all([
            mongoDBService.getDlCircuitById(session.circuitId),
            mongoDBService.getDlAdminConfig(),
        ]);

        if (!circuit) {
            throw Object.assign(new Error('Circuit not found'), { statusCode: 404 });
        }

        const feedback = await dlAIService.generateFinalFeedback(session, circuit, config);

        const now = new Date();
        const updated = await mongoDBService.updateDlSession(sessionId, {
            status: 'completed',
            score: feedback.score,
            summary: feedback.summary,
            aiFeedback: {
                strengths: feedback.strengths,
                weaknesses: feedback.weaknesses,
                recommendations: feedback.recommendations,
                generatedAt: now,
            },
            endedAt: now,
        });

        // Index session summary in Qdrant
        if (feedback.summary) {
            await vectorService.upsert(
                `dl_session:${sessionId}`,
                feedback.summary,
                { userId, type: 'dl_session', circuitId: session.circuitId, score: feedback.score }
            );
        }

        return updated;
    }

    async getSessionHistory(userId: string, page = 1, limit = 20) {
        return mongoDBService.getUserDlSessionsPaginated(userId, page, limit);
    }

    // ────────────────────────────────────────────
    // Admin queries
    // ────────────────────────────────────────────

    async listAllSessions(
        page: number,
        limit: number,
        filters?: { userId?: string; circuitId?: string; status?: string }
    ) {
        return mongoDBService.listAllDlSessionsPaginated(page, limit, filters);
    }
}

export const dlService = new DlService();
