import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { authController } from '../controllers/auth.controller';

const router = Router();

/**
 * GET /api/auth/me
 * Return current user info (userId, name, email, isPaid).
 * Requires: Authentication (Clerk JWT)
 */
router.get(
    '/me',
    requireAuth,
    authController.me.bind(authController)
);

/**
 * POST /api/auth/logout
 * Revoke the active Clerk session on the server side.
 * Requires: Authentication (Clerk JWT)
 */
router.post(
    '/logout',
    requireAuth,
    authController.logout.bind(authController)
);

export default router;
