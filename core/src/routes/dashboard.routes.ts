import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { dashboardService } from '../services/dashboard.service';
import { dashboardServiceV2 } from '../services/dashboard.service';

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

/**
 * GET /api/dashboard/stats-v2
 * Enriched graph-powered dashboard stats: streak, skill gaps, improvement delta.
 * Requires: Authentication
 */
router.get('/stats-v2', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const stats = await dashboardServiceV2.getStatsV2(userId);
        res.json(stats);
    } catch (error) {
        console.error('Error fetching dashboard stats-v2:', error);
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

export default router;
