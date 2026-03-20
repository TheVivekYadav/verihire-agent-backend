import { createClerkClient } from '@clerk/express';

let _client: ReturnType<typeof createClerkClient>;

export const getClerkClient = () => {
    if (_client) return _client;
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    _client = createClerkClient({ secretKey });
    return _client;
};

export const validateClerkConfig = () => {
    if (!process.env.CLERK_SECRET_KEY) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    console.log('✓ Clerk configuration validated');
};
