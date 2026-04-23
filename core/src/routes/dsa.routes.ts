import { Router } from 'express';
import { activityLogger } from '../middleware/activityLogger';
import { requireAuth } from '../middleware/auth';
import { dsaService } from '../services/dsa.service';

const router = Router();

// ── Problem listing & detail ──────────────────────────────────────────────────

/**
 * GET /api/dsa/problems
 * List all DSA problems enriched with the authenticated user's attempt status.
 * Optional query params: difficulty, category
 */
router.get('/problems', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { difficulty, category } = req.query as {
            difficulty?: string;
            category?: string;
        };

        const problems = await dsaService.listProblemsForUser(userId, {
            difficulty,
            category,
        });

        res.json({ problems });
    } catch (error) {
        console.error('[DSA] Error listing problems:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dsa/problems/:id
 * Return a single problem. Solution is stripped unless the trial window has expired.
 */
router.get('/problems/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const problem = await dsaService.getProblemForUser(req.params.id, userId);
        if (!problem) return res.status(404).json({ error: 'Problem not found' });

        res.json({ problem });
    } catch (error) {
        console.error('[DSA] Error fetching problem:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Attempts ─────────────────────────────────────────────────────────────────

/**
 * POST /api/dsa/attempts
 * Start (or resume) a trial attempt for the authenticated user.
 * Body: { problemId: string }
 */
router.post('/attempts', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { problemId } = req.body as { problemId?: string };
        if (!problemId) return res.status(400).json({ error: 'problemId is required' });

        const { attempt, isNew } = await dsaService.startAttempt(userId, problemId);
        res.status(isNew ? 201 : 200).json({ attempt, isNew });
    } catch (error) {
        console.error('[DSA] Error starting attempt:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dsa/attempts/:attemptId
 * Get the current state of an attempt (status, days remaining, hints).
 */
router.get('/attempts/:attemptId', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const attempt = await dsaService.getAttemptById(req.params.attemptId, userId);
        if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

        const status = await dsaService.getAttemptStatus(userId, attempt.problemId);
        res.json(status);
    } catch (error) {
        console.error('[DSA] Error fetching attempt:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dsa/attempts/:attemptId/submit
 * Submit pseudo-code for AI feedback.
 * Body: { pseudoCode: string }
 */
router.post('/attempts/:attemptId/submit', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { pseudoCode } = req.body as { pseudoCode?: string };
        if (!pseudoCode?.trim()) {
            return res.status(400).json({ error: 'pseudoCode is required' });
        }

        const result = await dsaService.submitPseudoCode(
            userId,
            req.params.attemptId,
            pseudoCode.trim()
        );
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error submitting pseudo-code:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * POST /api/dsa/attempts/:attemptId/hint
 * Request a daily hint (max per day is admin-configurable).
 * Body: { pseudoCode?: string }  — optional current thinking to provide context
 */
router.post('/attempts/:attemptId/hint', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { pseudoCode = '' } = req.body as { pseudoCode?: string };

        const result = await dsaService.requestHint(
            userId,
            req.params.attemptId,
            pseudoCode.trim()
        );
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error requesting hint:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * GET /api/dsa/attempts/:attemptId/conversation
 * Retrieve the full conversation history for an attempt.
 */
router.get('/attempts/:attemptId/conversation', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const conversation = await dsaService.getConversationHistory(
            userId,
            req.params.attemptId
        );
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

        res.json({ conversation });
    } catch (error) {
        console.error('[DSA] Error fetching conversation:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/dsa/attempts/:attemptId/view-solution
 * Unlock and return the solution — only allowed after the trial window expires.
 */
router.post('/attempts/:attemptId/view-solution', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const result = await dsaService.viewSolution(userId, req.params.attemptId);
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error viewing solution:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * POST /api/dsa/attempts/:attemptId/mark-understood
 * Mark the attempt as understood — blocks future viewing and forces a fresh re-attempt.
 */
router.post('/attempts/:attemptId/mark-understood', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const attempt = await dsaService.markUnderstood(userId, req.params.attemptId);
        res.json({ attempt });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error marking as understood:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

// ── Code Judge ───────────────────────────────────────────────────────────────

/**
 * POST /api/dsa/attempts/:attemptId/code-submit
 * Submit real code to be executed against test cases via Judge0.
 * Body: { language: string; code: string; runOnly?: boolean }
 * runOnly=true runs only visible test cases (Run button), false runs all (Submit button).
 * Only allowed after trial has expired.
 */
router.post('/attempts/:attemptId/code-submit', requireAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { language, code, runOnly = false } = req.body as {
            language?: string;
            code?: string;
            runOnly?: boolean;
        };
        if (!language || !code?.trim()) {
            return res.status(400).json({ error: 'language and code are required' });
        }

        const result = await dsaService.submitCode(
            userId,
            req.params.attemptId,
            language,
            code.trim(),
            runOnly
        );
        res.json(result);
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error submitting code:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

/**
 * GET /api/dsa/attempts/:attemptId/code-submissions
 * Get all past code submissions for an attempt.
 */
router.get('/attempts/:attemptId/code-submissions', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const submissions = await dsaService.getCodeSubmissions(userId, req.params.attemptId);
        res.json({ submissions });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        console.error('[DSA] Error fetching code submissions:', error);
        res.status(statusCode).json({ error: error.message || 'Internal server error' });
    }
});

export default router;

