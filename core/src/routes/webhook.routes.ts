import { Router } from 'express';
import { webhookController } from '../controllers/webhook.controller';
import { requireAgentAuth } from '../middleware/auth';

const router = Router();

// All webhooks require the Python agent to authenticate via X-Agent-Secret
router.use(requireAgentAuth);

// ────────────────────────────────────────────
// Profile Webhooks
// ────────────────────────────────────────────

router.post('/profile/save-basic-info', webhookController.saveBasicInfo);
router.post('/profile/add-skill', webhookController.addSkill);
router.post('/profile/add-experience', webhookController.addExperience);
router.post('/profile/add-education', webhookController.addEducation);
router.post('/profile/finalize', webhookController.finalizeProfile);

// ────────────────────────────────────────────
// Interview Webhooks
// ────────────────────────────────────────────

router.post('/interview/end', webhookController.endInterview);
router.post('/agent/event', webhookController.logAgentEventExternal);
// ────────────────────────────────────────────
// Context Webhooks
// ────────────────────────────────────────────

router.post('/context/profile', webhookController.getProfileContext);
router.post('/context/interview', webhookController.getInterviewContext);
router.post('/knowledge-search', webhookController.searchKnowledge);

export default router;
