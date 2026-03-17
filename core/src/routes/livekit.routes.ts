import { Router } from 'express';
import { requireAuth, requirePaidUser } from '../middleware/auth';
import { livekitController } from '../controllers/livekit.controller';

const router = Router();

/**
 * POST /api/livekit/token
 * Generate LiveKit access token for voice agent
 * Requires: Authentication + Paid subscription
 */
router.post(
    '/token',
    requireAuth,
    requirePaidUser,
    livekitController.generateToken.bind(livekitController)
);

export default router;
