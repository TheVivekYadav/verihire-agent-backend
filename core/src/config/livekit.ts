export const livekitConfig = {
    get url() { return process.env.LIVEKIT_URL || ''; },
    get apiKey() { return process.env.LIVEKIT_API_KEY || ''; },
    get apiSecret() { return process.env.LIVEKIT_API_SECRET || ''; },
};

export const validateLiveKitConfig = () => {
    if (!livekitConfig.url) {
        throw new Error('LIVEKIT_URL is not defined');
    }
    if (!livekitConfig.apiKey) {
        throw new Error('LIVEKIT_API_KEY is not defined');
    }
    if (!livekitConfig.apiSecret) {
        throw new Error('LIVEKIT_API_SECRET is not defined');
    }
    console.log('✓ LiveKit configuration validated');
};
