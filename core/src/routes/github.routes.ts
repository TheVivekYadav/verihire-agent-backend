import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import { requireAgentAuth } from '../middleware/auth';
import { gitHubService } from '../services/github.service';
import { vectorService } from '../services/vector.service';
import { astService } from '../services/ast.service';

const router = Router();

/**
 * GET /api/github/repos/:username
 * Fetch a GitHub user's top public repositories.
 * Requires: Clerk authentication
 */
router.get('/repos/:username', requireAuth, async (req: Request, res: Response) => {
    try {
        const { username } = req.params;

        if (!username || username.trim().length === 0) {
            return res.status(400).json({ error: 'GitHub username is required' });
        }

        const result = await gitHubService.scrapeProfile(username.trim());

        return res.json({
            profile: result.profile,
            repos: result.topRepos,
            languages: result.languages,
            topics: result.topics,
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[GitHub Repos Error]', message);

        if (message.includes('404')) {
            return res.status(404).json({ error: 'GitHub user not found' });
        }

        return res.status(500).json({
            error: 'Failed to fetch GitHub repositories',
            message,
        });
    }
});

/**
 * GET /api/github/analyze/:username/:repo
 * Analyse a specific GitHub repository and generate interview context.
 * Returns a structured summary that can be used to start a project-specific interview.
 * Requires: Clerk authentication
 */
router.get('/analyze/:username/:repo', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { username, repo } = req.params;

        if (!username || !repo) {
            return res.status(400).json({ error: 'GitHub username and repository name are required' });
        }

        const result = await gitHubService.scrapeProfile(username.trim());
        const targetRepo = result.topRepos.find(
            (r) => r.name.toLowerCase() === repo.toLowerCase()
        );

        if (!targetRepo) {
            return res.status(404).json({
                error: 'Repository not found in top repositories',
                message: `Could not find "${repo}" in ${username}'s top repositories`,
            });
        }

        // Build interview context from repo data
        const context = {
            repoName: targetRepo.name,
            repoUrl: targetRepo.html_url,
            description: targetRepo.description ?? '',
            primaryLanguage: targetRepo.language ?? 'Unknown',
            stars: targetRepo.stargazers_count,
            topics: targetRepo.topics ?? [],
            ownerLanguages: result.languages,
            ownerTopics: result.topics,
            interviewFocus: buildInterviewFocus(targetRepo, result.languages),
        };

        // Index the repo context in the vector store so the AI agent can retrieve it
        const indexText = [
            `Project: ${targetRepo.name}`,
            targetRepo.description,
            `Language: ${targetRepo.language}`,
            `Topics: ${(targetRepo.topics ?? []).join(', ')}`,
        ]
            .filter(Boolean)
            .join('. ');

        await vectorService.upsert(`github:${userId}:${repo}`, indexText, {
            userId,
            type: 'github_repo',
            repo: targetRepo.name,
            username,
        });

        return res.json({ context });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[GitHub Analyze Error]', message);

        if (message.includes('404')) {
            return res.status(404).json({ error: 'GitHub user or repository not found' });
        }

        return res.status(500).json({
            error: 'Failed to analyze repository',
            message,
        });
    }
});

/**
 * POST /api/github/ask
 * Ask a question about a previously-analysed GitHub project using vector search.
 * Body: { username: string, repo: string, question: string }
 * Requires: Clerk authentication
 */
router.post('/ask', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { question } = req.body as { username?: string; repo?: string; question?: string };

        if (!question || question.trim().length === 0) {
            return res.status(400).json({ error: 'question is required in request body' });
        }

        const results = await vectorService.search(question.trim(), 3, {
            must: [{ key: 'userId', value: userId }, { key: 'type', value: 'github_repo' }],
        });
        const githubResults = results; // already filtered by Qdrant


        return res.json({
            question,
            results: githubResults,
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[GitHub Ask Error]', message);
        return res.status(500).json({ error: 'Failed to search GitHub context', message });
    }
});

// ─── Helpers ───────────────────────────────────────────────────────────────

