import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { dashboardService } from '../services/dashboard.service';

const router = Router();

router.get('/stats', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const stats = await dashboardService.getDashboardStats(userId);
        res.json(stats);
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.get('/public-rooms', requireAuth, async (_req, res) => {
    try {
        const rooms = await dashboardService.getPublicRooms();
        res.json({ rooms });
    } catch (error) {
        console.error('Error fetching public rooms:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dashboard/trends
 * Returns score-over-time data for the authenticated user.
 * Requires: Clerk authentication
 */
router.get('/trends', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const trend = await dashboardService.getScoreTrend(userId);
        const weakAreas = await dashboardService.getWeakAreas(userId);
        res.json({ trend, weakAreas });
    } catch (error) {
        console.error('Error fetching trends:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/dashboard/benchmark?topic=X
 * Returns how the user compares to the platform average for a given topic.
 * Requires: Clerk authentication
 */
router.get('/benchmark', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const topic = (req.query.topic as string | undefined)?.trim();
        if (!topic) return res.status(400).json({ error: 'topic query parameter is required' });

        const benchmark = await dashboardService.getBenchmark(userId, topic);
        res.json(benchmark);
    } catch (error) {
        console.error('Error fetching benchmark:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
