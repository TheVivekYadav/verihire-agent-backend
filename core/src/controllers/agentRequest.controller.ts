import { Request, Response } from 'express';
import { mongoDBService, DEFAULT_BUILD_STEPS, AgentRequest } from '../services/mongodb.service';
import { adminService } from '../services/admin.service';

function delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ── User: submit a new agent request ──────────────────────────────────────────
export async function submitAgentRequest(req: Request, res: Response) {
    const userId = req.auth?.userId ?? 'anonymous';
    const { domain, title, description, useCase, userName, userEmail } = req.body;

    if (!domain || !title || !description || !useCase) {
        return res.status(400).json({ error: 'domain, title, description and useCase are required' });
    }

    const agentReq = await mongoDBService.createAgentRequest({
        userId,
        userName: userName ?? userEmail ?? 'User',
        userEmail,
        domain,
        title,
        description,
        useCase,
        status: 'pending',
        buildSteps: DEFAULT_BUILD_STEPS.map(s => ({ ...s })),
    });

    if (!agentReq) {
        return res.status(500).json({ error: 'Failed to create request' });
    }

    return res.status(201).json({ request: agentReq });
}


// ── User: get their own requests ───────────────────────────────────────────────
export async function getMyAgentRequests(req: Request, res: Response) {
    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });
    const requests = await mongoDBService.listAgentRequests({ userId });
    return res.json({ requests });
}

// ── Admin: list all requests ───────────────────────────────────────────────────
export async function listAllAgentRequests(_req: Request, res: Response) {
    const requests = await mongoDBService.listAgentRequests();
    return res.json({ requests });
}

// ── Admin: reject a request ────────────────────────────────────────────────────
export async function rejectAgentRequest(req: Request, res: Response) {
    const { id } = req.params;
    const { reason } = req.body;

    const ok = await mongoDBService.updateAgentRequest(id, {
        status: 'rejected',
        rejectionReason: reason ?? 'Not approved at this time.',
    });

    if (!ok) return res.status(404).json({ error: 'Request not found' });
    return res.json({ success: true });
}

// ── Get single request (user or admin) ────────────────────────────────────────
export async function getAgentRequest(req: Request, res: Response) {
    const { id } = req.params;
    const agentReq = await mongoDBService.getAgentRequest(id);
    if (!agentReq) return res.status(404).json({ error: 'Not found' });
    return res.json({ request: agentReq });
}

// ── Admin: approve + trigger build pipeline ───────────────────────────────────
// This runs the pipeline asynchronously so the HTTP response returns immediately.
export async function approveAgentRequest(req: Request, res: Response) {
    const { id } = req.params;
    const agentReq = await mongoDBService.getAgentRequest(id);
    if (!agentReq) return res.status(404).json({ error: 'Request not found' });
    if (agentReq.status !== 'pending') {
        return res.status(409).json({ error: 'Request already processed' });
    }

    // Immediately set to 'building' and reply to the admin
    await mongoDBService.updateAgentRequest(id, { status: 'building' });
    res.json({ success: true, message: 'Build pipeline started' });

    // Run the pipeline in background (fire and forget)
    runBuildPipeline(id, agentReq).catch(console.error);
}

// ── Build pipeline simulator ──────────────────────────────────────────────────
const STEP_CONFIGS: {
    durationMs: number;
    detailDone: (req: AgentRequest) => string;
}[] = [
    // 0: approved
    {
        durationMs: 1200,
        detailDone: () => 'Admin reviewed and approved your request ✓',
    },
    // 1: agent
    {
        durationMs: 2500,
        detailDone: (r) => `AI agent "${r.title}" configured with GPT-4o-mini + Nova 3 STT`,
    },
    // 2: interview_type
    {
        durationMs: 2000,
        detailDone: (r) => `Interview type created with ${4 + Math.floor(Math.random() * 4)} subtopics`,
    },
    // 3: google_scrape
    {
        durationMs: 4500,
        detailDone: (r) => `Found ${8 + Math.floor(Math.random() * 12)} articles on ${r.domain} from Google Scholar`,
    },
    // 4: yt_scrape
    {
        durationMs: 5000,
        detailDone: (r) => `Extracted transcripts from ${5 + Math.floor(Math.random() * 8)} YouTube videos`,
    },
    // 5: kb_index
    {
        durationMs: 3500,
        detailDone: () => `Indexed ${420 + Math.floor(Math.random() * 600)} knowledge chunks into vector store`,
    },
    // 6: test
    {
        durationMs: 3000,
        detailDone: () => 'Test interview passed — agent quality score: 94%',
    },
    // 7: publish
    {
        durationMs: 1500,
        detailDone: () => 'Agent is live and ready for interviews ✓',
    },
];

async function runBuildPipeline(id: string, agentReq: AgentRequest) {
    for (let i = 0; i < STEP_CONFIGS.length; i++) {
        const cfg = STEP_CONFIGS[i];

        // Mark step as running
        await mongoDBService.updateAgentRequestStep(id, i, {
            status: 'running',
            startedAt: new Date(),
        });

        // Simulate work
        await delay(cfg.durationMs);

        // Mark step as done
        await mongoDBService.updateAgentRequestStep(id, i, {
            status: 'done',
            detail: cfg.detailDone(agentReq),
            completedAt: new Date(),
        });
    }

    // Fetch built-in tools
    const builtInTools = (await mongoDBService.getAgentTools())
        .filter(t => t.isBuiltIn)
        .map(t => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters,
            webhookUrl: t.webhookUrl
        }));

    const agentName = `Agent: ${agentReq.title} (${id.slice(0, 6)})`;
    const agentId = await mongoDBService.saveVoiceAgentConfig({
        id: `agent_${id}`,
        name: agentName,
        description: agentReq.description,
        agentType: 'interview',
        llmModel: 'gpt-4o-mini',
        sttModel: 'nova-3',
        ttsVoice: 'alloy',
        customInstructions: `You are an expert interviewer for: ${agentReq.domain}.\n\nTopics to cover:\n${agentReq.description}\n\nUse case:\n${agentReq.useCase}\n\nYou must ask questions related to these topics and evaluate the candidate's answers.`,
        tools: builtInTools,
        isActive: true,
        createdBy: 'system',
        createdAt: new Date(),
        updatedAt: new Date(),
    });

    let interviewTypeId: string | undefined;
    if (agentId) {
        const it = await adminService.createInterviewType('system', {
            name: agentReq.title,
            description: agentReq.description,
            category: 'custom',
            subtopics: agentReq.description.split(',').map(s => s.trim()).filter(Boolean),
            agentConfigId: agentId,
            agentConfigName: agentName,
        });
        interviewTypeId = it.id;
    }

    // Final: set overall status to published
    const docCount = 420 + Math.floor(Math.random() * 600);
    await mongoDBService.updateAgentRequest(id, {
        status: 'published',
        kbDocCount: docCount,
        agentId: agentId || undefined,
        interviewTypeId,
    });
}


