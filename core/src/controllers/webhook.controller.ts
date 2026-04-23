import { Request, Response } from 'express';
import { adminService } from '../services/admin.service';
import { interviewService } from '../services/interview.service';
import { ActivityEventType, mongoDBService, PanelSession, PanelQAEntry } from '../services/mongodb.service';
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
            const { userId, topic, score, summary, questions_asked, started_at } = req.body;
            if (!userId || !topic) return res.status(400).json({ error: 'userId and topic are required' });

            await interviewService.saveInterviewResult(userId, {
                topic,
                score: score || 0,
                summary: summary || "",
                details: questions_asked || [],
                startedAt: started_at ? new Date(started_at) : undefined,
            });

            this.logAgentEvent('agent_interview_end', userId, req.body.sessionId, req, { topic, score });
            res.json({ message: `Interview saved successfully with score ${score}. Please say goodbye to the candidate.` });
        } catch (error: any) {
            console.error('[Webhook Error]', error);
            res.status(500).json({ error: error.message });
        }
    }

    async recordIncompleteInterview(req: Request, res: Response) {
        try {
            const { userId, topic, sessionId, reason } = req.body;
            if (!userId || !topic) return res.status(400).json({ error: 'userId and topic are required' });

            // Save a minimal record so the credit is not silently lost
            await interviewService.saveInterviewResult(userId, {
                topic,
                score: 0,
                summary: `Session ended without completion. Reason: ${reason || 'unknown'}`,
                details: {},
            });

            this.logAgentEvent('agent_interview_incomplete', userId, sessionId, req, { topic, reason });
            res.json({ ok: true, message: 'Incomplete session recorded.' });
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
            
            const profile = await profileService.getFullProfile(userId);
            if (!profile) return res.json({ context: "No existing profile data." });
            
            let contextStr = `Candidate Profile Context:\n`;
            if (profile.name) contextStr += `Name: ${profile.name}\n`;
            if (profile.email) contextStr += `Email: ${profile.email}\n`;
            if (profile.linkedinUrl) contextStr += `LinkedIn: ${profile.linkedinUrl}\n`;
            if (profile.githubUrl) contextStr += `GitHub: ${profile.githubUrl}\n`;

            if (profile.skills.length > 0) {
                contextStr += `Skills: ${profile.skills.join(', ')}\n`;
            }

            if (profile.experience.length > 0) {
                contextStr += `Work Experience:\n`;
                for (const exp of profile.experience) {
                    contextStr += `  - ${exp.role} at ${exp.company} (${exp.duration})`;
                    if (exp.description) contextStr += `: ${exp.description}`;
                    contextStr += `\n`;
                }
            }

            if (profile.education.length > 0) {
                contextStr += `Education:\n`;
                for (const edu of profile.education) {
                    contextStr += `  - ${edu.degree} in ${edu.field} from ${edu.institution}`;
                    if (edu.year) contextStr += ` (${edu.year})`;
                    contextStr += `\n`;
                }
            }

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
            const { userId, topic, interviewTypeId } = req.body;
            if (!userId || !topic) return res.status(400).json({ error: 'userId and topic are required' });
            
            const profile = await profileService.getFullProfile(userId);
            let contextStr = ``;
            
            if (profile?.name) {
                contextStr += `Candidate Name: ${profile.name}\n`;
            }
            if (profile?.skills && profile.skills.length > 0) {
                contextStr += `Candidate Skills: ${profile.skills.join(', ')}\n`;
            }
            contextStr += `Topic to evaluate: ${topic}\n`;

            // Inject relevant knowledge base entries when an interviewTypeId is available
            if (interviewTypeId) {
                try {
                    const kbResults = await adminService.searchKnowledgeBase(interviewTypeId, topic, 3);
                    if (kbResults.length > 0) {
                        contextStr += `\nRelevant Knowledge Base Context:\n`;
                        for (const kb of kbResults) {
                            contextStr += `--- [${kb.title}] ---\n${kb.content}\n\n`;
                        }
                    }
                } catch (kbErr) {
                    console.warn('[Webhook] KB lookup failed, proceeding without KB context:', kbErr);
                }
            }

            const webhookThis = webhookController || this;
            webhookThis.logAgentEvent('agent_context_fetch', userId, req.body.sessionId, req, { contextType: 'interview', topic, interviewTypeId });
            res.json({ context: contextStr.trim() });
        } catch (error: any) {
             console.error('[Webhook Error]', error);
             res.status(500).json({ error: error.message });
        }
    }

    // ── Panel Session methods ─────────────────────────────────────────────────

    async createPanelSession(req: Request, res: Response) {
        try {
            const { sessionId, roomName, candidateUserId, topic, panelists } = req.body;
            if (!sessionId || !roomName || !candidateUserId) {
                return res.status(400).json({ error: 'sessionId, roomName, candidateUserId required' });
            }
            const session: PanelSession = {
                sessionId,
                roomName,
                candidateUserId,
                topic: topic || 'general',
                panelists: panelists || [],
                questionsAsked: [],
                createdAt: new Date(),
                endedAt: null,
            };
            await mongoDBService.savePanelSession(session);
            res.json({ ok: true, sessionId });
        } catch (error: any) {
            console.error('[Panel] createPanelSession error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async appendPanelQuestion(req: Request, res: Response) {
        try {
            const { sessionId, byIdentity, byName, byRole, isAgent, question } = req.body;
            if (!sessionId || !question) {
                return res.status(400).json({ error: 'sessionId and question required' });
            }
            const entry: PanelQAEntry = {
                byIdentity: byIdentity || 'unknown',
                byName: byName || 'Unknown',
                byRole: byRole || 'Panelist',
                isAgent: Boolean(isAgent),
                question,
                timestamp: new Date().toISOString(),
            };
            await mongoDBService.appendPanelQuestion(sessionId, entry);
            res.json({ ok: true });
        } catch (error: any) {
            console.error('[Panel] appendPanelQuestion error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async endPanelSession(req: Request, res: Response) {
        try {
            const { sessionId } = req.body;
            if (!sessionId) return res.status(400).json({ error: 'sessionId required' });
            await mongoDBService.endPanelSession(sessionId);
            res.json({ ok: true });
        } catch (error: any) {
            console.error('[Panel] endPanelSession error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async getPanelSession(req: Request, res: Response) {
        try {
            const { sessionId } = req.params;
            const session = await mongoDBService.getPanelSession(sessionId);
            if (!session) return res.status(404).json({ error: 'Panel session not found' });
            res.json(session);
        } catch (error: any) {
            console.error('[Panel] getPanelSession error:', error);
            res.status(500).json({ error: error.message });
        }
    }
}

export const webhookController = new WebhookController();
