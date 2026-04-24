import { Router } from 'express';
import { activityLogger } from '../middleware/activityLogger';
import { requireAuth } from '../middleware/auth';
import { dlService } from '../services/dl.service';

const router = Router();

// ── Config ─────────────────────────────────────────────────────────────────────

/**
 * GET /api/dl/config
 * Returns public DL session configuration (maxQuestionsPerSession etc.).
 */
router.get('/config', requireAuth, async (_req, res) => {
    try {
        const config = await dlService.getAdminConfig();
        res.json({ config });
    } catch (error) {
        console.error('[DL] Error fetching config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Components ─────────────────────────────────────────────────────────────

/**
 * GET /api/dl/components
 * List the user's saved reusable components.
 */
router.get('/components', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        const components = await dlService.listCircuits({ isComponent: true, ownerId: userId });
        res.json({ components });
    } catch (error) {
        console.error('[DL] Error listing components:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dl/components
 * Save a new reusable component.
 */
router.post('/components', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const data = req.body;
        const circuit = await dlService.createCircuit(userId, {
            ...data,
            isComponent: true,
            ownerId: userId,
        });
        res.status(201).json({ circuit });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error saving component:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Circuit listing & detail ──────────────────────────────────────────────────

/**
 * GET /api/dl/circuits
 * List all digital logic circuits (conceptualNotes stripped).
 * Optional query params: difficulty, category
 */
router.get('/circuits', requireAuth, async (req, res) => {
    try {
        const { difficulty, category } = req.query as {
            difficulty?: string;
            category?: string;
        };

        const circuits = await dlService.listCircuits({ difficulty, category });
        res.json({ circuits });
    } catch (error) {
        console.error('[DL] Error listing circuits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/circuits/:id
 * Return a single circuit definition (gates, inputs, outputs).
 */
router.get('/circuits/:id', requireAuth, async (req, res) => {
    try {
        const circuit = await dlService.getCircuit(req.params.id);
        if (!circuit) return res.status(404).json({ error: 'Circuit not found' });

        // Strip conceptualNotes from user-facing response
        const { conceptualNotes: _cn, ...safeCircuit } = circuit;
        void _cn;
        res.json({ circuit: safeCircuit });
    } catch (error) {
        console.error('[DL] Error fetching circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Live Simulation ───────────────────────────────────────────────────────────

/**
 * POST /api/dl/circuits/:id/simulate
 * Evaluate the circuit for the given input vector.
 * Body: { inputs: { A: 1, B: 0, ... } }
 * Returns the full signal map and the output values.
 */
router.post('/circuits/:id/simulate', requireAuth, activityLogger, async (req, res) => {
    try {
        const { inputs } = req.body as { inputs?: Record<string, number> };
        if (!inputs || typeof inputs !== 'object') {
            return res.status(400).json({ error: 'inputs object is required' });
        }

        const result = await dlService.simulate(req.params.id, inputs);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error simulating circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/circuits/:id/truth-table
 * Generate the complete truth table for a circuit (all 2^n input combinations).
 * Returns { headers: string[], rows: Record<string,number>[] }
 */
router.get('/circuits/:id/truth-table', requireAuth, async (req, res) => {
    try {
        const result = await dlService.generateTruthTable(req.params.id);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error generating truth table:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dl/circuits/:id/observe
 * AI observer endpoint — called when user is actively interacting with the simulation.
 * Body: { inputs: Record<string,number>, signals: Record<string,number>, interactionCount: number }
 * Returns: { message: string, type: 'insight'|'question'|'hint' }
 */
router.post('/circuits/:id/observe', requireAuth, async (req, res) => {
    try {
        const { inputs, signals, interactionCount } = req.body as {
            inputs?: Record<string, number>;
            signals?: Record<string, number>;
            interactionCount?: number;
        };
        if (!inputs || !signals) {
            return res.status(400).json({ error: 'inputs and signals are required' });
        }
        const result = await dlService.observeSimulation(
            req.params.id,
            inputs,
            signals,
            interactionCount ?? 0
        );
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error observing simulation:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Sessions ──────────────────────────────────────────────────────────────────

/**
 * POST /api/dl/sessions
 * Start a new interview session for the authenticated user.
 * Body: { circuitId: string }
 */
router.post('/sessions', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { circuitId } = req.body as { circuitId?: string };
        if (!circuitId) return res.status(400).json({ error: 'circuitId is required' });

        const session = await dlService.startSession(userId, circuitId);
        res.status(201).json({ session });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error starting session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/sessions/:sessionId
 * Retrieve a session's state.
 * expectedOutput is masked in each question.
 */
router.get('/sessions/:sessionId', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const session = await dlService.getSession(userId, req.params.sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });

        res.json({ session });
    } catch (error) {
        console.error('[DL] Error fetching session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/ask
 * Request the next AI-generated question for the session.
 */
router.post('/sessions/:sessionId/ask', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const result = await dlService.askNextQuestion(userId, req.params.sessionId);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error asking question:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/answer
 * Submit the user's answer to a question and receive AI evaluation.
 * Body: { questionId: string, answer: string }
 */
router.post('/sessions/:sessionId/answer', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { questionId, answer } = req.body as { questionId?: string; answer?: string };
        if (!questionId) return res.status(400).json({ error: 'questionId is required' });
        if (!answer?.trim()) return res.status(400).json({ error: 'answer is required' });

        const result = await dlService.submitAnswer(userId, req.params.sessionId, questionId, answer.trim());
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error submitting answer:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/end
 * Finalize the session and generate the AI feedback report.
 */
router.post('/sessions/:sessionId/end', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const session = await dlService.endSession(userId, req.params.sessionId);
        res.json({ session });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[DL] Error ending session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/history
 * Paginated list of the user's completed DL sessions.
 * Query params: page, limit
 */
router.get('/history', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);

        const result = await dlService.getSessionHistory(userId, page, limit);
        res.json({
            sessions: result.sessions,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages: Math.ceil(result.total / limit),
            },
        });
    } catch (error) {
        console.error('[DL] Error fetching history:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
