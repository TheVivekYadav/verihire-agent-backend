import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { livekitController } from '../controllers/livekit.controller';

const router = Router();

/**
 * POST /api/livekit/token
 * Generate LiveKit access token for voice agent
 * Requires: Authentication
 */
router.post(
    '/token',
    requireAuth,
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
 * Optional body.role sets the participant's room role (default: "candidate").
 * Requires: Authentication
 */
router.post(
    '/room/invite',
    requireAuth,
    livekitController.inviteParticipant.bind(livekitController)
);

/**
 * GET /api/livekit/room/:roomName/participants
 * List all participants currently in a room (used by the interviewer control panel).
 * Requires: Authentication
 */
router.get(
    '/room/:roomName/participants',
    requireAuth,
    livekitController.listParticipants.bind(livekitController)
);

/**
 * POST /api/livekit/room/remove-participant
 * Remove (kick) a participant from a room.
 * Body: { roomName, participantIdentity }
 * Requires: Authentication
 */
router.post(
    '/room/remove-participant',
    requireAuth,
    livekitController.removeParticipant.bind(livekitController)
);

/**
 * POST /api/livekit/room/mute-participant
 * Mute or unmute a participant.
 * Body: { roomName, participantIdentity, muted: boolean }
 * Requires: Authentication
 */
router.post(
    '/room/mute-participant',
    requireAuth,
    livekitController.muteParticipant.bind(livekitController)
);

/**
 * POST /api/livekit/room/update-participant-role
 * Promote or demote a participant's room role.
 * Body: { roomName, participantIdentity, role: "candidate" | "interviewer" | "observer" }
 * Requires: Authentication
 */
router.post(
    '/room/update-participant-role',
    requireAuth,
    livekitController.updateParticipantRole.bind(livekitController)
);

export default router;
