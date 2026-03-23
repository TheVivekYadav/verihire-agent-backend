import { Request, Response } from 'express';
import { authService } from '../services/auth.service';

export class AuthController {
    /**
     * GET /api/auth/me
     * Returns the current user's profile information from Clerk.
     * Use this after signing in to retrieve your userId, name, email and
     * subscription status so the client can make further authenticated requests.
     */
    async me(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const userAccess = await authService.checkUserAccess(userId);

            res.json({
                userId: userAccess.userId,
                name: userAccess.name,
                email: userAccess.email,
                isPaid: userAccess.isPaid,
                credits: userAccess.credits,
            });
        } catch (error: any) {
            console.error('[Auth Me Error]', error);
            res.status(500).json({
                error: 'Failed to fetch user info',
                message: error.message,
            });
        }
    }

    /**
     * POST /api/auth/logout
     * Revokes the active Clerk session so the JWT is no longer accepted.
     * After calling this endpoint the client should also clear its local
     * Clerk session (e.g. call `clerk.signOut()` in the browser) because
     * the short-lived JWT may still be valid until its TTL expires on the
     * client side.
     */
    async logout(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            const sessionId = req.auth?.sessionId;

            if (!userId || !sessionId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { getClerkClient } = await import('../config/clerk');
            const clerk = getClerkClient();
            await clerk.sessions.revokeSession(sessionId);

            res.json({ message: 'Logged out successfully' });
        } catch (error: any) {
            console.error('[Auth Logout Error]', error);
            res.status(500).json({
                error: 'Logout failed',
                message: error.message,
            });
        }
    }
}

export const authController = new AuthController();
