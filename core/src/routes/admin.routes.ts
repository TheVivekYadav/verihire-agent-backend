import { Router } from 'express';
import { requireAuth, requireAdminAuth } from '../middleware/auth';
import { adminService } from '../services/admin.service';

const router = Router();

// All admin routes require Clerk authentication first, then admin role check
router.use(requireAuth, requireAdminAuth);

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

// ── Interview Sessions (DB browser) ──────────────────────────────────────────

/**
 * GET /api/admin/sessions
 * List all interview sessions stored in MongoDB (paginated).
 * Query params: page, limit, userId (optional filter)
 */
router.get('/sessions', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);
        const userId = (req.query.userId as string | undefined)?.trim() || undefined;
        const result = await adminService.listInterviewSessions(page, limit, userId);
        res.json(result);
    } catch (error) {
        console.error('[Admin] Error listing sessions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/admin/sessions/:sessionId
 * Delete a specific interview session from MongoDB.
 */
router.delete('/sessions/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const deleted = await adminService.deleteInterviewSession(sessionId);
        if (!deleted) return res.status(404).json({ error: 'Session not found' });
        res.json({ success: true });
    } catch (error) {
        console.error('[Admin] Error deleting session:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/admin/sessions/:sessionId
 * Fetch full session detail including conversation transcript.
 */
router.get('/sessions/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await adminService.getInterviewSessionDetail(sessionId);
        if (!session) return res.status(404).json({ error: 'Session not found' });
        res.json({ session });
    } catch (error) {
        console.error('[Admin] Error fetching session detail:', error);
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

export default router;
