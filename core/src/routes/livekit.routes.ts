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

/**
 * POST /api/livekit/room/dispatch-agent
 * Dispatch an additional agent into an existing LiveKit room.
 * Requires: Authentication
 */
router.post(
    '/room/dispatch-agent',
    requireAuth,
    livekitController.dispatchAgent.bind(livekitController)
);

/**
 * POST /api/livekit/room/invite
 * Generate a LiveKit access token for a real person (non-agent) to join an existing room.
 * Requires: Authentication
 */
router.post(
    '/room/invite',
    requireAuth,
    livekitController.inviteParticipant.bind(livekitController)
);

export default router;
