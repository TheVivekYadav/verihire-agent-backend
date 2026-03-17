/**
 * Tests for src/middleware/auth.ts
 *
 * ClerkExpressRequireAuth and the Clerk SDK are mocked so no real JWT
 * verification occurs during the test suite.
 */

// Hoist mocks before any imports
jest.mock('@clerk/clerk-sdk-node', () => ({
    ClerkExpressRequireAuth: jest.fn().mockReturnValue(jest.fn()),
    clerkClient: {},
}));

import { Request, Response, NextFunction } from 'express';
import { requireAgentAuth, requirePaidUser } from '../middleware/auth';

// ── Helpers ───────────────────────────────────────────────────────────────

const mockRes = () => {
    const json = jest.fn().mockReturnThis();
    const status = jest.fn().mockReturnValue({ json });
    return { res: { status, json } as unknown as Response, status, json };
};

const mockNext: NextFunction = jest.fn();

// ── requireAgentAuth ──────────────────────────────────────────────────────

describe('requireAgentAuth middleware', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        delete process.env.AGENT_SECRET;
    });

    afterEach(() => {
        delete process.env.AGENT_SECRET;
    });

    it('returns 500 when AGENT_SECRET env var is not configured', async () => {
        const { res, status } = mockRes();
        const req = { headers: {}, body: {} } as unknown as Request;

        await requireAgentAuth(req, res, mockNext);

        expect(status).toHaveBeenCalledWith(500);
    });

    it('returns 401 when x-agent-secret header is missing', async () => {
        process.env.AGENT_SECRET = 'supersecret';
        const { res, status } = mockRes();
        const req = { headers: {}, body: { userId: 'user1' } } as unknown as Request;

        await requireAgentAuth(req, res, mockNext);

        expect(status).toHaveBeenCalledWith(401);
    });

    it('returns 401 when x-agent-secret header is incorrect', async () => {
        process.env.AGENT_SECRET = 'supersecret';
        const { res, status } = mockRes();
        const req = {
            headers: { 'x-agent-secret': 'wrongsecret' },
            body: { userId: 'user1' },
        } as unknown as Request;

        await requireAgentAuth(req, res, mockNext);

        expect(status).toHaveBeenCalledWith(401);
    });

    it('returns 400 when userId is missing from body and params', async () => {
        process.env.AGENT_SECRET = 'supersecret';
        const { res, status } = mockRes();
        const req = {
            headers: { 'x-agent-secret': 'supersecret' },
            body: {},
            params: {},
        } as unknown as Request;

        await requireAgentAuth(req, res, mockNext);

        expect(status).toHaveBeenCalledWith(400);
    });

    it('attaches agentUserId to req and calls next() when auth is valid', async () => {
        process.env.AGENT_SECRET = 'supersecret';
        const next = jest.fn() as NextFunction;
        const { res } = mockRes();
        const req = {
            headers: { 'x-agent-secret': 'supersecret' },
            body: { userId: 'user_abc' },
            params: {},
        } as unknown as Request & { agentUserId?: string };

        await requireAgentAuth(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect((req as any).agentUserId).toBe('user_abc');
    });

    it('falls back to params.userId when body.userId is absent', async () => {
        process.env.AGENT_SECRET = 'supersecret';
        const next = jest.fn() as NextFunction;
        const { res } = mockRes();
        const req = {
            headers: { 'x-agent-secret': 'supersecret' },
            body: {},
            params: { userId: 'param_user' },
        } as unknown as Request & { agentUserId?: string };

        await requireAgentAuth(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect((req as any).agentUserId).toBe('param_user');
    });
});

// ── requirePaidUser ───────────────────────────────────────────────────────

describe('requirePaidUser middleware', () => {
    const mockGetUser = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        delete process.env.CLERK_SECRET_KEY;

        // Patch getClerkClient so the middleware gets our mock
        jest.doMock('../config/clerk', () => ({
            getClerkClient: jest.fn().mockReturnValue({
                users: { getUser: mockGetUser },
            }),
        }));
    });

    it('returns 401 when req.auth.userId is missing', async () => {
        const { res, status } = mockRes();
        const req = { auth: {} } as unknown as Request;

        await requirePaidUser(req, res, mockNext);

        expect(status).toHaveBeenCalledWith(401);
    });
});
