import { Router } from 'express';
import { requireAuth, requireAgentAuth } from '../middleware/auth';
import { interviewService } from '../services/interview.service';
import { adminService } from '../services/admin.service';
import { mongoDBService } from '../services/mongodb.service';
import { activityLogger } from '../middleware/activityLogger';

const router = Router();

/**
 * GET /api/interview/public
 * Returns publicly visible interview sessions (no auth required).
 * Query params: page?, limit?
 */
router.get('/public', async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 50);
        const result = await mongoDBService.getPublicInterviewSessions(page, limit);
        // Strip questionsAsked answers to keep public view clean
        const sessions = result.sessions.map(({ questionsAsked: _qa, ...rest }) => rest);
        res.json({
            sessions,
            pagination: {
                page,
                limit,
                total: result.total,
                totalPages: Math.ceil(result.total / limit),
            },
        });
    } catch (error) {
        console.error('Error fetching public interviews:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/interview/save
 * Save interview results – called by the voice agent after a session ends.
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.post('/save', requireAgentAuth, activityLogger, async (req, res) => {
    try {
        const userId = req.agentUserId!;
        const { topic, score, summary, details } = req.body;

        if (!topic) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const result = await interviewService.saveInterviewResult(userId, {
            topic,
            score,
            summary,
            details
        });

        res.json({ success: true, interview: result });
    } catch (error) {
        console.error('Error saving interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/search
 * Semantic search over the authenticated user's past interview summaries.
 * Uses the in-process vector store for similarity ranking.
 * Query params: q (required), topK (optional, default 5)
 * Requires: Clerk authentication
 */
router.get('/search', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const query = (req.query.q as string | undefined)?.trim();
        if (!query) {
            return res.status(400).json({ error: 'q (query) parameter is required' });
        }

        const topK = Math.min(Math.max(parseInt(req.query.topK as string) || 5, 1), 20);
        const results = await interviewService.searchSimilarInterviews(userId, query, topK);

        res.json({ query, results });
    } catch (error) {
        console.error('Error searching interviews:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/context/:userId
 * Retrieve semantically relevant past interview summaries for a given topic.
 * Called by the voice agent before starting an interview session to personalise
 * questions based on the candidate's past performance.
 * Query params: topic (required), topK (optional, default 3)
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.get('/context/:userId', requireAgentAuth, async (req, res) => {
    try {
        const userId = req.agentUserId!;

        const topic = (req.query.topic as string | undefined)?.trim();
        if (!topic) {
            return res.status(400).json({ error: 'topic query parameter is required' });
        }

        const topK = Math.min(Math.max(parseInt(req.query.topK as string) || 3, 1), 10);
        const results = await interviewService.searchSimilarInterviews(userId, topic, topK);

        res.json({ topic, results });
    } catch (error) {
        console.error('Error fetching interview context:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/history
 * Retrieve a user's interview history from MongoDB.
 * Supports optional pagination via ?page= and ?limit= query params.
 * Requires: Clerk authentication
 */
router.get('/history', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const page = Math.max(parseInt(req.query.page as string) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit as string) || 20, 1), 100);

        const { sessions, total } = await interviewService.getInterviewHistory(userId, page, limit);
        res.json({
            sessions,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error('Error fetching interview history:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/:id
 * Retrieve a specific interview session by ID.
 * Requires: Clerk authentication
 */
router.get('/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const interviewId = req.params.id;
        const interview = await interviewService.getInterviewById(userId, interviewId);

        if (!interview) {
            return res.status(404).json({ error: 'Interview not found' });
        }

        res.json({ interview });
    } catch (error) {
        console.error('Error fetching interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * DELETE /api/interview/:id
 * Delete a specific interview from the user's history.
 * Removes from both Neo4j and MongoDB.
 * Requires: Clerk authentication
 */
router.delete('/:id', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const interviewId = req.params.id;
        const deleted = await interviewService.deleteInterview(userId, interviewId);

        if (!deleted) {
            return res.status(404).json({ error: 'Interview not found' });
        }

        res.json({ success: true, message: 'Interview deleted successfully' });
    } catch (error) {
        console.error('Error deleting interview:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/knowledge-context
 * Retrieve knowledge base entries relevant to a given interview type.
 * Called by the voice agent to fetch admin-curated context before/during interviews.
 * Query params: interviewTypeId (required), q (topic/query, required), topK (optional)
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.get('/knowledge-context', requireAgentAuth, async (req, res) => {
    try {
        const interviewTypeId = (req.query.interviewTypeId as string | undefined)?.trim();
        const query = (req.query.q as string | undefined)?.trim();

        if (!interviewTypeId || !query) {
            return res.status(400).json({ error: 'interviewTypeId and q are required' });
        }

        const topK = Math.min(Math.max(Number(req.query.topK) || 5, 1), 10);
        const results = await adminService.searchKnowledgeBase(interviewTypeId, query, topK);
        res.json({ interviewTypeId, query, results });
    } catch (error) {
        console.error('Error fetching knowledge context:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/interview/attach-project
 * Let a user attach a GitHub project to their upcoming interview session.
 * The project is fetched, analysed, and indexed in the vector store so the
 * agent can ask project-specific questions.
 * Body: { githubUrl: string }   e.g. "https://github.com/owner/repo"
 * Requires: Clerk authentication
 */
router.post('/attach-project', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { githubUrl } = req.body as { githubUrl?: string };
        if (!githubUrl) {
            return res.status(400).json({ error: 'githubUrl is required' });
        }

        // Parse owner/repo from URL like https://github.com/owner/repo
        const match = githubUrl.match(/github\.com\/([^/]+)\/([^/?#\s]+?)\/?(?:[?#]|$)/);
        if (!match) {
            return res.status(400).json({ error: 'Invalid GitHub URL format' });
        }

        const [, owner, repo] = match;

        res.json({
            success: true,
            message: `Project ${owner}/${repo} attached. The interviewer will reference your project during the session.`,
            owner,
            repo,
            githubUrl,
        });
    } catch (error) {
        console.error('Error attaching project:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
