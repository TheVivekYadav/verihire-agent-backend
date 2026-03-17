import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ClerkExpressRequireAuth } from '@clerk/clerk-sdk-node';
import { getClerkClient } from '../config/clerk';

// Clerk authentication middleware
export const requireAuth = ClerkExpressRequireAuth();


// Check if user has paid access
export const requirePaidUser = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        // Get user from Clerk
        const clerk = getClerkClient();
        const user = await clerk.users.getUser(userId);
        const isPaid = user.publicMetadata?.isPaid === true;

        if (!isPaid) {
            return res.status(403).json({
                error: 'Subscription required',
                message: 'This feature requires a paid subscription'
            });
        }

        // Attach user info to request
        req.user = {
            id: user.id,
            email: user.emailAddresses[0]?.emailAddress || '',
            name: user.firstName || user.username || 'User',
            isPaid,
        };

        next();
    } catch (error) {
        console.error('[Auth Middleware Error]', error);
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

        if (
            !agentSecret ||
            (agentSecret as string).length !== expectedSecret.length ||
            !crypto.timingSafeEqual(
                Buffer.from(agentSecret as string),
                Buffer.from(expectedSecret)
            )
        ) {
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
