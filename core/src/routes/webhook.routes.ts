import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller';
import { requireAgentAuth } from '../middleware/auth';

const router = Router();
router.post('/profile/save-basic-info', webhookController.saveBasicInfo.bind(webhookController));
router.post('/profile/add-skill', webhookController.addSkill.bind(webhookController));
router.post('/profile/add-experience', webhookController.addExperience.bind(webhookController));
router.post('/profile/add-education', webhookController.addEducation.bind(webhookController));
router.post('/profile/finalize', webhookController.finalizeProfile.bind(webhookController));
// All webhooks require the Python agent to authenticate via X-Agent-Secret
router.use(requireAgentAuth);

// ────────────────────────────────────────────
// Profile Webhooks
// ────────────────────────────────────────────



// ────────────────────────────────────────────
// Interview Webhooks
// ────────────────────────────────────────────

router.post('/interview/end', webhookController.endInterview.bind(webhookController));
router.post('/interview/incomplete', webhookController.recordIncompleteInterview.bind(webhookController));
router.post('/agent/event', webhookController.logAgentEventExternal.bind(webhookController));

// ────────────────────────────────────────────
// Context Webhooks
// ────────────────────────────────────────────

router.post('/context/profile', webhookController.getProfileContext.bind(webhookController));
router.post('/context/interview', webhookController.getInterviewContext.bind(webhookController));
router.post('/knowledge-search', webhookController.searchKnowledge.bind(webhookController));

// ────────────────────────────────────────────
// Panel Session Webhooks
// ────────────────────────────────────────────

router.post('/panel/create', webhookController.createPanelSession.bind(webhookController));
router.post('/panel/question', webhookController.appendPanelQuestion.bind(webhookController));
router.post('/panel/end', webhookController.endPanelSession.bind(webhookController));
router.get('/panel/:sessionId', webhookController.getPanelSession.bind(webhookController));

export default router;
