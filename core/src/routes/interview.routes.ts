import { Router } from 'express';
import { requireAgentAuth } from '../middleware/auth';
import { interviewService } from '../services/interview.service';

const router = Router();

router.post('/save', requireAgentAuth, async (req, res) => {
    try {
        const userId = req.agentUserId!;
        const { topic, score, summary, details } = req.body;

        // Basic validation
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

export default router;
