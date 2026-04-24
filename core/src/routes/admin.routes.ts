import { Router } from 'express';
import { activityLogger } from '../middleware/activityLogger';
import { requireAdminAuth, requireAuth } from '../middleware/auth';
import { adminService } from '../services/admin.service';
import { dsaService } from '../services/dsa.service';
import { livekitService } from '../services/livekit.service';
import { mongoDBService } from '../services/mongodb.service';

/** Parameters injected automatically by the Python agent wrapper – the LLM should
 *  never be asked to supply them.  Strip them from each tool's `required` array
 *  before persisting so the model schema stays clean. */
const AGENT_INJECTED_PARAMS = new Set(['userId', 'sessionId', 'topic', 'interviewTypeId']);

function sanitizeToolsForLLM(
    tools: import('../services/mongodb.service').VoiceAgentTool[] | undefined
): import('../services/mongodb.service').VoiceAgentTool[] | undefined {
    if (!Array.isArray(tools)) return tools;
    return tools.map((t) => {
        const params = t.parameters;
        if (!params || typeof params !== 'object') return t;
        const required = (params as any).required;
        if (!Array.isArray(required)) return t;
        return {
            ...t,
            parameters: {
                ...params,
                required: required.filter((f: string) => !AGENT_INJECTED_PARAMS.has(f)),
            },
        };
    });
}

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
 * PUT /api/admin/users/:userId/credits
 * Set a user's interview credits.
 * Body: { credits: number }
 */
