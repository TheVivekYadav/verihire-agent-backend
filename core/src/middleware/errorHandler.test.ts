/**
 * Tests for src/middleware/errorHandler.ts
 */

import { Request, Response, NextFunction } from 'express';

// Mock Sentry so no real network calls are made
jest.mock('@sentry/node', () => ({
    init: jest.fn(),
    captureException: jest.fn(),
    setupExpressErrorHandler: jest.fn(),
    captureConsoleIntegration: jest.fn(() => ({ name: 'CaptureConsole' })),
}));

import * as SentrySDK from '@sentry/node';
import { errorHandler } from '../middleware/errorHandler';

const mockedCaptureException = SentrySDK.captureException as jest.Mock;

const mockReq = (overrides: Partial<Request> = {}): Request =>
    ({ path: '/test', method: 'GET', ...overrides } as unknown as Request);

const mockRes = (): { res: Response; json: jest.Mock; status: jest.Mock } => {
    const json = jest.fn().mockReturnThis();
    const status = jest.fn().mockReturnValue({ json });
    const res = { status, json } as unknown as Response;
    return { res, json, status };
};

const mockNext: NextFunction = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.NODE_ENV;
});

describe('errorHandler middleware', () => {
    it('returns 401 for UnauthorizedError', () => {
        const { res, status, json } = mockRes();
        const err = Object.assign(new Error('Unauthorized'), { name: 'UnauthorizedError' });

        errorHandler(err, mockReq(), res, mockNext);

        expect(status).toHaveBeenCalledWith(401);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ error: 'Unauthorized' })
        );
    });

    it('returns 401 when err.status === 401', () => {
        const { res, status } = mockRes();
        const err = Object.assign(new Error('Forbidden'), { status: 401 });

        errorHandler(err, mockReq(), res, mockNext);

        expect(status).toHaveBeenCalledWith(401);
    });

    it('returns 400 for ValidationError', () => {
        const { res, status, json } = mockRes();
        const err = Object.assign(new Error('Bad input'), { name: 'ValidationError' });

        errorHandler(err, mockReq(), res, mockNext);

        expect(status).toHaveBeenCalledWith(400);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ error: 'Validation failed' })
        );
    });

    it('returns 500 for generic errors and forwards to Sentry', () => {
        const { res, status, json } = mockRes();
        const err = new Error('Something went wrong');

        errorHandler(err, mockReq(), res, mockNext);

        expect(status).toHaveBeenCalledWith(500);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ error: 'Something went wrong' })
        );
        expect(mockedCaptureException).toHaveBeenCalledWith(err);
    });

    it('uses err.status as the response status code when provided', () => {
        const { res, status } = mockRes();
        const err = Object.assign(new Error('Service unavailable'), { status: 503 });

        errorHandler(err, mockReq(), res, mockNext);

        expect(status).toHaveBeenCalledWith(503);
        expect(mockedCaptureException).toHaveBeenCalledWith(err);
    });

    it('does NOT call captureException for 4xx errors', () => {
        const { res } = mockRes();
        const err = Object.assign(new Error('Bad request'), { status: 400 });

        errorHandler(err, mockReq(), res, mockNext);

        expect(mockedCaptureException).not.toHaveBeenCalled();
    });

    it('includes stack trace in development mode', () => {
        process.env.NODE_ENV = 'development';
        const { res, status, json } = mockRes();
        const err = new Error('Dev error');

        errorHandler(err, mockReq(), res, mockNext);

        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ stack: expect.any(String) })
        );
    });

    it('omits stack trace outside development mode', () => {
        process.env.NODE_ENV = 'production';
        const { res, json } = mockRes();
        const err = new Error('Prod error');

        errorHandler(err, mockReq(), res, mockNext);

        const callArg = json.mock.calls[0][0];
        expect(callArg).not.toHaveProperty('stack');
    });
});
