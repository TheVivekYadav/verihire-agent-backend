/**
 * Digital Logic Simulation Interview Routes
 *
 * User endpoints:
 *   GET  /api/dl/circuits              — list circuits
 *   GET  /api/dl/circuits/search       — semantic search
 *   GET  /api/dl/circuits/:id          — get circuit detail
 *   POST /api/dl/sessions              — start a session
 *   GET  /api/dl/sessions              — paginated session history
 *   GET  /api/dl/sessions/:sessionId   — get session state
 *   POST /api/dl/sessions/:sessionId/probe    — apply input vector
 *   POST /api/dl/sessions/:sessionId/answer   — submit text answer
 *   POST /api/dl/sessions/:sessionId/hint     — request a hint
 *   POST /api/dl/sessions/:sessionId/complete — end session + AI feedback
 *   GET  /api/dl/sessions/search       — semantic search over past sessions
 *
 * Admin endpoints (under /api/admin/dl — appended to admin.routes.ts):
 *   POST   /api/admin/dl/circuits
 *   PUT    /api/admin/dl/circuits/:id
 *   DELETE /api/admin/dl/circuits/:id
 *   GET    /api/admin/dl/config
 *   PUT    /api/admin/dl/config
 */

import { Router } from 'express';
import { activityLogger } from '../middleware/activityLogger';
import { requireAuth } from '../middleware/auth';
import { dlService } from '../services/dl.service';

const router = Router();

// ── Circuits ──────────────────────────────────────────────────────────────────

/**
 * GET /api/dl/circuits
 * List circuits with optional filters: difficulty, circuitType, tags (comma-separated)
 */
router.get('/circuits', requireAuth, async (req, res) => {
    try {
        const { difficulty, circuitType, tags } = req.query as {
            difficulty?: string;
            circuitType?: string;
            tags?: string;
        };

        const circuits = await dlService.listCircuits({
            difficulty,
            circuitType,
            tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : undefined,
        });

        res.json({ circuits });
    } catch (error) {
        console.error('[DL] Error listing circuits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/circuits/search?q=&difficulty=&circuitType=&topK=
 * Semantic search over circuits via Qdrant.
 */
router.get('/circuits/search', requireAuth, async (req, res) => {
    try {
        const query = (req.query.q as string | undefined)?.trim();
        if (!query) return res.status(400).json({ error: 'q (query) parameter is required' });

        const topK = Math.min(Math.max(Number(req.query.topK) || 5, 1), 20);
        const circuits = await dlService.searchCircuits(query, topK, {
            difficulty: req.query.difficulty as string | undefined,
            circuitType: req.query.circuitType as string | undefined,
        });

        res.json({ circuits });
    } catch (error) {
        console.error('[DL] Error searching circuits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/circuits/:id
 * Get a single circuit by ID.
 */
router.get('/circuits/:id', requireAuth, async (req, res) => {
    try {
        const circuit = await dlService.getCircuitById(req.params.id);
        if (!circuit) return res.status(404).json({ error: 'Circuit not found' });
        res.json({ circuit });
    } catch (error) {
        console.error('[DL] Error fetching circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Sessions ──────────────────────────────────────────────────────────────────

/**
 * POST /api/dl/sessions
 * Start a new simulation interview session.
 * Body: { circuitId: string }
 */
router.post('/sessions', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { circuitId } = req.body as { circuitId?: string };
        if (!circuitId) return res.status(400).json({ error: 'circuitId is required' });

        const result = await dlService.startSession(userId, circuitId);
        res.status(201).json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DL] Error starting session:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * GET /api/dl/sessions
 * Paginated list of the authenticated user's past simulation sessions.
 * Query params: page?, limit?
 */
router.get('/sessions', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);

        const result = await dlService.listSessions(userId, page, limit);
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
        console.error('[DL] Error listing sessions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/sessions/search?q=&topK=
 * Semantic search over the authenticated user's past session summaries.
 */
router.get('/sessions/search', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const query = (req.query.q as string | undefined)?.trim();
        if (!query) return res.status(400).json({ error: 'q (query) parameter is required' });

        const topK = Math.min(Math.max(Number(req.query.topK) || 5, 1), 20);
        const results = await dlService.searchSessions(userId, query, topK);
        res.json({ results });
    } catch (error) {
        console.error('[DL] Error searching sessions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dl/sessions/:sessionId
 * Get the current state + full conversation history of a session.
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
 * POST /api/dl/sessions/:sessionId/probe
 * Apply a specific input vector to the circuit simulator.
 * Body: { inputs: Record<string, 0 | 1> }
 * Returns the deterministic outputs from the simulator.
 */
router.post('/sessions/:sessionId/probe', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { inputs } = req.body as { inputs?: Record<string, 0 | 1> };
        if (!inputs || typeof inputs !== 'object') {
            return res.status(400).json({ error: 'inputs (object) is required' });
        }

        const result = await dlService.probeCircuit(userId, req.params.sessionId, inputs);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DL] Error probing circuit:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/answer
 * Submit a text answer to the current interview question.
 * Body: { message: string }
 */
router.post('/sessions/:sessionId/answer', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { message } = req.body as { message?: string };
        if (!message?.trim()) return res.status(400).json({ error: 'message is required' });

        const result = await dlService.submitAnswer(userId, req.params.sessionId, message.trim());
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DL] Error submitting answer:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/hint
 * Request a hint for the current session.
 * Subject to maxHintsPerSession from admin config.
 */
router.post('/sessions/:sessionId/hint', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const result = await dlService.requestHint(userId, req.params.sessionId);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DL] Error requesting hint:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * POST /api/dl/sessions/:sessionId/complete
 * End the session, generate AI feedback, and save to the interview history.
 */
router.post('/sessions/:sessionId/complete', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const result = await dlService.completeSession(userId, req.params.sessionId);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DL] Error completing session:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

export default router;
