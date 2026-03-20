import { Router } from 'express';
import { requireAuth, requirePaidUser, requireAgentAuth } from '../middleware/auth';
import { profileController } from '../controllers/profile.controller';
import { profileCompletenessService, skillService, userSubscriptionService } from '../services/profile.service';
import { activityLogger } from '../middleware/activityLogger';

const router = Router();

// Log authenticated profile mutations
router.use(activityLogger);

/**
 * GET /api/profile/completeness
 * Returns a profile completeness score (0-100) and a breakdown of which
 * sections are filled in. Useful for onboarding prompts in the frontend.
 * Requires: Authentication
 */
router.get('/completeness', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const result = await profileCompletenessService.getProfileCompleteness(userId);
        res.json(result);
    } catch (error) {
        console.error('Error calculating profile completeness:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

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
 * DELETE /api/profile/skill/:skillName
 * Remove a specific skill from the user's profile.
 * Requires: Authentication
 */
router.delete('/skill/:skillName', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const { skillName } = req.params;
        if (!skillName) {
            return res.status(400).json({ error: 'Skill name is required' });
        }
        const removed = await skillService.removeSkill(userId, skillName);
        if (!removed) {
            return res.status(404).json({ error: 'Skill not found on profile' });
        }
        res.json({ success: true, message: `Skill "${skillName}" removed` });
    } catch (error) {
        console.error('Error removing skill:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/profile/subscription
 * Update a user's subscription status in Neo4j and Clerk.
 * Called by the frontend Stripe webhook after the Stripe signature has been
 * verified.  Using agent auth keeps Neo4j credentials out of the frontend.
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.post(
    '/subscription',
    requireAgentAuth,
    async (req, res) => {
        try {
            const agentUserId = req.agentUserId!;
            const { email, isPaid } = req.body;

            if (!email || typeof email !== 'string') {
                return res.status(400).json({ error: 'email is required' });
            }
            if (typeof isPaid !== 'boolean') {
                return res.status(400).json({ error: 'isPaid must be a boolean' });
            }

            await userSubscriptionService.mergeAndUpdateSubscription(agentUserId, email, isPaid);
            res.json({ success: true });
        } catch (error) {
            console.error('[Subscription Route Error]', error);
            res.status(500).json({ error: 'Failed to update subscription' });
        }
    }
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

