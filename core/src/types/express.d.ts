export { };

declare global {
    namespace Express {
        interface Request {
            auth?: any;
            user?: any;
            agentUserId?: string;
            rawBody?: Buffer;
        }
    }
}
