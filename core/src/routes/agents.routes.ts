import { Router } from 'express';
import { requireAgentSecretAuth } from '../middleware/auth';
import { mongoDBService } from '../services/mongodb.service';

const router = Router();

/**
 * GET /api/agents/config/:agentId
 * Retrieve a voice agent configuration by its ID.
 * Called by the Python voice-agent worker at session start to obtain
 * model settings and optional custom instructions.
 * Requires: Agent authentication via X-Agent-Secret header.
 */
router.get('/config/:agentId', requireAgentSecretAuth, async (req, res) => {
    try {
        const { agentId } = req.params;
        const config = await mongoDBService.getVoiceAgentConfigById(agentId);
        if (!config) {
            return res.status(404).json({ error: 'Agent config not found' });
        }
        res.json({ config });
    } catch (error) {
        console.error('[Agents] Error fetching agent config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
