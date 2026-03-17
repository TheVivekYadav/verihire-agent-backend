/**
 * Tests for src/config/livekit.ts
 */

import { livekitConfig, validateLiveKitConfig } from './livekit';

const ENV_VARS = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const;

beforeEach(() => {
    ENV_VARS.forEach((v) => delete process.env[v]);
    jest.clearAllMocks();
});

afterEach(() => {
    ENV_VARS.forEach((v) => delete process.env[v]);
});

describe('livekitConfig', () => {
    it('returns empty strings when env vars are not set', () => {
        expect(livekitConfig.url).toBe('');
        expect(livekitConfig.apiKey).toBe('');
        expect(livekitConfig.apiSecret).toBe('');
    });

    it('reflects the current value of LIVEKIT_URL', () => {
        process.env.LIVEKIT_URL = 'wss://example.livekit.cloud';
        expect(livekitConfig.url).toBe('wss://example.livekit.cloud');
    });

    it('reflects the current value of LIVEKIT_API_KEY', () => {
        process.env.LIVEKIT_API_KEY = 'APIabcdef';
        expect(livekitConfig.apiKey).toBe('APIabcdef');
    });

    it('reflects the current value of LIVEKIT_API_SECRET', () => {
        process.env.LIVEKIT_API_SECRET = 'supersecret';
        expect(livekitConfig.apiSecret).toBe('supersecret');
    });
});

describe('validateLiveKitConfig()', () => {
    it('throws when LIVEKIT_URL is missing', () => {
        expect(() => validateLiveKitConfig()).toThrow('LIVEKIT_URL is not defined');
    });

    it('throws when LIVEKIT_API_KEY is missing', () => {
        process.env.LIVEKIT_URL = 'wss://example.livekit.cloud';
        expect(() => validateLiveKitConfig()).toThrow('LIVEKIT_API_KEY is not defined');
    });

    it('throws when LIVEKIT_API_SECRET is missing', () => {
        process.env.LIVEKIT_URL = 'wss://example.livekit.cloud';
        process.env.LIVEKIT_API_KEY = 'APIkey';
        expect(() => validateLiveKitConfig()).toThrow('LIVEKIT_API_SECRET is not defined');
    });

    it('does not throw when all required env vars are set', () => {
        process.env.LIVEKIT_URL = 'wss://example.livekit.cloud';
        process.env.LIVEKIT_API_KEY = 'APIkey';
        process.env.LIVEKIT_API_SECRET = 'secret';
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
        expect(() => validateLiveKitConfig()).not.toThrow();
        consoleSpy.mockRestore();
    });
});
