"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const clerk_1 = require("../config/clerk");
class AuthService {
    async getUserById(userId) {
        const clerk = (0, clerk_1.getClerkClient)();
        return await clerk.users.getUser(userId);
    }
    async checkUserAccess(userId) {
        try {
            const user = await this.getUserById(userId);
            return {
                isAuthenticated: !!user,
                isPaid: user.publicMetadata?.isPaid === true,
                userId: user.id,
                email: user.emailAddresses[0]?.emailAddress || '',
                name: user.firstName || user.username || 'User',
            };
        }
        catch (error) {
            console.error('[Auth] Error checking user access:', error);
            throw error;
        }
    }
    async updateUserMetadata(userId, metadata) {
        const clerk = (0, clerk_1.getClerkClient)();
        return await clerk.users.updateUserMetadata(userId, {
            publicMetadata: metadata,
        });
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
