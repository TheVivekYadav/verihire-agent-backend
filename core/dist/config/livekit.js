"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateLiveKitConfig = exports.livekitConfig = void 0;
exports.livekitConfig = {
    get url() { return process.env.LIVEKIT_URL || ''; },
    get apiKey() { return process.env.LIVEKIT_API_KEY || ''; },
    get apiSecret() { return process.env.LIVEKIT_API_SECRET || ''; },
};
const validateLiveKitConfig = () => {
    if (!exports.livekitConfig.url) {
        throw new Error('LIVEKIT_URL is not defined');
    }
    if (!exports.livekitConfig.apiKey) {
        throw new Error('LIVEKIT_API_KEY is not defined');
    }
    if (!exports.livekitConfig.apiSecret) {
        throw new Error('LIVEKIT_API_SECRET is not defined');
    }
    console.log('✓ LiveKit configuration validated');
};
exports.validateLiveKitConfig = validateLiveKitConfig;
