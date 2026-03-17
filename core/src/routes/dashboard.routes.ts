import { Router } from 'express';
import { dashboardService } from '../services/dashboard.service';

const router = Router();

router.get('/stats', async (req, res) => {
    try {
        // In a real app, we'd get userId from the auth token middleware
        // For now, we'll accept it as a query param or header for testing
        // Or assume the auth middleware attaches it to req.user

        // Assuming auth middleware is used and attaches user to req (not implemented here fully yet)
        // Let's check headers or query for now to be flexible
        const userId = req.headers['x-user-id'] as string || req.query.userId as string;

        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        const stats = await dashboardService.getDashboardStats(userId);
        res.json(stats);
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
