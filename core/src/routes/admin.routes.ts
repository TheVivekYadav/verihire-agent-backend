import { Router } from 'express';
import { requireAuth, requireAdminAuth } from '../middleware/auth';
import { adminService } from '../services/admin.service';
import { mongoDBService } from '../services/mongodb.service';
import { activityLogger } from '../middleware/activityLogger';

const router = Router();

// All admin routes require Clerk authentication first, then admin role check
router.use(requireAuth, requireAdminAuth, activityLogger);

// ── Global Stats ─────────────────────────────────────────────────────────────

/**
 * GET /api/admin/stats
 * Returns platform-wide statistics: total users, interviews, knowledge entries, etc.
 */
router.get('/stats', async (_req, res) => {
    try {
        const stats = await adminService.getStats();
        res.json(stats);
    } catch (error) {
        console.error('[Admin] Error fetching stats:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── User Management ───────────────────────────────────────────────────────────

/**
 * GET /api/admin/users
 * List all users (paginated). Query params: page, limit
 */
router.get('/users', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const result = await adminService.listUsers(page, limit);
        res.json(result);
    } catch (error) {
        console.error('[Admin] Error listing users:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/users/:userId/role
 * Update a user's role (user | admin).
 * Body: { role: "user" | "admin" }
 */
router.put('/users/:userId/role', async (req, res) => {
    try {
        const { userId } = req.params;
        const { role } = req.body as { role?: string };

        if (role !== 'user' && role !== 'admin') {
            return res.status(400).json({ error: 'role must be "user" or "admin"' });
        }

        const updated = await adminService.updateUserRole(userId, role);
        if (!updated) {
            return res.status(404).json({ error: 'User not found or update failed' });
        }

        res.json({ success: true, userId, role });
    } catch (error) {
        console.error('[Admin] Error updating user role:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/users/:userId/subscription
 * Update a user's subscription status (isPaid).
 * Body: { isPaid: boolean }
 */
router.put('/users/:userId/subscription', async (req, res) => {
    try {
        const { userId } = req.params;
        const { isPaid } = req.body as { isPaid?: boolean };

        if (typeof isPaid !== 'boolean') {
            return res.status(400).json({ error: 'isPaid must be a boolean' });
        }

        const updated = await adminService.updateUserSubscription(userId, isPaid);
        if (!updated) {
            return res.status(404).json({ error: 'User not found or update failed' });
        }

        res.json({ success: true, userId, isPaid });
    } catch (error) {
        console.error('[Admin] Error updating user subscription:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/users/:userId/credits
 * Gift interview credits to a user. Adds to any existing credits.
 * Body: { credits: number }
 */
router.post('/users/:userId/credits', async (req, res) => {
    try {
        const { userId } = req.params;
        const { credits } = req.body as { credits?: number };

        if (typeof credits !== 'number' || credits <= 0 || !Number.isInteger(credits)) {
            return res.status(400).json({ error: 'credits must be a positive integer' });
        }

        const result = await adminService.giftCredits(userId, credits);
        if (!result) {
            return res.status(404).json({ error: 'User not found or update failed' });
        }

        res.json({ success: true, userId, ...result });
    } catch (error) {
        console.error('[Admin] Error gifting credits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Interview Types ───────────────────────────────────────────────────────────

/**
 * GET /api/admin/interview-types
 * List all custom interview types created by admins.
 */
router.get('/interview-types', async (_req, res) => {
    try {
        const types = await adminService.getInterviewTypes();
        res.json({ interviewTypes: types });
    } catch (error) {
        console.error('[Admin] Error listing interview types:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/interview-types
 * Create a new custom interview type.
 * Body: { name, description, category, subtopics }
 */
router.post('/interview-types', async (req, res) => {
    try {
        const adminUserId = req.user?.id;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const { name, description, category, subtopics } = req.body as {
            name?: string;
            description?: string;
            category?: string;
            subtopics?: string[];
        };

        if (!name || !description) {
            return res.status(400).json({ error: 'name and description are required' });
        }

        const validCategories = ['core', 'dev', 'custom'];
        const resolvedCategory = validCategories.includes(category ?? '')
            ? (category as 'core' | 'dev' | 'custom')
            : 'custom';

        const interviewType = await adminService.createInterviewType(adminUserId, {
            name,
            description,
            category: resolvedCategory,
            subtopics: Array.isArray(subtopics) ? subtopics : [],
        });

        res.status(201).json({ interviewType });
    } catch (error) {
        console.error('[Admin] Error creating interview type:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/interview-types/:id
 * Get a single custom interview type by ID.
 */
router.get('/interview-types/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const type = await adminService.getInterviewTypeById(id);
        if (!type) return res.status(404).json({ error: 'Interview type not found' });
        res.json({ interviewType: type });
    } catch (error) {
        console.error('[Admin] Error fetching interview type:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/interview-types/:id
 * Update an existing custom interview type.
 * Body: { name?, description?, category?, subtopics? }
 */
router.put('/interview-types/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, category, subtopics } = req.body as {
            name?: string;
            description?: string;
            category?: string;
            subtopics?: string[];
        };

        const updated = await adminService.updateInterviewType(id, {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(category !== undefined && { category: category as 'core' | 'dev' | 'custom' }),
            ...(subtopics !== undefined && { subtopics }),
        });

        if (!updated) return res.status(404).json({ error: 'Interview type not found' });
        res.json({ interviewType: updated });
    } catch (error) {
        console.error('[Admin] Error updating interview type:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/interview-types/:id
 * Delete a custom interview type.
 */
router.delete('/interview-types/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await adminService.deleteInterviewType(id);
        if (!deleted) return res.status(404).json({ error: 'Interview type not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting interview type:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Agent Configs ──────────────────────────────────────────────────────────────

/**
 * GET /api/admin/agents
 * List all agent configurations.
 */
router.get('/agents', async (_req, res) => {
    try {
        const agents = await adminService.getAgentConfigs();
        res.json({ agents });
    } catch (error) {
        console.error('[Admin] Error listing agent configs:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/agents
 * Create a new agent configuration.
 * Body: { name, description, llmModel, sttModel, ttsVoice, temperature?, systemPromptTemplate?, greeting? }
 */
router.post('/agents', async (req, res) => {
    try {
        const adminUserId = req.user?.id;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const { name, description, llmModel, sttModel, ttsVoice, temperature, systemPromptTemplate, greeting } =
            req.body as {
                name?: string;
                description?: string;
                llmModel?: string;
                sttModel?: string;
                ttsVoice?: string;
                temperature?: number;
                systemPromptTemplate?: string;
                greeting?: string;
            };

        if (!name || !description || !llmModel || !sttModel || !ttsVoice) {
            return res.status(400).json({
                error: 'name, description, llmModel, sttModel, and ttsVoice are required',
            });
        }

        const agent = await adminService.createAgentConfig(adminUserId, {
            name,
            description,
            llmModel,
            sttModel,
            ttsVoice,
            temperature: typeof temperature === 'number' ? temperature : undefined,
            systemPromptTemplate: systemPromptTemplate || undefined,
            greeting: greeting || undefined,
        });

        res.status(201).json({ agent });
    } catch (error) {
        console.error('[Admin] Error creating agent config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/agents/:agentId
 * Get a single agent configuration by ID.
 */
router.get('/agents/:agentId', async (req, res) => {
    try {
        const { agentId } = req.params;
        const agent = await adminService.getAgentConfigById(agentId);
        if (!agent) return res.status(404).json({ error: 'Agent config not found' });
        res.json({ agent });
    } catch (error) {
        console.error('[Admin] Error fetching agent config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/agents/:agentId
 * Update an existing agent configuration.
 */
router.put('/agents/:agentId', async (req, res) => {
    try {
        const { agentId } = req.params;
        const { name, description, llmModel, sttModel, ttsVoice, temperature, systemPromptTemplate, greeting } =
            req.body as {
                name?: string;
                description?: string;
                llmModel?: string;
                sttModel?: string;
                ttsVoice?: string;
                temperature?: number;
                systemPromptTemplate?: string;
                greeting?: string;
            };

        const updated = await adminService.updateAgentConfig(agentId, {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(llmModel !== undefined && { llmModel }),
            ...(sttModel !== undefined && { sttModel }),
            ...(ttsVoice !== undefined && { ttsVoice }),
            ...(temperature !== undefined && { temperature }),
            ...(systemPromptTemplate !== undefined && { systemPromptTemplate }),
            ...(greeting !== undefined && { greeting }),
        });

        if (!updated) return res.status(404).json({ error: 'Agent config not found' });
        res.json({ agent: updated });
    } catch (error) {
        console.error('[Admin] Error updating agent config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/agents/:agentId
 * Delete an agent configuration.
 */
router.delete('/agents/:agentId', async (req, res) => {
    try {
        const { agentId } = req.params;
        const deleted = await adminService.deleteAgentConfig(agentId);
        if (!deleted) return res.status(404).json({ error: 'Agent config not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting agent config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/interview-types/:id/agent
 * Assign (or unassign) an agent config to an interview type.
 * Body: { agentConfigId: string | null }
 */
router.put('/interview-types/:id/agent', async (req, res) => {
    try {
        const { id } = req.params;
        const { agentConfigId } = req.body as { agentConfigId?: string | null };

        // null means "unassign"
        const updated = await adminService.assignAgentToInterviewType(id, agentConfigId ?? null);
        if (!updated) return res.status(404).json({ error: 'Interview type not found' });
        res.json({ interviewType: updated });
    } catch (error) {
        console.error('[Admin] Error assigning agent to interview type:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Knowledge Base ─────────────────────────────────────────────────────────────

/**
 * GET /api/admin/knowledge-base
 * List knowledge base entries. Optional query param: interviewTypeId
 */
router.get('/knowledge-base', async (req, res) => {
    try {
        const interviewTypeId = (req.query.interviewTypeId as string | undefined)?.trim() || undefined;
        const entries = await adminService.getKnowledgeBaseEntries(interviewTypeId);
        res.json({ entries });
    } catch (error) {
        console.error('[Admin] Error listing knowledge base:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/knowledge-base
 * Add a new knowledge base entry (YouTube transcript, book text, GitHub content, etc.)
 * The entry is indexed into the vector store for semantic retrieval.
 * Body: { interviewTypeId, title, contentType, content, sourceUrl? }
 */
router.post('/knowledge-base', async (req, res) => {
    try {
        const adminUserId = req.user?.id;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const { interviewTypeId, title, contentType, content, sourceUrl } = req.body as {
            interviewTypeId?: string;
            title?: string;
            contentType?: string;
            content?: string;
            sourceUrl?: string;
        };

        if (!interviewTypeId || !title || !contentType || !content) {
            return res.status(400).json({
                error: 'interviewTypeId, title, contentType, and content are required',
            });
        }

        const validTypes = ['youtube_transcript', 'text', 'github_repo', 'book'];
        if (!validTypes.includes(contentType)) {
            return res.status(400).json({
                error: `contentType must be one of: ${validTypes.join(', ')}`,
            });
        }

        const entry = await adminService.addKnowledgeBaseEntry(adminUserId, {
            interviewTypeId,
            title,
            contentType: contentType as 'youtube_transcript' | 'text' | 'github_repo' | 'book',
            content,
            sourceUrl,
        });

        res.status(201).json({ entry });
    } catch (error) {
        console.error('[Admin] Error adding knowledge base entry:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/knowledge-base/:id
 * Remove a knowledge base entry and its vector embedding.
 */
router.delete('/knowledge-base/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await adminService.deleteKnowledgeBaseEntry(id);
        if (!deleted) return res.status(404).json({ error: 'Knowledge base entry not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting knowledge base entry:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/knowledge-base/search
 * Search knowledge base entries for a given interview type and query.
 * Query params: interviewTypeId (required), q (required), topK (optional)
 */
// TODO: 
// router.get('/knowledge-base/search', async (req, res) => {
//     try {
//         const interviewTypeId = (req.query.interviewTypeId as string | undefined)?.trim();
//         const query = (req.query.q as string | undefined)?.trim();

//         if (!interviewTypeId || !query) {
//             return res.status(400).json({ error: 'interviewTypeId and q are required' });
//         }

//         const topK = Math.min(Math.max(Number(req.query.topK) || 5, 1), 20);

// ── Interview Visibility ──────────────────────────────────────────────────────

/**
 * GET /api/admin/interviews
 * List all interview sessions (across all users) with visibility status.
 * Query params: page, limit
 */
router.get('/interviews', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const result = await mongoDBService.getAllInterviewSessionsPaginated(page, limit);
        res.json({
            sessions: result.sessions,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages: Math.ceil(result.total / limit),
            },
        });
    } catch (error) {
        console.error('[Admin] Error listing interviews:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/interviews/:sessionId/visibility
 * Toggle whether an interview session is publicly visible.
 * Body: { isPublic: boolean }
 */
router.put('/interviews/:sessionId/visibility', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const { isPublic } = req.body as { isPublic?: boolean };

        if (typeof isPublic !== 'boolean') {
            return res.status(400).json({ error: 'isPublic (boolean) is required' });
        }

        const updated = await mongoDBService.setInterviewSessionVisibility(sessionId, isPublic);
        if (!updated) {
            return res.status(404).json({ error: 'Interview session not found' });
        }

        res.json({ success: true, sessionId, isPublic });
    } catch (error) {
        console.error('[Admin] Error updating interview visibility:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Activity Logs ─────────────────────────────────────────────────────────────

/**
 * GET /api/admin/activity-logs
 * Query the activity log for user behaviour and errors on the platform.
 * Query params: userId?, event?, page?, limit?, from?, to?
 */
router.get('/activity-logs', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 50, 1), 200);
        const userId = (req.query.userId as string | undefined)?.trim() || undefined;
        const event = (req.query.event as string | undefined)?.trim() || undefined;
        const from = req.query.from ? new Date(req.query.from as string) : undefined;
        const to = req.query.to ? new Date(req.query.to as string) : undefined;

        const result = await mongoDBService.getActivityLogs({ userId, event, page, limit, from, to });
        res.json({
            logs: result.logs,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages: Math.ceil(result.total / limit),
            },
        });
    } catch (error) {
        console.error('[Admin] Error fetching activity logs:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Database Overview ─────────────────────────────────────────────────────────

/**
 * GET /api/admin/db-overview
 * Returns a high-level summary of all connected databases:
 * MongoDB collection counts, Neo4j node label counts, and Qdrant availability.
 */
router.get('/db-overview', async (_req, res) => {
    try {
        const overview = await adminService.getDbOverview();
        res.json(overview);
    } catch (error) {
        console.error('[Admin] Error fetching DB overview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Room Management ───────────────────────────────────────────────────────────

/**
 * GET /api/admin/rooms
 * List all active LiveKit rooms and their participant counts.
 */
router.get('/rooms', async (_req, res) => {
    try {
        const rooms = await adminService.listRooms();
        res.json({ rooms });
    } catch (error) {
        console.error('[Admin] Error listing rooms:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/rooms/:roomName/invite-link
 * Generate a 1-hour access token so an admin (or a guest) can join a live room.
 * Body: { participantIdentity: string, participantName?: string }
 */
router.post('/rooms/:roomName/invite-link', async (req, res) => {
    try {
        const { roomName } = req.params;
        const { participantIdentity, participantName } = req.body as {
            participantIdentity?: string;
            participantName?: string;
        };

        if (!participantIdentity) {
            return res.status(400).json({ error: 'participantIdentity is required' });
        }

        const link = await adminService.createRoomInviteLink(
            roomName,
            participantIdentity,
            participantName ?? participantIdentity
        );
        res.json(link);
    } catch (error) {
        console.error('[Admin] Error creating room invite link:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
