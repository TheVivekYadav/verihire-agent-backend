import { clerkClient } from '@clerk/clerk-sdk-node';

export const getClerkClient = () => {
    const apiKey = process.env.CLERK_SECRET_KEY;
    if (!apiKey) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    return clerkClient;
};

export const validateClerkConfig = () => {
    if (!process.env.CLERK_SECRET_KEY) {
        throw new Error('CLERK_SECRET_KEY is not defined');
    }
    console.log('✓ Clerk configuration validated');
};
