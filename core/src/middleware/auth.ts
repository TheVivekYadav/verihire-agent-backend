import { requireAuth as clerkRequireAuth } from '@clerk/express';
import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { getClerkClient } from '../config/clerk';

function isValidAgentSecret(agentSecret: string | undefined, expectedSecret: string): boolean {
    if (!agentSecret || agentSecret.length !== expectedSecret.length) return false;
    return crypto.timingSafeEqual(
        Buffer.from(agentSecret),
        Buffer.from(expectedSecret)
    );
}

// Clerk authentication middleware
export const requireAuth = clerkRequireAuth();

// Admin authentication middleware
// Validates that the authenticated user has admin role in Clerk publicMetadata
export const requireAdminAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const clerk = getClerkClient();
        const user = await clerk.users.getUser(userId);
        const role = user.publicMetadata?.role;

        if (role !== 'admin') {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'Admin access required'
            });
        }

        req.user = {
            id: user.id,
            email: user.emailAddresses[0]?.emailAddress || '',
            name: user.firstName || user.username || 'Admin',
            isPaid: user.publicMetadata?.isPaid === true,
        };

        next();
    } catch (error) {
        console.error('[Admin Auth Middleware Error]', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};

// Agent authentication middleware
// Validates requests from the voice agent using a shared secret
export const requireAgentAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const agentSecret = req.headers['x-agent-secret'];
        const expectedSecret = process.env.AGENT_SECRET;

        if (!expectedSecret) {
            console.error('[Agent Auth] AGENT_SECRET environment variable is not set');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        if (!isValidAgentSecret(agentSecret as string | undefined, expectedSecret)) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid agent authentication'
            });
        }

        // Extract userId from request body (sent by agent) or URL params
        const userId = req.body?.userId || req.params?.userId;
        if (!userId) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'userId is required in request body'
            });
        }

        req.agentUserId = userId;
        next();
    } catch (error) {
        console.error('[Agent Auth Error]', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};

// Agent authentication middleware (secret only)
// Validates the shared secret but does not require a userId in body/params.
export const requireAgentSecretAuth = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const agentSecret = req.headers['x-agent-secret'];
        const expectedSecret = process.env.AGENT_SECRET;

        if (!expectedSecret) {
            console.error('[Agent Auth] AGENT_SECRET environment variable is not set');
            return res.status(500).json({ error: 'Server configuration error' });
        }

        if (!isValidAgentSecret(agentSecret as string | undefined, expectedSecret)) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid agent authentication'
            });
        }

        next();
    } catch (error) {
        console.error('[Agent Auth Error]', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};
