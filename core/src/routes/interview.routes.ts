import { Router } from 'express';
import { requireAuth, requireAgentAuth } from '../middleware/auth';
import { interviewService } from '../services/interview.service';

const router = Router();

/**
 * POST /api/interview/save
 * Save interview results – called by the voice agent after a session ends.
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.post('/save', requireAgentAuth, async (req, res) => {
    try {
        const userId = req.agentUserId!;
        const { topic, score, summary, details } = req.body;

        if (!topic) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const result = await interviewService.saveInterviewResult(userId, {
            topic,
            score,
            summary,
            details
        });

        res.json({ success: true, interview: result });
    } catch (error) {
        console.error('Error saving interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/search
 * Semantic search over the authenticated user's past interview summaries.
 * Uses the in-process vector store for similarity ranking.
 * Query params: q (required), topK (optional, default 5)
 * Requires: Clerk authentication
 */
router.get('/search', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const query = (req.query.q as string | undefined)?.trim();
        if (!query) {
            return res.status(400).json({ error: 'q (query) parameter is required' });
        }

        const topK = Math.min(Math.max(parseInt(req.query.topK as string) || 5, 1), 20);
        const results = await interviewService.searchSimilarInterviews(userId, query, topK);

        res.json({ query, results });
    } catch (error) {
        console.error('Error searching interviews:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/context/:userId
 * Retrieve semantically relevant past interview summaries for a given topic.
 * Called by the voice agent before starting an interview session to personalise
 * questions based on the candidate's past performance.
 * Query params: topic (required), topK (optional, default 3)
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.get('/context/:userId', requireAgentAuth, async (req, res) => {
    try {
        const userId = req.agentUserId!;

        const topic = (req.query.topic as string | undefined)?.trim();
        if (!topic) {
            return res.status(400).json({ error: 'topic query parameter is required' });
        }

        const topK = Math.min(Math.max(parseInt(req.query.topK as string) || 3, 1), 10);
        const results = await interviewService.searchSimilarInterviews(userId, topic, topK);

        res.json({ topic, results });
    } catch (error) {
        console.error('Error fetching interview context:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/history
 * Retrieve a user's interview history from MongoDB.
 * Supports optional pagination via ?page= and ?limit= query params.
 * Requires: Clerk authentication
 */
router.get('/history', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);

        const { sessions, total } = await interviewService.getInterviewHistory(userId, page, limit);
        res.json({
            sessions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Error fetching interview history:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/:id
 * Retrieve a specific interview session by ID.
 * Requires: Clerk authentication
 */
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const interviewId = req.params.id;
        const interview = await interviewService.getInterviewById(userId, interviewId);

        if (!interview) {
            return res.status(404).json({ error: 'Interview not found' });
        }

        res.json({ interview });
    } catch (error) {
        console.error('Error fetching interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/interview/:id
 * Delete a specific interview from the user's history.
 * Removes from both Neo4j and MongoDB.
 * Requires: Clerk authentication
 */
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const interviewId = req.params.id;
        const deleted = await interviewService.deleteInterview(userId, interviewId);

        if (!deleted) {
            return res.status(404).json({ error: 'Interview not found' });
        }

        res.json({ success: true, message: 'Interview deleted successfully' });
    } catch (error) {
        console.error('Error deleting interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
