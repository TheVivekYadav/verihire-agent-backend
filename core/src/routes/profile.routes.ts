import { Router } from 'express';
import { requireAuth, requireAgentAuth } from '../middleware/auth';
import { profileController } from '../controllers/profile.controller';
import { profileCompletenessService, skillService, skillGraphService } from '../services/profile.service';
import { activityLogger } from '../middleware/activityLogger';

/** Base URL for the mem0 managed cloud API */
const MEM0_API_BASE_URL = process.env.MEM0_API_BASE_URL || 'https://api.mem0.ai/v1';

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
 * Requires: Authentication
 */
router.get(
    '/',
    requireAuth,
    profileController.getProfile.bind(profileController)
);

/**
 * GET /api/profile/graph
 * Get profile graph visualization data
 * Requires: Authentication
 */
router.get(
    '/graph',
    requireAuth,
    profileController.getProfileGraph.bind(profileController)
);

/**
 * PUT /api/profile
 * Update user profile
 * Requires: Authentication
 */
router.put(
    '/',
    requireAuth,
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
 * GET /api/profile/skill-graph
 * Returns D3-ready skill graph nodes and edges for the authenticated user.
 * Includes both HAS_SKILL (profile) and PRACTICED (interview history) edges.
 * Requires: Authentication
 */
router.get('/skill-graph', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const graph = await skillGraphService.getSkillGraph(userId);
        res.json(graph);
    } catch (error) {
        console.error('Error fetching skill graph:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/profile/learning-path
 * Returns 3–5 recommended topics ordered by weakest average score.
 * Requires: Authentication
 */
router.get('/learning-path', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const path = await skillGraphService.getLearningPath(userId);
        res.json({ recommendations: path });
    } catch (error) {
        console.error('Error fetching learning path:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/profile/memories
 * Returns the mem0 memories stored for the authenticated user.
 * Requires MEM0_API_KEY to be set for the managed mem0 cloud service.
 * Requires: Authentication
 */
router.get('/memories', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const mem0ApiKey = process.env.MEM0_API_KEY;
        if (!mem0ApiKey) {
            return res.json({ memories: [], note: 'Memory cloud not configured (MEM0_API_KEY not set)' });
        }
        const response = await fetch(`${MEM0_API_BASE_URL}/memories/?user_id=${encodeURIComponent(userId)}`, {
            headers: { Authorization: `Token ${mem0ApiKey}` },
        });
        if (!response.ok) {
            const text = await response.text();
            console.error('[Memories] mem0 API error:', text);
            return res.status(response.status).json({ error: 'Failed to fetch memories from mem0' });
        }
        const data = await response.json();
        const memories = Array.isArray(data) ? data : (data.results ?? data.memories ?? []);
        res.json({ memories });
    } catch (error) {
        console.error('Error fetching memories:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/profile/memories/:id
 * Deletes a specific mem0 memory by its ID.
 * Requires MEM0_API_KEY to be set.
 * Requires: Authentication
 */
router.delete('/memories/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const mem0ApiKey = process.env.MEM0_API_KEY;
        if (!mem0ApiKey) {
            return res.status(400).json({ error: 'Memory cloud not configured (MEM0_API_KEY not set)' });
        }
        const { id } = req.params;
        const response = await fetch(`${MEM0_API_BASE_URL}/memories/${encodeURIComponent(id)}/`, {
            method: 'DELETE',
            headers: { Authorization: `Token ${mem0ApiKey}` },
        });
        if (!response.ok && response.status !== 404) {
            return res.status(response.status).json({ error: 'Failed to delete memory' });
        }
        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting memory:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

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