router.put('/users/:userId/credits', async (req, res) => {
    try {
        const { userId } = req.params;
        const { credits } = req.body as { credits?: number };

        if (!Number.isFinite(credits)) {
            return res.status(400).json({ error: 'credits must be a number' });
        }

        const updated = await adminService.updateUserCredits(userId, Number(credits));
        if (!updated) {
            return res.status(404).json({ error: 'User not found or update failed' });
        }

        res.json({ success: true, userId, credits: Math.max(0, Math.floor(Number(credits))) });
    } catch (error) {
        console.error('[Admin] Error updating user credits:', error);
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

        const { name, description, category, subtopics, agentConfigId, agentConfigName } = req.body as {
            name?: string;
            description?: string;
            category?: string;
            subtopics?: string[];
            agentConfigId?: string;
            agentConfigName?: string;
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
            agentConfigId,
            agentConfigName,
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
        const { name, description, category, subtopics, agentConfigId, agentConfigName } = req.body as {
            name?: string;
            description?: string;
            category?: string;
            subtopics?: string[];
            agentConfigId?: string;
            agentConfigName?: string;
        };

        const updated = await adminService.updateInterviewType(id, {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(category !== undefined && { category: category as 'core' | 'dev' | 'custom' }),
            ...(subtopics !== undefined && { subtopics }),
            ...(agentConfigId !== undefined && { agentConfigId: agentConfigId || undefined }),
            ...(agentConfigName !== undefined && { agentConfigName: agentConfigName || undefined }),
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
router.get('/knowledge-base/search', async (req, res) => {
    try {
        const interviewTypeId = (req.query.interviewTypeId as string | undefined)?.trim();
        const query = (req.query.q as string | undefined)?.trim();

        if (!interviewTypeId || !query) {
            return res.status(400).json({ error: 'interviewTypeId and q are required' });
        }

        const topK = Math.min(Math.max(Number(req.query.topK) || 5, 1), 20);
        const results = await adminService.searchKnowledgeBase(interviewTypeId, query, topK);
        res.json({ results });
    } catch (error) {
        console.error('[Admin] Error searching knowledge base:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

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
 * POST /api/admin/rooms
 * Create a new LiveKit room.
 * Body: { name: string, emptyTimeout?: number, metadata?: string }
 */
router.post('/rooms', async (req, res) => {
    try {
        const { name, emptyTimeout, metadata } = req.body as {
            name?: string;
            emptyTimeout?: number;
            metadata?: string;
        };

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Room name is required' });
        }

        const room = await adminService.createRoom(name.trim(), { emptyTimeout, metadata });
        res.status(201).json({ room });
    } catch (error) {
        console.error('[Admin] Error creating room:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/rooms/:roomName
 * Destroy a LiveKit room and remove all participants.
 */
router.delete('/rooms/:roomName', async (req, res) => {
    try {
        const roomName = (req.params.roomName || '').trim();
        if (!roomName) {
            return res.status(400).json({ error: 'roomName is required' });
        }

        const result = await adminService.destroyRoom(roomName);
        res.json(result);
    } catch (error: any) {
        const message = error?.message || '';
        // LiveKit returns not found style errors if room does not exist
        if (typeof message === 'string' && /not\s*found|room/i.test(message)) {
            return res.status(404).json({ error: 'Room not found' });
        }

        console.error('[Admin] Error destroying room:', error);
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

/**
 * POST /api/admin/rooms/:roomName/join
 * Generate a short-lived access token for the requesting admin to join a live room directly.
 * No interview credit is consumed — admin join is always free.
 */
router.post('/rooms/:roomName/join', async (req, res) => {
    try {
        const adminUserId = req.auth?.userId;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const { roomName } = req.params;
        if (!roomName) return res.status(400).json({ error: 'roomName is required' });

        const link = await adminService.createRoomInviteLink(
            roomName,
            `admin-${adminUserId}`,
            'Admin'
        );
        res.json(link);
    } catch (error) {
        console.error('[Admin] Error generating admin join token:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/rooms/dispatch
 * Dispatch a LiveKit agent worker into an existing room.
 * Body: { roomName: string, agentName: string, metadata?: string }
 */
router.post('/rooms/dispatch', async (req, res) => {
    try {
        const { roomName, agentName, metadata } = req.body as {
            roomName?: string;
            agentName?: string;
            metadata?: string;
        };

        if (!roomName || !roomName.trim()) {
            return res.status(400).json({ error: 'roomName is required' });
        }

        if (!agentName || !agentName.trim()) {
            return res.status(400).json({ error: 'agentName is required' });
        }

        const result = await livekitService.dispatchAgent({
            roomName: roomName.trim(),
            agentName: agentName.trim(),
            ...(metadata !== undefined ? { metadata } : {}),
        });

        res.json(result);
    } catch (error) {
        console.error('[Admin] Error dispatching agent to room:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/rooms/:roomName/participants
 * List all participants in a LiveKit room.
 */
router.get('/rooms/:roomName/participants', async (req, res) => {
    try {
        const roomName = (req.params.roomName || '').trim();
        if (!roomName) {
            return res.status(400).json({ error: 'roomName is required' });
        }

        const participants = await adminService.listParticipants(roomName);
        res.json({ participants });
    } catch (error) {
        console.error('[Admin] Error listing participants:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/rooms/:roomName/remove-participant
 * Remove (kick) a participant from a LiveKit room.
 * Body: { participantIdentity: string }
 */
router.post('/rooms/:roomName/remove-participant', async (req, res) => {
    try {
        const roomName = (req.params.roomName || '').trim();
        const { participantIdentity } = req.body as { participantIdentity?: string };

        if (!roomName) {
            return res.status(400).json({ error: 'roomName is required' });
        }
        if (!participantIdentity) {
            return res.status(400).json({ error: 'participantIdentity is required' });
        }

        const result = await adminService.removeParticipant(roomName, participantIdentity);
        res.json(result);
    } catch (error) {
        console.error('[Admin] Error removing participant:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/rooms/:roomName/mute-participant
 * Mute or unmute a participant's audio track in a LiveKit room.
 * Body: { participantIdentity: string, trackSid: string, muted: boolean }
 */
router.post('/rooms/:roomName/mute-participant', async (req, res) => {
    try {
        const roomName = (req.params.roomName || '').trim();
        const { participantIdentity, trackSid, muted } = req.body as {
            participantIdentity?: string;
            trackSid?: string;
            muted?: boolean;
        };

        if (!roomName) {
            return res.status(400).json({ error: 'roomName is required' });
        }
        if (!participantIdentity) {
            return res.status(400).json({ error: 'participantIdentity is required' });
        }
        if (!trackSid) {
            return res.status(400).json({ error: 'trackSid is required' });
        }
        if (muted === undefined) {
            return res.status(400).json({ error: 'muted is required' });
        }

        const result = await adminService.muteParticipantTrack(roomName, participantIdentity, trackSid, muted);
        res.json(result);
    } catch (error) {
        console.error('[Admin] Error muting participant track:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Voice Agent Configs ───────────────────────────────────────────────────────

/**
 * GET /api/admin/agents
 * List all voice agent configurations.
 */
router.get('/agents', async (_req, res) => {
    try {
        const agents = await mongoDBService.getVoiceAgentConfigs();
        res.json({ agents });
    } catch (error) {
        console.error('[Admin] Error listing voice agents:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/agents
 * Create a new voice agent configuration.
 * Body: { name, description?, agentType, llmModel?, sttModel?, ttsVoice?, customInstructions?, isActive? }
 */
router.post('/agents', async (req, res) => {
    try {
        const adminUserId = req.user?.id;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const {
            name,
            description,
            agentType,
            llmModel,
            sttModel,
            ttsVoice,
            customInstructions,
            isActive,
            tools,
            onEnterWebhook,
        } = req.body as {
            name?: string;
            description?: string;
            agentType?: string;
            llmModel?: string;
            sttModel?: string;
            ttsVoice?: string;
            customInstructions?: string;
            isActive?: boolean;
            tools?: import('../services/mongodb.service').VoiceAgentTool[];
            onEnterWebhook?: string;
        };

        if (!name || !agentType) {
            return res.status(400).json({ error: 'name and agentType are required' });
        }

        if (agentType !== 'interview' && agentType !== 'profile') {
            return res.status(400).json({ error: 'agentType must be "interview" or "profile"' });
        }

        // Ensure name is unique
        const existing = await mongoDBService.getVoiceAgentConfigByName(name);
        if (existing) {
            return res.status(409).json({ error: 'An agent with this name already exists' });
        }

        const now = new Date();
        const savedId = await mongoDBService.saveVoiceAgentConfig({
            id: `agent_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            name,
            description,
            agentType: agentType as 'interview' | 'profile',
            llmModel: llmModel ?? 'gpt-4o-mini',
            sttModel: sttModel ?? 'nova-3',
            ttsVoice: ttsVoice ?? 'alloy',
            customInstructions,
            tools: sanitizeToolsForLLM(tools),
            onEnterWebhook,
            isActive: isActive !== false,
            createdBy: adminUserId,
            createdAt: now,
            updatedAt: now,
        });

        if (savedId === null) {
            return res.status(503).json({ error: 'Database not available – agent could not be saved' });
        }

        res.status(201).json({ agent: await mongoDBService.getVoiceAgentConfigByName(name) });
    } catch (error) {
        console.error('[Admin] Error creating voice agent:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/agents/:id
 * Get a single voice agent configuration by ID.
 */
router.get('/agents/:id', async (req, res) => {
    try {
        const agent = await mongoDBService.getVoiceAgentConfigById(req.params.id);
        if (!agent) return res.status(404).json({ error: 'Agent not found' });
        res.json({ agent });
    } catch (error) {
        console.error('[Admin] Error fetching voice agent:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/agents/:id
 * Update an existing voice agent configuration.
 */
router.put('/agents/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const {
            name,
            description,
            agentType,
            llmModel,
            sttModel,
            ttsVoice,
            customInstructions,
            isActive,
            tools,
            onEnterWebhook,
        } = req.body as {
            name?: string;
            description?: string;
            agentType?: string;
            llmModel?: string;
            sttModel?: string;
            ttsVoice?: string;
            customInstructions?: string;
            isActive?: boolean;
            tools?: import('../services/mongodb.service').VoiceAgentTool[];
            onEnterWebhook?: string;
        };

        if (agentType !== undefined && agentType !== 'interview' && agentType !== 'profile') {
            return res.status(400).json({ error: 'agentType must be "interview" or "profile"' });
        }

        const updated = await mongoDBService.updateVoiceAgentConfig(id, {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(agentType !== undefined && { agentType: agentType as 'interview' | 'profile' }),
            ...(llmModel !== undefined && { llmModel }),
            ...(sttModel !== undefined && { sttModel }),
            ...(ttsVoice !== undefined && { ttsVoice }),
            ...(customInstructions !== undefined && { customInstructions }),
            ...(tools !== undefined && { tools: sanitizeToolsForLLM(tools) }),
            ...(onEnterWebhook !== undefined && { onEnterWebhook }),
            ...(isActive !== undefined && { isActive }),
        });

        if (!updated) return res.status(404).json({ error: 'Agent not found' });
        res.json({ agent: updated });
    } catch (error) {
        console.error('[Admin] Error updating voice agent:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/agents/:id
 * Delete a voice agent configuration.
 */
router.delete('/agents/:id', async (req, res) => {
    try {
        const deleted = await mongoDBService.deleteVoiceAgentConfig(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Agent not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting voice agent:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Agent Tools Library ───────────────────────────────────────────────────────

/**
 * GET /api/admin/tools
 * List all agent tools in the shared tools library.
 */
router.get('/tools', async (_req, res) => {
    try {
        const tools = await mongoDBService.getAgentTools();
        res.json({ tools });
    } catch (error) {
        console.error('[Admin] Error listing agent tools:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/tools
 * Create a new reusable agent tool.
 * Body: { name, description, webhookUrl, parameters? }
 */
router.post('/tools', async (req, res) => {
    try {
        const adminUserId = req.user?.id;
        if (!adminUserId) return res.status(401).json({ error: 'Unauthorized' });

        const { name, description, webhookUrl, parameters } = req.body as {
            name?: string;
            description?: string;
            webhookUrl?: string;
            parameters?: unknown;
        };

        if (!name || !description || !webhookUrl) {
            return res.status(400).json({ error: 'name, description, and webhookUrl are required' });
        }

        const now = new Date();
        const tool: import('../services/mongodb.service').AgentTool = {
            id: `tool_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            name,
            description,
            webhookUrl,
            parameters: parameters ?? { type: 'object', properties: {} },
            isBuiltIn: false,
            createdBy: adminUserId,
            createdAt: now,
            updatedAt: now,
        };

        const savedId = await mongoDBService.saveAgentTool(tool);
        if (savedId === null) {
            return res.status(503).json({ error: 'Database not available – tool could not be saved' });
        }

        res.status(201).json({ tool });
    } catch (error) {
        console.error('[Admin] Error creating agent tool:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/tools/:id
 * Get a single agent tool by ID.
 */
router.get('/tools/:id', async (req, res) => {
    try {
        const tool = await mongoDBService.getAgentToolById(req.params.id);
        if (!tool) return res.status(404).json({ error: 'Tool not found' });
        res.json({ tool });
    } catch (error) {
        console.error('[Admin] Error fetching agent tool:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/tools/:id
 * Update an existing agent tool.
 */
router.put('/tools/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, webhookUrl, parameters } = req.body as {
            name?: string;
            description?: string;
            webhookUrl?: string;
            parameters?: unknown;
        };

        const updated = await mongoDBService.updateAgentTool(id, {
            ...(name !== undefined && { name }),
            ...(description !== undefined && { description }),
            ...(webhookUrl !== undefined && { webhookUrl }),
            ...(parameters !== undefined && { parameters }),
        });

        if (!updated) return res.status(404).json({ error: 'Tool not found' });
        res.json({ tool: updated });
    } catch (error) {
        console.error('[Admin] Error updating agent tool:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/tools/:id
 * Delete an agent tool from the library.
 */
router.delete('/tools/:id', async (req, res) => {
    try {
        const deleted = await mongoDBService.deleteAgentTool(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Tool not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting agent tool:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── DB Explorer ───────────────────────────────────────────────────────────────

const ALLOWED_COLLECTIONS = [
    'interview_sessions',
    'interview_types',
    'knowledge_base',
    'resumes',
    'interview_questions',
    'activity_logs',
    'voice_agent_configs',
    'agent_tools',
];

/**
 * GET /api/admin/db/collections
 * List allowed MongoDB collections with counts.
 */
router.get('/db/collections', async (_req, res) => {
    try {
        const { getMongoDB } = await import('../config/mongodb');
        const db = getMongoDB();
        if (!db) return res.status(503).json({ error: 'MongoDB not connected' });

        const counts = await Promise.all(
            ALLOWED_COLLECTIONS.map(async (name) => ({
                name,
                count: await db.collection(name).countDocuments({}),
            }))
        );
        res.json({ collections: counts });
    } catch (error) {
        console.error('[Admin] DB collections error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/db/collections/:name?page=1&limit=20&search=
 * Browse documents in a whitelisted MongoDB collection.
 */
router.get('/db/collections/:name', async (req, res) => {
    try {
        const { name } = req.params;
        if (!ALLOWED_COLLECTIONS.includes(name)) {
            return res.status(403).json({ error: 'Collection not allowed' });
        }

        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const search = (req.query.search as string | undefined)?.trim();
        const skip = (page - 1) * limit;

        const { getMongoDB } = await import('../config/mongodb');
        const db = getMongoDB();
        if (!db) return res.status(503).json({ error: 'MongoDB not connected' });

        // Simple text search across all string fields using $where if search provided
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const filter: Record<string, any> = {};
        if (search) {
            filter.$or = [
                { userId: { $regex: search, $options: 'i' } },
                { name: { $regex: search, $options: 'i' } },
                { sessionId: { $regex: search, $options: 'i' } },
                { id: { $regex: search, $options: 'i' } },
                { topicName: { $regex: search, $options: 'i' } },
                { title: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } },
            ];
        }

        const [documents, total] = await Promise.all([
            db.collection(name).find(filter, { projection: { _id: 0 } }).sort({ _id: -1 }).skip(skip).limit(limit).toArray(),
            db.collection(name).countDocuments(filter),
        ]);

        res.json({ documents, total, page, limit, pages: Math.ceil(total / limit) });
    } catch (error) {
        console.error('[Admin] DB collection browse error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/db/vectors?limit=20&offset=0
 * Browse Qdrant vector points (payloads only, no raw vectors).
 */
router.get('/db/vectors', async (req, res) => {
    try {
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const offset = Math.max(parseInt(req.query.offset as string) || 0, 0);

        const { getQdrantClient, QDRANT_COLLECTION } = await import('../config/qdrant');
        const { vectorService } = await import('../services/vector.service');
        const qdrant = getQdrantClient();

        if (!qdrant) {
            // In-memory fallback — expose what we have
            const count = await vectorService.count();
            return res.json({ points: [], total: count, note: 'Qdrant not connected – using in-memory store' });
        }

        const result = await qdrant.scroll(QDRANT_COLLECTION, {
            limit,
            offset,
            with_payload: true,
            with_vector: false,
        });

        const info = await qdrant.getCollection(QDRANT_COLLECTION);
        const total = (info.points_count as number | undefined) ?? 0;

        const points = (result.points ?? []).map((p) => ({
            id: p.id,
            payload: p.payload ?? {},
        }));

        res.json({ points, total, limit, offset, next_page_offset: result.next_page_offset ?? null });
    } catch (error) {
        console.error('[Admin] DB vectors error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/db/neo4j?label=User&limit=20&skip=0
 * Browse Neo4j nodes by label.
 */
router.get('/db/neo4j', async (req, res) => {
    try {
        const label = (req.query.label as string | undefined)?.trim();
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const skip = Math.max(parseInt(req.query.skip as string) || 0, 0);

        const { getSession } = await import('../config/database');
        const session = getSession();

        try {
            // List all labels if none specified
            if (!label) {
                const result = await session.run('CALL db.labels() YIELD label RETURN label ORDER BY label');
                const labels = result.records.map((r) => r.get('label') as string);
                return res.json({ labels });
            }

            // Sanitise label — only allow alphanumeric + underscore
            if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(label)) {
                return res.status(400).json({ error: 'Invalid label name' });
            }

            const [nodesResult, countResult] = await Promise.all([
                session.run(`MATCH (n:\`${label}\`) RETURN properties(n) AS props SKIP $skip LIMIT $limit`, { skip, limit }),
                session.run(`MATCH (n:\`${label}\`) RETURN count(n) AS total`),
            ]);

            const nodes = nodesResult.records.map((r) => r.get('props'));
            const total = (countResult.records[0]?.get('total') as { toNumber?: () => number } | undefined)?.toNumber?.() ?? 0;

            res.json({ nodes, total, label, limit, skip });
        } finally {
            await session.close();
        }
    } catch (error) {
        console.error('[Admin] DB neo4j error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── DSA Practice Admin Routes ─────────────────────────────────────────────────

/**
 * GET /api/admin/dsa/config
 * Return the current DSA practice configuration (trial days, hint limits, AI prompts).
 */
router.get('/dsa/config', async (_req, res) => {
    try {
        const config = await dsaService.getAdminConfig();
        res.json({ config });
    } catch (error) {
        console.error('[Admin DSA] Error fetching config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/dsa/config
 * Update the DSA practice configuration.
 * Body: { trialDays?, maxHintsPerDay?, aiModel?, systemPromptFeedback?, systemPromptHint? }
 */
router.put('/dsa/config', async (req, res) => {
    try {
        const adminId = req.user?.id;
        if (!adminId) return res.status(401).json({ error: 'Unauthorized' });

        const { trialDays, maxHintsPerDay, aiModel, systemPromptFeedback, systemPromptHint } =
            req.body as {
                trialDays?: number;
                maxHintsPerDay?: number;
                aiModel?: string;
                systemPromptFeedback?: string;
                systemPromptHint?: string;
            };

        if (trialDays !== undefined && (typeof trialDays !== 'number' || trialDays < 1)) {
            return res.status(400).json({ error: 'trialDays must be a positive integer' });
        }
        if (maxHintsPerDay !== undefined && (typeof maxHintsPerDay !== 'number' || maxHintsPerDay < 0)) {
            return res.status(400).json({ error: 'maxHintsPerDay must be a non-negative integer' });
        }

        const config = await dsaService.updateAdminConfig(adminId, {
            ...(trialDays !== undefined && { trialDays }),
            ...(maxHintsPerDay !== undefined && { maxHintsPerDay }),
            ...(aiModel && { aiModel }),
            ...(systemPromptFeedback && { systemPromptFeedback }),
            ...(systemPromptHint && { systemPromptHint }),
        });
        res.json({ config });
    } catch (error) {
        console.error('[Admin DSA] Error updating config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dsa/problems
 * List all DSA problems (includes solution fields).
 * Optional query params: difficulty, category
 */
router.get('/dsa/problems', async (req, res) => {
    try {
        const { difficulty, category } = req.query as {
            difficulty?: string;
            category?: string;
        };
        const problems = await dsaService.listProblems({ difficulty, category });
        res.json({ problems });
    } catch (error) {
        console.error('[Admin DSA] Error listing problems:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/dsa/problems
 * Create a new DSA problem.
 * Body: { title, description, difficulty, category, tags, solution, solutionExplanation, testCases?, starterCode? }
 */
router.post('/dsa/problems', activityLogger, async (req, res) => {
    try {
        const adminId = req.user?.id;
        if (!adminId) return res.status(401).json({ error: 'Unauthorized' });

        const {
            title, description, difficulty, category, tags,
            solution, solutionExplanation, testCases, starterCode,
        } = req.body as {
            title?: string; description?: string; difficulty?: string;
            category?: string; tags?: string[]; solution?: string;
            solutionExplanation?: string;
            testCases?: import('../services/mongodb.service').DsaTestCase[];
            starterCode?: Record<string, string>;
        };

        if (!title || !description || !difficulty || !category || !solution) {
            return res.status(400).json({
                error: 'title, description, difficulty, category and solution are required',
            });
        }
        if (!['easy', 'medium', 'hard'].includes(difficulty)) {
            return res.status(400).json({ error: 'difficulty must be easy, medium or hard' });
        }

        const problem = await dsaService.createProblem(adminId, {
            title, description,
            difficulty: difficulty as 'easy' | 'medium' | 'hard',
            category,
            tags: Array.isArray(tags) ? tags : [],
            solution,
            solutionExplanation: solutionExplanation ?? '',
            testCases: Array.isArray(testCases) ? testCases : [],
            starterCode: starterCode ?? {},
        });
        res.status(201).json({ problem });
    } catch (error) {
        console.error('[Admin DSA] Error creating problem:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/dsa/problems/:id
 * Update an existing DSA problem.
 */
router.put('/dsa/problems/:id', activityLogger, async (req, res) => {
    try {
        const { title, description, difficulty, category, tags, solution, solutionExplanation, testCases, starterCode } =
            req.body as {
                title?: string; description?: string; difficulty?: string;
                category?: string; tags?: string[]; solution?: string;
                solutionExplanation?: string;
                testCases?: import('../services/mongodb.service').DsaTestCase[];
                starterCode?: Record<string, string>;
            };

        if (difficulty && !['easy', 'medium', 'hard'].includes(difficulty)) {
            return res.status(400).json({ error: 'difficulty must be easy, medium or hard' });
        }

        const updated = await dsaService.updateProblem(req.params.id, {
            ...(title && { title }),
            ...(description && { description }),
            ...(difficulty && { difficulty: difficulty as 'easy' | 'medium' | 'hard' }),
            ...(category && { category }),
            ...(Array.isArray(tags) && { tags }),
            ...(solution !== undefined && { solution }),
            ...(solutionExplanation !== undefined && { solutionExplanation }),
            ...(Array.isArray(testCases) && { testCases }),
            ...(starterCode !== undefined && { starterCode }),
        });

        if (!updated) return res.status(404).json({ error: 'Problem not found' });
        res.json({ problem: updated });
    } catch (error) {
        console.error('[Admin DSA] Error updating problem:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/dsa/generate-test-cases
 * Use OpenAI to auto-generate test cases for a DSA problem.
 * Body: { description: string; solution: string }
 */
router.post('/dsa/generate-test-cases', async (req, res) => {
    try {
        const { description, solution } = req.body as { description?: string; solution?: string };
        if (!description || !solution) {
            return res.status(400).json({ error: 'description and solution are required' });
        }
        const config = await dsaService.getAdminConfig();
        const { default: OpenAI } = await import('openai');
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const completion = await openai.chat.completions.create({
            model: config.aiModel ?? 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: [
                {
                    role: 'system',
                    content: 'You are an expert software engineer. Generate test cases for a DSA coding problem. Return JSON: { "testCases": [ { "input": "...", "expectedOutput": "...", "isHidden": false } ] }. Generate 3 visible and 3 hidden test cases. Input and expectedOutput are plain strings that will be passed via stdin/stdout.',
                },
                {
                    role: 'user',
                    content: `Problem Description:\n${description}\n\nReference Solution (use this to determine correct outputs):\n${solution}`,
                },
            ],
        });
        const text = completion.choices[0]?.message?.content ?? '{}';
        const parsed = JSON.parse(text) as { testCases?: { input: string; expectedOutput: string; isHidden?: boolean }[] };
        const testCases = (parsed.testCases ?? []).map((tc, i) => ({
            id: `ai_tc_${Date.now()}_${i}`,
            input: tc.input ?? '',
            expectedOutput: tc.expectedOutput ?? '',
            isHidden: tc.isHidden ?? false,
        }));
        res.json({ testCases });
    } catch (error) {
        console.error('[Admin DSA] Error generating test cases:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});


/**
 * DELETE /api/admin/dsa/problems/:id
 * Delete a DSA problem.
 */
router.delete('/dsa/problems/:id', activityLogger, async (req, res) => {
    try {
        const deleted = await dsaService.deleteProblem(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Problem not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin DSA] Error deleting problem:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/dsa/attempts/:id/unlock
 * Manually unlock the coding phase for an attempt (bypass the trial timer).
 */
router.post('/dsa/attempts/:id/unlock', activityLogger, async (req, res) => {
    try {
        const adminId = req.user?.id;
        if (!adminId) return res.status(401).json({ error: 'Unauthorized' });

        const { mongoDBService } = await import('../services/mongodb.service');
        const db = (mongoDBService as any).db;
        if (!db) {
            return res.status(500).json({ error: 'Database not initialized' });
        }

        const attemptId = req.params.id;
        const result = await db.collection('dsa_attempts').updateOne(
            { id: attemptId },
            { $set: { trialEndsAt: new Date(Date.now() - 1000) } }
        );

        if (result.matchedCount === 0) {
            return res.status(404).json({ error: 'Attempt not found' });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('[Admin DSA] Error unlocking attempt:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dsa/attempts
 * List all user attempts, paginated.
 * Query params: page?, limit?, userId?, problemId?, status?
 */
router.get('/dsa/attempts', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const { userId, problemId, status } = req.query as {
            userId?: string;
            problemId?: string;
            status?: string;
        };

        const result = await dsaService.listAllAttempts(page, limit, {
            userId,
            problemId,
            status,
        });
        res.json({
            ...result,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages: Math.ceil(result.total / limit),
            },
        });
    } catch (error) {
        console.error('[Admin DSA] Error listing attempts:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dsa/conversations/:attemptId
 * Retrieve the full conversation for a given attempt.
 */
router.get('/dsa/conversations/:attemptId', async (req, res) => {
    try {
        const conversation = await dsaService.getConversationForAdmin(req.params.attemptId);
        if (!conversation) return res.status(404).json({ error: 'Conversation not found' });
        res.json({ conversation });
    } catch (error) {
        console.error('[Admin DSA] Error fetching conversation:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ── Digital Logic Admin Routes ─────────────────────────────────────────────────

import { dlService } from '../services/dl.service';

/**
 * GET /api/admin/dl/config
 * Return the current DL interview configuration.
 */
router.get('/dl/config', async (_req, res) => {
    try {
        const config = await dlService.getAdminConfig();
        res.json({ config });
    } catch (error) {
        console.error('[Admin DL] Error fetching config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/dl/config
 * Update the DL interview configuration.
 */
router.put('/dl/config', async (req, res) => {
    try {
        const adminId = req.user?.id;
        if (!adminId) return res.status(401).json({ error: 'Unauthorized' });

        const {
            aiModel,
            systemPromptQuestion,
            systemPromptEvaluate,
            systemPromptFinal,
            maxQuestionsPerSession,
        } = req.body as {
            aiModel?: string;
            systemPromptQuestion?: string;
            systemPromptEvaluate?: string;
            systemPromptFinal?: string;
            maxQuestionsPerSession?: number;
        };

        if (
            maxQuestionsPerSession !== undefined &&
            (typeof maxQuestionsPerSession !== 'number' || maxQuestionsPerSession < 1)
        ) {
            return res.status(400).json({ error: 'maxQuestionsPerSession must be a positive integer' });
        }

        const config = await dlService.updateAdminConfig(adminId, {
            ...(aiModel && { aiModel }),
            ...(systemPromptQuestion && { systemPromptQuestion }),
            ...(systemPromptEvaluate && { systemPromptEvaluate }),
            ...(systemPromptFinal && { systemPromptFinal }),
            ...(maxQuestionsPerSession !== undefined && { maxQuestionsPerSession }),
        });
        res.json({ config });
    } catch (error) {
        console.error('[Admin DL] Error updating config:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dl/circuits
 * List all digital logic circuits (full data including conceptualNotes).
 */
router.get('/dl/circuits', async (req, res) => {
    try {
        const { difficulty, category } = req.query as {
            difficulty?: string;
            category?: string;
        };
        const circuits = await mongoDBService.listDlCircuits({ difficulty, category });
        res.json({ circuits });
    } catch (error) {
        console.error('[Admin DL] Error listing circuits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/dl/circuits
 * Create a new digital logic circuit.
 * Body: { title, description, difficulty, category, tags, inputs, outputs, gates, conceptualNotes }
 */
router.post('/dl/circuits', activityLogger, async (req, res) => {
    try {
        const adminId = req.user?.id;
        if (!adminId) return res.status(401).json({ error: 'Unauthorized' });

        const {
            title,
            description,
            difficulty,
            category,
            tags,
            inputs,
            outputs,
            gates,
            conceptualNotes,
        } = req.body as {
            title?: string;
            description?: string;
            difficulty?: string;
            category?: string;
            tags?: string[];
            inputs?: string[];
            outputs?: string[];
            gates?: import('../services/mongodb.service').DlGate[];
            conceptualNotes?: string;
        };

        if (!title || !description || !difficulty || !category || !inputs || !outputs || !gates || !conceptualNotes) {
            return res.status(400).json({
                error: 'title, description, difficulty, category, inputs, outputs, gates, and conceptualNotes are required',
            });
        }
        if (!['easy', 'medium', 'hard'].includes(difficulty)) {
            return res.status(400).json({ error: 'difficulty must be easy, medium, or hard' });
        }

        const circuit = await dlService.createCircuit(adminId, {
            title,
            description,
            difficulty: difficulty as 'easy' | 'medium' | 'hard',
            category,
            tags: Array.isArray(tags) ? tags : [],
            inputs,
            outputs,
            gates,
            conceptualNotes,
        });

        res.status(201).json({ circuit });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[Admin DL] Error creating circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dl/circuits/:id
 * Get a single digital logic circuit by ID.
 */
router.get('/dl/circuits/:id', async (req, res) => {
    try {
        const circuit = await dlService.getCircuit(req.params.id);
        if (!circuit) return res.status(404).json({ error: 'Circuit not found' });
        res.json({ circuit });
    } catch (error) {
        console.error('[Admin DL] Error fetching circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * PUT /api/admin/dl/circuits/:id
 * Update an existing digital logic circuit.
 */
router.put('/dl/circuits/:id', activityLogger, async (req, res) => {
    try {
        const {
            title,
            description,
            difficulty,
            category,
            tags,
            inputs,
            outputs,
            gates,
            conceptualNotes,
        } = req.body as {
            title?: string;
            description?: string;
            difficulty?: string;
            category?: string;
            tags?: string[];
            inputs?: string[];
            outputs?: string[];
            gates?: import('../services/mongodb.service').DlGate[];
            conceptualNotes?: string;
        };

        if (difficulty !== undefined && !['easy', 'medium', 'hard'].includes(difficulty)) {
            return res.status(400).json({ error: 'difficulty must be easy, medium, or hard' });
        }

        const updated = await dlService.updateCircuit(req.params.id, {
            ...(title !== undefined && { title }),
            ...(description !== undefined && { description }),
            ...(difficulty !== undefined && { difficulty: difficulty as 'easy' | 'medium' | 'hard' }),
            ...(category !== undefined && { category }),
            ...(tags !== undefined && { tags }),
            ...(inputs !== undefined && { inputs }),
            ...(outputs !== undefined && { outputs }),
            ...(gates !== undefined && { gates }),
            ...(conceptualNotes !== undefined && { conceptualNotes }),
        });

        if (!updated) return res.status(404).json({ error: 'Circuit not found' });
        res.json({ circuit: updated });
    } catch (err: unknown) {
        const error = err as Error & { statusCode?: number };
        const statusCode = error.statusCode ?? 500;
        if (statusCode !== 500) {
            return res.status(statusCode).json({ error: error.message });
        }
        console.error('[Admin DL] Error updating circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/dl/circuits/:id
 * Delete a digital logic circuit and its Qdrant vector entry.
 */
router.delete('/dl/circuits/:id', activityLogger, async (req, res) => {
    try {
        const deleted = await dlService.deleteCircuit(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Circuit not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin DL] Error deleting circuit:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/admin/dl/seed
 * Seed the default DL circuits into MongoDB (skips existing titles).
 * Returns { created: number, skipped: number }
 */
router.post('/dl/seed', activityLogger, async (req, res) => {
    try {
        const adminId = req.auth?.userId ?? 'admin_seed';
        const existing = await mongoDBService.listDlCircuits();
        const existingTitles = new Set(existing.map((c) => c.title));

        const DEFAULT_CIRCUITS = [
            { title: '2-Input AND Gate', description: 'A single 2-input AND gate. Output is 1 only when both inputs are 1.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['AND', 'combinational'], inputs: ['A', 'B'], outputs: ['G1'], gates: [{ id: 'G1', type: 'AND' as const, inputs: ['A', 'B'], label: 'AND' }], conceptualNotes: 'The AND gate implements logical conjunction. Output HIGH only when ALL inputs are HIGH. Boolean: Y = A·B. Truth table: 00→0, 01→0, 10→0, 11→1.' },
            { title: '2-Input OR Gate', description: 'A single 2-input OR gate. Output is 1 when at least one input is 1.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['OR', 'combinational'], inputs: ['A', 'B'], outputs: ['G1'], gates: [{ id: 'G1', type: 'OR' as const, inputs: ['A', 'B'], label: 'OR' }], conceptualNotes: 'The OR gate implements logical disjunction. Output HIGH when at least one input is HIGH. Boolean: Y = A+B. Truth table: 00→0, 01→1, 10→1, 11→1.' },
            { title: 'NOT Gate (Inverter)', description: 'A single NOT gate. Output is the complement of the input.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['NOT', 'inverter', 'combinational'], inputs: ['A'], outputs: ['G1'], gates: [{ id: 'G1', type: 'NOT' as const, inputs: ['A'], label: 'NOT' }], conceptualNotes: "NOT gate negates its single input. Boolean: Y = A'. Truth table: 0→1, 1→0." },
            { title: 'NAND Gate', description: 'A 2-input NAND gate (universal gate). Output is 0 only when both inputs are 1.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['NAND', 'universal', 'combinational'], inputs: ['A', 'B'], outputs: ['G1'], gates: [{ id: 'G1', type: 'NAND' as const, inputs: ['A', 'B'], label: 'NAND' }], conceptualNotes: "NAND is universal — any Boolean function can be implemented using only NAND gates. Boolean: Y = (A·B)'. Truth table: 00→1, 01→1, 10→1, 11→0." },
            { title: 'NOR Gate', description: 'A 2-input NOR gate (universal gate). Output is 1 only when both inputs are 0.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['NOR', 'universal', 'combinational'], inputs: ['A', 'B'], outputs: ['G1'], gates: [{ id: 'G1', type: 'NOR' as const, inputs: ['A', 'B'], label: 'NOR' }], conceptualNotes: "NOR is universal. Boolean: Y = (A+B)'. Truth table: 00→1, 01→0, 10→0, 11→0." },
            { title: 'XOR Gate', description: '2-input XOR gate. Output is 1 when inputs differ.', difficulty: 'easy' as const, category: 'Basic Gates', tags: ['XOR', 'combinational'], inputs: ['A', 'B'], outputs: ['G1'], gates: [{ id: 'G1', type: 'XOR' as const, inputs: ['A', 'B'], label: 'XOR' }], conceptualNotes: "XOR outputs HIGH when odd number of inputs are HIGH. Boolean: Y = A⊕B. Truth table: 00→0, 01→1, 10→1, 11→0." },
            { title: 'Half Adder', description: 'Adds two 1-bit numbers. Produces Sum (XOR) and Carry (AND).', difficulty: 'medium' as const, category: 'Arithmetic', tags: ['adder', 'XOR', 'AND', 'combinational'], inputs: ['A', 'B'], outputs: ['SUM', 'CARRY'], gates: [{ id: 'SUM', type: 'XOR' as const, inputs: ['A', 'B'], label: 'Sum' }, { id: 'CARRY', type: 'AND' as const, inputs: ['A', 'B'], label: 'Carry' }], conceptualNotes: 'Half adder computes binary sum of two bits. Sum = A⊕B, Carry = A·B. Building block for multi-bit adders.' },
            { title: '2:1 Multiplexer (MUX)', description: 'Selects one of two data inputs (D0, D1) based on selector S.', difficulty: 'medium' as const, category: 'Data Routing', tags: ['MUX', 'selector', 'combinational'], inputs: ['D0', 'D1', 'S'], outputs: ['OUT'], gates: [{ id: 'NOT_S', type: 'NOT' as const, inputs: ['S'], label: "S'" }, { id: 'AND0', type: 'AND' as const, inputs: ['D0', 'NOT_S'], label: 'D0·S̄' }, { id: 'AND1', type: 'AND' as const, inputs: ['D1', 'S'], label: 'D1·S' }, { id: 'OUT', type: 'OR' as const, inputs: ['AND0', 'AND1'], label: 'Y' }], conceptualNotes: "2:1 MUX routes one of two inputs to output. Boolean: Y = D0·S' + D1·S." },
            { title: 'Full Adder', description: 'Adds three 1-bit inputs (A, B, Cin) producing Sum and Carry-out.', difficulty: 'medium' as const, category: 'Arithmetic', tags: ['adder', 'full adder', 'combinational'], inputs: ['A', 'B', 'Cin'], outputs: ['SUM', 'COUT'], gates: [{ id: 'XOR1', type: 'XOR' as const, inputs: ['A', 'B'], label: 'A⊕B' }, { id: 'SUM', type: 'XOR' as const, inputs: ['XOR1', 'Cin'], label: 'Sum' }, { id: 'AND1', type: 'AND' as const, inputs: ['A', 'B'], label: 'A·B' }, { id: 'AND2', type: 'AND' as const, inputs: ['XOR1', 'Cin'], label: '(A⊕B)·Cin' }, { id: 'COUT', type: 'OR' as const, inputs: ['AND1', 'AND2'], label: 'Cout' }], conceptualNotes: 'Full adder: Sum = A⊕B⊕Cin; Cout = A·B + Cin·(A⊕B). Chains to form ripple-carry adders.' },
            { title: '3-Input Majority Gate', description: 'Output is 1 when the majority (2 or 3) of inputs A, B, C are 1.', difficulty: 'hard' as const, category: 'Logic Functions', tags: ['majority', 'combinational', 'SOP'], inputs: ['A', 'B', 'C'], outputs: ['OUT'], gates: [{ id: 'AB', type: 'AND' as const, inputs: ['A', 'B'], label: 'A·B' }, { id: 'AC', type: 'AND' as const, inputs: ['A', 'C'], label: 'A·C' }, { id: 'BC', type: 'AND' as const, inputs: ['B', 'C'], label: 'B·C' }, { id: 'OUT', type: 'OR' as const, inputs: ['AB', 'AC', 'BC'], label: 'Majority' }], conceptualNotes: '3-input majority: HIGH when ≥2 of 3 inputs are HIGH. SOP: Y = A·B + A·C + B·C.' },
            { title: '4-to-2 Priority Encoder', description: 'Encodes 4 one-hot inputs (I0–I3) into 2-bit binary (Y1, Y0). I3 has highest priority.', difficulty: 'hard' as const, category: 'Data Encoding', tags: ['encoder', 'priority', 'combinational'], inputs: ['I0', 'I1', 'I2', 'I3'], outputs: ['Y1', 'Y0'], gates: [{ id: 'Y1', type: 'OR' as const, inputs: ['I2', 'I3'], label: 'Y1' }, { id: 'Y0', type: 'OR' as const, inputs: ['I1', 'I3'], label: 'Y0' }], conceptualNotes: '4:2 priority encoder. Y1 = I2+I3, Y0 = I1+I3. Highest active input wins.' },
            { title: '1-to-2 Demultiplexer', description: 'Routes one input to one of two outputs based on selector S.', difficulty: 'medium' as const, category: 'Data Routing', tags: ['DEMUX', 'combinational', 'selector'], inputs: ['IN', 'S'], outputs: ['Y0', 'Y1'], gates: [{ id: 'NOT_S', type: 'NOT' as const, inputs: ['S'], label: "S'" }, { id: 'Y0', type: 'AND' as const, inputs: ['IN', 'NOT_S'], label: "IN·S'" }, { id: 'Y1', type: 'AND' as const, inputs: ['IN', 'S'], label: 'IN·S' }], conceptualNotes: "DEMUX: Y0 = IN·S', Y1 = IN·S. Routes one input to multiple outputs. Opposite of MUX." },
            { title: '2-bit Comparator (A=B)', description: 'Compares two 1-bit inputs A and B. Output EQ=1 when A equals B.', difficulty: 'medium' as const, category: 'Comparison', tags: ['comparator', 'XNOR', 'combinational'], inputs: ['A', 'B'], outputs: ['EQ'], gates: [{ id: 'EQ', type: 'XNOR' as const, inputs: ['A', 'B'], label: 'A=B' }], conceptualNotes: 'A 1-bit equality comparator uses XNOR: EQ = A⊙B = (A⊕B)\'. Output HIGH when A=B.' },
            { title: 'SR Latch (NAND)', description: 'Basic storage element built from two cross-coupled NAND gates.', difficulty: 'hard' as const, category: 'Sequential', tags: ['latch', 'SR', 'NAND', 'sequential', 'memory'], inputs: ['S_bar', 'R_bar'], outputs: ['Q', 'Q_bar'], gates: [{ id: 'Q', type: 'NAND' as const, inputs: ['S_bar', 'Q_bar'], label: 'Q' }, { id: 'Q_bar', type: 'NAND' as const, inputs: ['R_bar', 'Q'], label: "Q'" }], conceptualNotes: "SR NAND latch: Active-low inputs. S̄=0,R̄=1 → Set (Q=1). S̄=1,R̄=0 → Reset (Q=0). S̄=1,R̄=1 → Hold. S̄=0,R̄=0 → Invalid (both outputs HIGH). Foundation of all sequential logic." },
        ];

        let created = 0;
        let skipped = 0;

        for (const data of DEFAULT_CIRCUITS) {
            if (existingTitles.has(data.title)) {
                skipped++;
                continue;
            }
            await dlService.createCircuit(adminId, data);
            created++;
        }

        res.json({ created, skipped, total: DEFAULT_CIRCUITS.length });
    } catch (error) {
        console.error('[Admin DL] Error seeding circuits:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/dl/sessions
 * List all DL interview sessions (paginated).
 * Query params: page, limit, userId?, circuitId?, status?
 */
router.get('/dl/sessions', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const userId = (req.query.userId as string | undefined)?.trim() || undefined;
        const circuitId = (req.query.circuitId as string | undefined)?.trim() || undefined;
        const status = (req.query.status as string | undefined)?.trim() || undefined;

        const result = await dlService.listAllSessions(page, limit, { userId, circuitId, status });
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
        console.error('[Admin DL] Error listing sessions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
