import { Request, Response } from 'express';
import { adminService } from '../services/admin.service';
import { interviewService } from '../services/interview.service';
import { ActivityEventType, mongoDBService } from '../services/mongodb.service';
import { AgentProfileData, profileService } from '../services/profile.service';

export class WebhookController {
    
    // ────────────────────────────────────────────
    // Internal Helper
    // ────────────────────────────────────────────
    
    private logAgentEvent(
        eventType: ActivityEventType,
        userId: string,
        sessionId: string | undefined,
        req: Request,
        details?: Record<string, unknown>
    ) {
        mongoDBService.logActivity({
            userId,
            event: eventType,
            path: req.originalUrl || req.path,
            method: req.method,
            details: { ...details, sessionId },
            timestamp: new Date(),
        }).catch((err) => console.error('[WebhookController] Failed to log agent event:', err));
    }
    
    // ────────────────────────────────────────────
    // Profile Builder Tools
    // ────────────────────────────────────────────

    async saveBasicInfo(req: Request, res: Response) {
        try {
            // userId is injected by the generic python worker interceptor
            const { userId, name, email } = req.body;
            if (!userId) return res.status(400).json({ error: 'userId is required' });

            const data: AgentProfileData = { name, email };
            const graph = await profileService.saveAgentProfile(userId, data);
            
            this.logAgentEvent('agent_tool_call', userId, req.body.sessionId, req, { tool: 'saveBasicInfo', name, email });
            res.json({ message: `Successfully saved basic info for ${name || email}`, graph });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    async addSkill(req: Request, res: Response) {
        try {
            const { userId, skill } = req.body;
            if (!userId || !skill) return res.status(400).json({ error: 'userId and skill are required' });

            const data: AgentProfileData = { skills: [skill] };
            const graph = await profileService.saveAgentProfile(userId, data);
            
            this.logAgentEvent('agent_tool_call', userId, req.body.sessionId, req, { tool: 'addSkill', skill });
            res.json({ message: `Successfully added skill: ${skill}`, graph });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    async addExperience(req: Request, res: Response) {
        try {
            const { userId, company, role, duration, description } = req.body;
            if (!userId || !company || !role) return res.status(400).json({ error: 'Missing required fields for experience' });

            const data: AgentProfileData = { experience: [{ company, role, duration, description }] };
            const graph = await profileService.saveAgentProfile(userId, data);
            
            this.logAgentEvent('agent_tool_call', userId, req.body.sessionId, req, { tool: 'addExperience', company, role });
            res.json({ message: `Successfully added experience at ${company}`, graph });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    async addEducation(req: Request, res: Response) {
        try {
            const { userId, institution, degree, field, year } = req.body;
            if (!userId || !institution || !degree) return res.status(400).json({ error: 'Missing required fields for education' });

            const data: AgentProfileData = { education: [{ institution, degree, field, year }] };
            const graph = await profileService.saveAgentProfile(userId, data);
            
            this.logAgentEvent('agent_tool_call', userId, req.body.sessionId, req, { tool: 'addEducation', institution, degree });
            res.json({ message: `Successfully added education at ${institution}`, graph });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    async finalizeProfile(req: Request, res: Response) {
        try {
            const { userId } = req.body;
            if (!userId) return res.status(400).json({ error: 'userId is required' });

            this.logAgentEvent('agent_tool_call', userId, req.body.sessionId, req, { tool: 'finalizeProfile' });
            res.json({ message: `Profile finalized successfully. Please end the conversation warmly.` });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    // ────────────────────────────────────────────
    // Interview Tools
    // ────────────────────────────────────────────

    async endInterview(req: Request, res: Response) {
        try {
            // questions_asked should be an array of { question, answer, rating, feedback }
            const { userId, topic, score, summary, questions_asked } = req.body;
            if (!userId || !topic) return res.status(400).json({ error: 'userId and topic are required' });

            await interviewService.saveInterviewResult(userId, {
                topic,
                score: score || 0,
                summary: summary || "",
                details: questions_asked || []
            });

            this.logAgentEvent('agent_interview_end', userId, req.body.sessionId, req, { topic, score });
            res.json({ message: `Interview saved successfully with score ${score}. Please say goodbye to the candidate.` });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    // ────────────────────────────────────────────
    // Context Providers (onEnterWebhook)
    // ────────────────────────────────────────────

    async logAgentEventExternal(req: Request, res: Response) {
        try {
            const { userId, sessionId, event, details } = req.body;
            if (!userId) return res.status(400).json({ error: 'userId is required' });

            const webhookThis = webhookController || this;
            webhookThis.logAgentEvent(
                (event as ActivityEventType) || 'agent_event',
                userId,
                sessionId,
                req,
                (details as Record<string, unknown>) || {}
            );

            res.json({ ok: true });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }
    
    async searchKnowledge(req: Request, res: Response) {
        try {
            const { userId, sessionId, interviewTypeId, query } = req.body;
            if (!userId || !query || !interviewTypeId) {
                return res.status(400).json({ error: 'userId, interviewTypeId, and query are required' });
            }

            // Bind the context to webhook
            const webhookThis = webhookController || this;
            
            const results = await adminService.searchKnowledgeBase(interviewTypeId, query, 3);
            
            let contextStr = ``;
            if (results.length === 0) {
                contextStr = `No relevant knowledge base entries found.`;
                webhookThis.logAgentEvent('agent_kb_search', userId, sessionId, req, { query, matches: 0 });
            } else {
                contextStr = `Found relevant knowledge base context:\n\n`;
                const matchSummaries = [];
                for (const match of results) {
                    contextStr += `--- [Source: ${match.title}] ---\n${match.content}\n\n`;
                    matchSummaries.push({ title: match.title, score: match.score });
                }
                webhookThis.logAgentEvent('agent_kb_search', userId, sessionId, req, { query, matches: results.length, topMatches: matchSummaries });
            }

            res.json({ context: contextStr.trim() });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    // ────────────────────────────────────────────
    
    async getProfileContext(req: Request, res: Response) {
        try {
            const { userId } = req.body;
            if (!userId) return res.status(400).json({ error: 'userId is required' });
            
            const profile = await profileService.getProfile(userId);
            if (!profile) return res.json({ context: "No existing profile data." });
            
            let contextStr = `Candidate Profile Context:\n`;
            if (profile.name) contextStr += `Name: ${profile.name}\n`;
            if (profile.email) contextStr += `Email: ${profile.email}\n`;
            if (profile.linkedinUrl) contextStr += `LinkedIn: ${profile.linkedinUrl}\n`;
            if (profile.githubUrl) contextStr += `GitHub: ${profile.githubUrl}\n`;

            const webhookThis = webhookController || this;
            webhookThis.logAgentEvent('agent_context_fetch', userId, req.body.sessionId, req, { contextType: 'profile' });
            res.json({ context: contextStr.trim() });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }
    
    async getInterviewContext(req: Request, res: Response) {
        try {
            const { userId, topic } = req.body;
            if (!userId || !topic) return res.status(400).json({ error: 'userId and topic are required' });
            
            // To provide context, we fetch the profile to give some basic info
            const profile = await profileService.getProfile(userId);
            let contextStr = ``;
            
            if (profile && profile.name) {
                contextStr += `Candidate Name: ${profile.name}\n`;
            }
            contextStr += `Topic to evaluate: ${topic}\n`;

            // If we have past interviews, we might include their past score.
            // But this is simple enough for context right now.
            const webhookThis = webhookController || this;
            webhookThis.logAgentEvent('agent_context_fetch', userId, req.body.sessionId, req, { contextType: 'interview', topic });
            res.json({ context: contextStr.trim() });
        } catch (error: any) {
             console.error('[Webhook Error]', error);
             res.status(500).json({ error: error.message });
        }
    }
}

export const webhookController = new WebhookController();
