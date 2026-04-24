import { Router } from 'express';
import {
    submitAgentRequest,
    getMyAgentRequests,
    listAllAgentRequests,
    getAgentRequest,
    approveAgentRequest,
    rejectAgentRequest,
} from '../controllers/agentRequest.controller';
import { requireAuth, requireAdminAuth } from '../middleware/auth';


const router = Router();

// User routes
router.post('/', requireAuth, submitAgentRequest);
router.get('/mine', requireAuth, getMyAgentRequests);
router.get('/:id', requireAuth, getAgentRequest);

// Admin routes
router.get('/', requireAdminAuth, listAllAgentRequests);
router.post('/:id/approve', requireAdminAuth, approveAgentRequest);
router.post('/:id/reject', requireAdminAuth, rejectAgentRequest);

export default router;
