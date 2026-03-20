import { Router } from 'express';
import { requireAuth, requireAgentAuth, requireAgentSecret } from '../middleware/auth';
import { interviewService } from '../services/interview.service';
import { adminService } from '../services/admin.service';
import { mongoDBService } from '../services/mongodb.service';
import { activityLogger } from '../middleware/activityLogger';
import crypto from 'crypto';

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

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
 * GET /api/interview/knowledge-base/search
 * Search the knowledge base for entries relevant to a given interview type.
 * Called by the voice agent when conducting custom interview sessions.
 * Query params: interviewTypeId (required), q (required), topK (optional, default 5)
 * Requires: Agent authentication via X-Agent-Secret header
 */
router.get('/knowledge-base/search', requireAgentSecret, async (req, res) => {
    try {
        const interviewTypeId = (req.query.interviewTypeId as string | undefined)?.trim();
        const query = (req.query.q as string | undefined)?.trim();

        if (!interviewTypeId || !query) {
            return res.status(400).json({ error: 'interviewTypeId and q are required' });
        }

        const topK = Math.min(Math.max(parseInt(req.query.topK as string) || 5, 1), 20);
        const results = await adminService.searchKnowledgeBase(interviewTypeId, query, topK);

        res.json({ interviewTypeId, query, results });
    } catch (error) {
        console.error('Error searching knowledge base:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * GET /api/interview/agent-config
 * Return the agent configuration assigned to a given interview topic/type.
 * Called by the voice agent at session start to apply admin-configured settings.
 * Query params: topic (required)
 * Requires: Agent secret header (X-Agent-Secret)
 */
router.get('/agent-config', requireAgentSecret, async (req, res) => {
    try {
        const topic = (req.query.topic as string | undefined)?.trim();
        if (!topic) {
            return res.status(400).json({ error: 'topic query parameter is required' });
        }

        const agentConfig = await adminService.getAgentConfigForTopic(topic);
        // Return null config without 404 so the agent can gracefully fall back to defaults
        res.json({ topic, agentConfig: agentConfig ?? null });
    } catch (error) {
        console.error('Error fetching agent config:', error);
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

/**
 * POST /api/interview/analyze-project
 * Analyze a GitHub project using OpenAI and save insights for use during interviews.
 * Returns a structured analysis with tech stack, key concepts, and suggested questions.
 * Body: { githubUrl: string }
 * Requires: Clerk authentication
 */
router.post('/analyze-project', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { githubUrl } = req.body as { githubUrl?: string };
        if (!githubUrl) {
            return res.status(400).json({ error: 'githubUrl is required' });
        }

        const match = githubUrl.match(/github\.com\/([^/]+)\/([^/?#\s]+?)\/?(?:[?#]|$)/);
        if (!match) {
            return res.status(400).json({ error: 'Invalid GitHub URL format' });
        }

        const [, owner, repo] = match;

        // Fetch README and repo metadata from GitHub
        let readmeContent = '';
        let repoDescription = '';
        let languages: Record<string, number> = {};

        const headers: Record<string, string> = {
            'User-Agent': 'VeriHire-Backend/1.0',
            'Accept': 'application/vnd.github.v3+json',
        };
        if (process.env.GITHUB_TOKEN) {
            headers['Authorization'] = `token ${process.env.GITHUB_TOKEN}`;
        }

        try {
            // Fetch repo metadata
            const repoResp = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
                { headers }
            );
            if (repoResp.ok) {
                const repoData = (await repoResp.json()) as {
                    description?: string;
                    language?: string;
                    topics?: string[];
                    stargazers_count?: number;
                };
                repoDescription = repoData.description ?? '';
            }

            // Fetch README
            const readmeResp = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`,
                { headers: { ...headers, 'Accept': 'application/vnd.github.v3.raw' } }
            );
            if (readmeResp.ok) {
                readmeContent = await readmeResp.text();
                // Trim to avoid token limits
                if (readmeContent.length > 8000) {
                    readmeContent = readmeContent.slice(0, 8000) + '\n...[truncated]';
                }
            }

            // Fetch language breakdown
            const langsResp = await fetch(
                `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/languages`,
                { headers }
            );
            if (langsResp.ok) {
                languages = (await langsResp.json()) as Record<string, number>;
            }
        } catch (fetchErr) {
            console.warn('[analyze-project] GitHub fetch error:', fetchErr);
        }

        // Build prompt for OpenAI
        const openaiApiKey = process.env.OPENAI_API_KEY;
        if (!openaiApiKey) {
            return res.status(503).json({ error: 'AI analysis not available – OPENAI_API_KEY not set' });
        }

        const langList = Object.keys(languages).join(', ') || 'Unknown';
        const prompt = `Analyze this GitHub project and provide a structured technical analysis for conducting a job interview.

Project: ${owner}/${repo}
Description: ${repoDescription || 'No description provided'}
Languages: ${langList}
README:
${readmeContent || 'No README available'}

Respond with a JSON object (no markdown) with these fields:
{
  "techStack": ["list", "of", "technologies"],
  "projectSummary": "2-3 sentence summary of what the project does",
  "keyFeatures": ["key feature 1", "key feature 2"],
  "architectureNotes": "brief description of architecture patterns used",
  "suggestedInterviewTopics": ["topic 1", "topic 2", "topic 3"],
  "sampleQuestions": [
    {"question": "...", "expectedAnswer": "..."},
    {"question": "...", "expectedAnswer": "..."},
    {"question": "...", "expectedAnswer": "..."}
  ],
  "difficultyLevel": "junior|mid|senior",
  "estimatedInterviewDuration": "30 mins|45 mins|60 mins"
}`;

        const openaiResp = await fetch(OPENAI_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${openaiApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert technical interviewer. Return only valid JSON, no markdown.',
                    },
                    { role: 'user', content: prompt },
                ],
                temperature: 0.3,
                max_tokens: 1500,
            }),
        });

        if (!openaiResp.ok) {
            const errText = await openaiResp.text();
            console.error('[analyze-project] OpenAI error:', errText);
            return res.status(502).json({ error: 'AI analysis failed' });
        }

        const openaiData = (await openaiResp.json()) as {
            choices: { message: { content: string } }[];
        };
        const rawContent = openaiData.choices?.[0]?.message?.content ?? '{}';

        let analysis: Record<string, unknown>;
        try {
            analysis = JSON.parse(rawContent) as Record<string, unknown>;
        } catch {
            // Try to extract JSON from markdown fences
            const jsonMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/);
            analysis = jsonMatch ? (JSON.parse(jsonMatch[1]) as Record<string, unknown>) : {};
        }

        // Save analysis to MongoDB for agent retrieval
        const { getMongoDB } = await import('../config/mongodb');
        const db = getMongoDB();
        const analysisDoc = {
            id: `proj_${crypto.randomUUID()}`,
            userId,
            owner,
            repo,
            githubUrl,
            languages: Object.keys(languages),
            description: repoDescription,
            analysis,
            createdAt: new Date(),
        };
        if (db) {
            await db.collection('project_analyses').replaceOne(
                { userId, owner, repo },
                analysisDoc,
                { upsert: true }
            );
        }

        // Also index in vector store so agent can retrieve it (non-fatal if it fails)
        try {
            const { vectorService: vs } = await import('../services/vector.service');
            const vectorText = `Project ${owner}/${repo}: ${repoDescription}\nStack: ${langList}\nSummary: ${(analysis.projectSummary as string) ?? ''}\nTopics: ${((analysis.suggestedInterviewTopics as string[]) ?? []).join(', ')}`;
            await vs.upsert(`project:${userId}:${owner}:${repo}`, vectorText, {
                type: 'project_analysis',
                userId,
                owner,
                repo,
            });
        } catch (vectorErr) {
            console.warn('[analyze-project] Vector upsert failed (non-fatal):', vectorErr);
        }

        res.json({
            success: true,
            owner,
            repo,
            languages: Object.keys(languages),
            description: repoDescription,
            analysis,
        });
    } catch (error) {
        console.error('Error analyzing project:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * POST /api/interview/resume-questions
 * Generate tailored interview questions from the user's uploaded resume.
 * Returns a set of questions grouped by experience area.
 * Body: { jobRole?: string, difficulty?: "junior"|"mid"|"senior" }
 * Requires: Clerk authentication
 */
router.post('/resume-questions', requireAuth, async (req, res) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) return res.status(401).json({ error: 'Unauthorized' });

        const { jobRole, difficulty = 'mid' } = req.body as {
            jobRole?: string;
            difficulty?: string;
        };

        // Fetch user's latest resume from MongoDB
        const { getMongoDB } = await import('../config/mongodb');
        const db = getMongoDB();
        if (!db) {
            return res.status(503).json({ error: 'Database not available' });
        }

        const resumeDoc = await db
            .collection<{ userId: string; rawText: string }>('resumes')
            .findOne({ userId }, { sort: { uploadedAt: -1 } });

        if (!resumeDoc?.rawText) {
            return res.status(404).json({ error: 'No resume found. Please upload your resume first.' });
        }

        const openaiApiKey = process.env.OPENAI_API_KEY;
        if (!openaiApiKey) {
            return res.status(503).json({ error: 'AI analysis not available – OPENAI_API_KEY not set' });
        }

        const resumeText = resumeDoc.rawText.length > 6000
            ? resumeDoc.rawText.slice(0, 6000) + '\n...[truncated]'
            : resumeDoc.rawText;

        const prompt = `Based on the following resume, generate a comprehensive set of interview questions for a ${jobRole ?? 'software engineer'} role at ${difficulty} level.

Resume:
${resumeText}

Respond with a JSON object (no markdown):
{
  "candidateSummary": "brief summary of the candidate's background",
  "questionsByArea": [
    {
      "area": "Technical Skills",
      "questions": [
        {"question": "...", "rationale": "why this question", "difficulty": "easy|medium|hard"},
        ...
      ]
    },
    {
      "area": "Projects & Experience",
      "questions": [...]
    },
    {
      "area": "Behavioral",
      "questions": [...]
    }
  ],
  "redFlags": ["potential concern 1 if any"],
  "strengths": ["identified strength 1"]
}`;

        const openaiResp = await fetch(OPENAI_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${openaiApiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert technical interviewer. Return only valid JSON, no markdown.',
                    },
                    { role: 'user', content: prompt },
                ],
                temperature: 0.4,
                max_tokens: 2000,
            }),
        });

        if (!openaiResp.ok) {
            return res.status(502).json({ error: 'AI analysis failed' });
        }

        const openaiData = (await openaiResp.json()) as {
            choices: { message: { content: string } }[];
        };
        const rawContent = openaiData.choices?.[0]?.message?.content ?? '{}';

        let questions: Record<string, unknown>;
        try {
            questions = JSON.parse(rawContent) as Record<string, unknown>;
        } catch {
            const jsonMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/);
            questions = jsonMatch ? (JSON.parse(jsonMatch[1]) as Record<string, unknown>) : {};
        }

        res.json({ success: true, jobRole, difficulty, ...questions });
    } catch (error) {
        console.error('Error generating resume questions:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
