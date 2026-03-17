"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAgentAuth = exports.requirePaidUser = exports.requireAuth = void 0;
const clerk_sdk_node_1 = require("@clerk/clerk-sdk-node");
const clerk_1 = require("../config/clerk");
// Clerk authentication middleware
exports.requireAuth = (0, clerk_sdk_node_1.ClerkExpressRequireAuth)();
// Check if user has paid access
const requirePaidUser = async (req, res, next) => {
    try {
        const userId = req.auth?.userId;
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        // Get user from Clerk
        const clerk = (0, clerk_1.getClerkClient)();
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
    }
    catch (error) {
        console.error('[Auth Middleware Error]', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};
exports.requirePaidUser = requirePaidUser;
// Agent authentication middleware
// Validates requests from the voice agent using a shared secret
const requireAgentAuth = async (req, res, next) => {
    try {
        const agentSecret = req.headers['x-agent-secret'];
        const expectedSecret = process.env.AGENT_SECRET || 'dev-agent-secret-change-in-production';
        if (!agentSecret || agentSecret !== expectedSecret) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid agent authentication'
            });
        }
        // Extract userId from request body (sent by agent)
        const userId = req.body?.userId;
        if (!userId) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'userId is required in request body'
            });
        }
        req.agentUserId = userId;
        next();
    }
    catch (error) {
        console.error('[Agent Auth Error]', error);
        return res.status(500).json({ error: 'Authentication failed' });
    }
};
exports.requireAgentAuth = requireAgentAuth;
