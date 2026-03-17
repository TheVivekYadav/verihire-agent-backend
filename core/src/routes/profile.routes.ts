import { Router } from 'express';
import { requireAuth, requirePaidUser, requireAgentAuth } from '../middleware/auth';
import { profileController } from '../controllers/profile.controller';

const router = Router();

/**
 * GET /api/profile
 * Get user profile
 * Requires: Authentication + Paid subscription
 */
router.get(
    '/',
    requireAuth,
    requirePaidUser,
    profileController.getProfile.bind(profileController)
);

/**
 * GET /api/profile/graph
 * Get profile graph visualization data
 * Requires: Authentication + Paid subscription
 */
router.get(
    '/graph',
    requireAuth,
    requirePaidUser,
    profileController.getProfileGraph.bind(profileController)
);

/**
 * PUT /api/profile
 * Update user profile
 * Requires: Authentication + Paid subscription
 */
router.put(
    '/',
    requireAuth,
    requirePaidUser,
    profileController.updateProfile.bind(profileController)
);

/**
 * POST /api/profile/github
 * Link a GitHub account – scrapes public profile data to enrich the user
 * profile with languages, repositories and topics.
 * Requires: Authentication
 */
router.post(
    '/github',
    requireAuth,
    profileController.linkGitHub.bind(profileController)
);

/**
 * PUT /api/profile/linkedin
 * Save / update the user's LinkedIn profile URL.
 * Requires: Authentication
 */
router.put(
    '/linkedin',
    requireAuth,
    profileController.saveLinkedIn.bind(profileController)
);

/**
 * POST /api/profile/agent
 * Save profile data from voice agent
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.post(
    '/agent',
    requireAgentAuth,
    profileController.saveAgentProfile.bind(profileController)
);

/**
 * GET /api/profile/:userId
 * Get a user's profile by userId
 * Requires: Agent authentication via X-Agent-Secret header
 * Used by interview agent to fetch candidate profile for personalization
 */
router.get(
    '/:userId',
    requireAgentAuth,
    profileController.getProfileForAgent.bind(profileController)
);

export default router;

