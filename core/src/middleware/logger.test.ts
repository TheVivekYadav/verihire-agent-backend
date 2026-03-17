/**
 * Tests for src/middleware/logger.ts
 */

import { Request, Response, NextFunction } from 'express';
import { requestLogger } from '../middleware/logger';

const mockReq = (overrides: Partial<Request> = {}): Request =>
    ({ method: 'GET', path: '/api/health', ...overrides } as unknown as Request);

const mockRes = (statusCode = 200) => {
    const listeners: Record<string, Function> = {};
    const res = {
        statusCode,
        on: (event: string, cb: Function) => {
            listeners[event] = cb;
        },
        emit: (event: string) => {
            if (listeners[event]) listeners[event]();
        },
    } as unknown as Response;
    return res;
};

const mockNext: NextFunction = jest.fn();

describe('requestLogger middleware', () => {
    let consoleSpy: jest.SpyInstance;

    beforeEach(() => {
        consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        consoleSpy.mockRestore();
    });

    it('calls next()', () => {
        const req = mockReq();
        const res = mockRes();
        const next = jest.fn() as NextFunction;

        requestLogger(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('logs the request when the response finishes', () => {
        const req = mockReq({ method: 'POST', path: '/api/auth/login' } as Partial<Request>);
        const res = mockRes(200);

        requestLogger(req, res, mockNext);
        res.emit('finish');

        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logLine: string = consoleSpy.mock.calls[0][0];
        expect(logLine).toContain('POST');
        expect(logLine).toContain('/api/auth/login');
        expect(logLine).toContain('200');
    });

    it('includes the response duration in ms', () => {
        const req = mockReq();
        const res = mockRes(204);

        requestLogger(req, res, mockNext);
        res.emit('finish');

        const logLine: string = consoleSpy.mock.calls[0][0];
        expect(logLine).toMatch(/\d+ms/);
    });

    it('does not log before the response finishes', () => {
        const req = mockReq();
        const res = mockRes();

        requestLogger(req, res, mockNext);

        // finish event has not been emitted yet
        expect(consoleSpy).not.toHaveBeenCalled();
    });
});
