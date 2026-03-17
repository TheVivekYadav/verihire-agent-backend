import { getClerkClient } from '../config/clerk';

export interface UserAccess {
    isAuthenticated: boolean;
    isPaid: boolean;
    userId: string;
    email: string;
    name: string;
}

export class AuthService {
    async getUserById(userId: string) {
        const clerk = getClerkClient();
        return await clerk.users.getUser(userId);
    }

    async checkUserAccess(userId: string): Promise<UserAccess> {
        try {
            const user = await this.getUserById(userId);

            return {
                isAuthenticated: !!user,
                isPaid: user.publicMetadata?.isPaid === true,
                userId: user.id,
                email: user.emailAddresses[0]?.emailAddress || '',
                name: user.firstName || user.username || 'User',
            };
        } catch (error) {
            console.error('[Auth] Error checking user access:', error);
            throw error;
        }
    }

    async updateUserMetadata(userId: string, metadata: Record<string, unknown>) {
        const clerk = getClerkClient();
        return await clerk.users.updateUserMetadata(userId, {
            publicMetadata: metadata,
        });
    }
}

export const authService = new AuthService();
