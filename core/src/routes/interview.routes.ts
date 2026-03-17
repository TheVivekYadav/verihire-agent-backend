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
 * GET /api/interview/history
 * Retrieve a user's interview history from MongoDB.
 * Requires: Clerk authentication
 */
router.get('/history', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const sessions = await interviewService.getInterviewHistory(userId);
        res.json({ sessions });
    } catch (error) {
        console.error('Error fetching interview history:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
