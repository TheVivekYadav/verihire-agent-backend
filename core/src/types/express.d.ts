import '@clerk/clerk-sdk-node';

declare global {
    namespace Express {
        interface Request {
            auth?: {
                userId: string;
                sessionId: string;
                getToken: () => Promise<string | null>;
            };
            user?: {
                id: string;
                email: string;
                name: string;
                isPaid: boolean;
            };
            agentUserId?: string;
        }
    }
}

export { };