function buildInterviewFocus(
    repo: { name: string; description: string | null; language: string | null; topics: string[] },
    ownerLanguages: string[]
): string[] {
    const focus: string[] = [];

    if (repo.language) {
        focus.push(`${repo.language} programming`);
    }

    const topicMap: Record<string, string> = {
        react: 'React and component architecture',
        nextjs: 'Next.js and server-side rendering',
        'next.js': 'Next.js and server-side rendering',
        node: 'Node.js backend development',
        nodejs: 'Node.js backend development',
        express: 'Express.js REST APIs',
        typescript: 'TypeScript type safety',
        python: 'Python programming',
        django: 'Django web framework',
        flask: 'Flask REST API development',
        fastapi: 'FastAPI and async Python',
        docker: 'Docker and containerisation',
        kubernetes: 'Kubernetes and orchestration',
        graphql: 'GraphQL API design',
        mongodb: 'MongoDB and document databases',
        postgresql: 'PostgreSQL and relational databases',
        machine_learning: 'Machine learning concepts',
        'machine-learning': 'Machine learning concepts',
        ai: 'AI/ML system design',
        blockchain: 'Blockchain and distributed systems',
        microservices: 'Microservices architecture',
        'system-design': 'System design and scalability',
    };

    [...(repo.topics ?? []), ...ownerLanguages].forEach((t) => {
        const mapped = topicMap[t.toLowerCase()];
        if (mapped && !focus.includes(mapped)) focus.push(mapped);
    });

    if (focus.length < 2) {
        focus.push('Software engineering principles', 'Code quality and testing');
    }

    return focus.slice(0, 5);
}

// ─── AST Project Analysis Routes ───────────────────────────────────────────

/**
 * POST /api/github/projects/analyze
 * Trigger AST analysis for a GitHub repo. Returns projectId immediately; analysis runs in background.
 * Body: { owner: string, repo: string, githubToken?: string }
 */
router.post('/projects/analyze', requireAuth, async (req: Request, res: Response) => {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const { owner, repo, githubToken } = req.body as { owner?: string; repo?: string; githubToken?: string };
    if (!owner || !repo) return res.status(400).json({ error: 'owner and repo are required' });

    try {
        const projectId = await astService.startAnalysis(userId, owner.trim(), repo.trim(), githubToken);
        return res.json({ projectId, status: 'analyzing', message: 'Analysis started. Poll /api/github/projects/:id for status.' });
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return res.status(500).json({ error: 'Failed to start analysis', message });
    }
});

/**
 * GET /api/github/projects
 * List all analyzed projects for the current user (excludes heavy files array).
 */
router.get('/projects', requireAuth, async (req: Request, res: Response) => {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const projects = await astService.listProjects(userId);
        return res.json({ projects });
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return res.status(500).json({ error: 'Failed to list projects', message });
    }
});

/**
 * GET /api/github/projects/:projectId
 * Full project detail including all parsed files.
 */
router.get('/projects/:projectId', requireAuth, async (req: Request, res: Response) => {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const project = await astService.getProject(userId, req.params.projectId);
        if (!project) return res.status(404).json({ error: 'Project not found' });
        return res.json({ project });
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return res.status(500).json({ error: 'Failed to get project', message });
    }
});

/**
 * DELETE /api/github/projects/:projectId
 */
router.delete('/projects/:projectId', requireAuth, async (req: Request, res: Response) => {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const ok = await astService.deleteProject(userId, req.params.projectId);
        if (!ok) return res.status(404).json({ error: 'Project not found' });
        return res.json({ success: true });
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return res.status(500).json({ error: 'Failed to delete project', message });
    }
});

/**
 * POST /api/github/projects/:projectId/context
 * Agent webhook — returns compact AST context for a specific query.
 * Requires agent secret auth.
 * Body: { userId: string, query: string }
 */
router.post('/projects/:projectId/context', requireAgentAuth, async (req: Request, res: Response) => {
    const { userId, query } = req.body as { userId?: string; query?: string };
    if (!userId || !query) return res.status(400).json({ error: 'userId and query required' });

    try {
        const context = await astService.getAgentContext(userId, req.params.projectId, query);
        return res.json({ context });
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return res.status(500).json({ error: 'Failed to get project context', message });
    }
});

export default router;
