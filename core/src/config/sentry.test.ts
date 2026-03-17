/**
 * Tests for src/config/sentry.ts
 *
 * We mock @sentry/node so that no real network calls are made during the test
 * suite, and so we can verify that Sentry.init() is invoked with the correct
 * options.
 */

// Mock before any imports so that jest.mock hoisting takes effect
jest.mock('@sentry/node', () => ({
    init: jest.fn(),
    captureException: jest.fn(),
    setupExpressErrorHandler: jest.fn(),
    captureConsoleIntegration: jest.fn(() => ({ name: 'CaptureConsole' })),
}));

import * as SentrySDK from '@sentry/node';
import { initSentry, Sentry } from './sentry';

const mockedInit = SentrySDK.init as jest.Mock;

beforeEach(() => {
    // Clear env vars and mock call history before each test
    delete process.env.SENTRY_DSN;
    delete process.env.NODE_ENV;
    delete process.env.SENTRY_TRACES_SAMPLE_RATE;
    jest.clearAllMocks();
});

describe('initSentry()', () => {
    it('does not call Sentry.init when SENTRY_DSN is not set', () => {
        initSentry();
        expect(mockedInit).not.toHaveBeenCalled();
    });

    it('calls Sentry.init with the DSN when SENTRY_DSN is set', () => {
        process.env.SENTRY_DSN = 'https://abc@sentry.io/123';
        initSentry();
        expect(mockedInit).toHaveBeenCalledTimes(1);
        expect(mockedInit).toHaveBeenCalledWith(
            expect.objectContaining({ dsn: 'https://abc@sentry.io/123' })
        );
    });

    it('uses the NODE_ENV value as the Sentry environment tag', () => {
        process.env.SENTRY_DSN = 'https://abc@sentry.io/123';
        process.env.NODE_ENV = 'staging';
        initSentry();
        expect(mockedInit).toHaveBeenCalledWith(
            expect.objectContaining({ environment: 'staging' })
        );
    });

    it('defaults to tracesSampleRate 1.0 in non-production environments', () => {
        process.env.SENTRY_DSN = 'https://abc@sentry.io/123';
        process.env.NODE_ENV = 'development';
        initSentry();
        expect(mockedInit).toHaveBeenCalledWith(
            expect.objectContaining({ tracesSampleRate: 1.0 })
        );
    });

    it('defaults to tracesSampleRate 0.1 in production', () => {
        process.env.SENTRY_DSN = 'https://abc@sentry.io/123';
        process.env.NODE_ENV = 'production';
        initSentry();
        expect(mockedInit).toHaveBeenCalledWith(
            expect.objectContaining({ tracesSampleRate: 0.1 })
        );
    });

    it('respects an explicit SENTRY_TRACES_SAMPLE_RATE env var', () => {
        process.env.SENTRY_DSN = 'https://abc@sentry.io/123';
        process.env.SENTRY_TRACES_SAMPLE_RATE = '0.5';
        initSentry();
        expect(mockedInit).toHaveBeenCalledWith(
            expect.objectContaining({ tracesSampleRate: 0.5 })
        );
    });
});

describe('Sentry re-export', () => {
    it('exports the Sentry object', () => {
        expect(Sentry).toBeDefined();
        expect(typeof Sentry.captureException).toBe('function');
    });
});
