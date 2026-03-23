import { getClerkClient } from '../config/clerk';

export interface UserAccess {
    isAuthenticated: boolean;
    isPaid: boolean;
    credits: number;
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
                credits: Number((user.publicMetadata as any)?.credits ?? 0),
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

    async consumeInterviewCredit(userId: string): Promise<{ success: boolean; remainingCredits: number }> {
        const clerk = getClerkClient();
        const user = await clerk.users.getUser(userId);
        const existing = ((user.publicMetadata as Record<string, unknown>) || {}) as Record<string, unknown>;
        const currentCredits = Number(existing.credits ?? 0);

        if (!Number.isFinite(currentCredits) || currentCredits <= 0) {
            return { success: false, remainingCredits: 0 };
        }

        const nextCredits = Math.max(0, currentCredits - 1);
        await clerk.users.updateUserMetadata(userId, {
            publicMetadata: {
                ...existing,
                credits: nextCredits,
            },
        });

        return { success: true, remainingCredits: nextCredits };
    }

    async addInterviewCredits(userId: string, creditsToAdd: number): Promise<{ success: boolean; credits: number }> {
        const amount = Math.max(0, Math.floor(creditsToAdd));
        const clerk = getClerkClient();
        const user = await clerk.users.getUser(userId);
        const existing = ((user.publicMetadata as Record<string, unknown>) || {}) as Record<string, unknown>;
        const currentCredits = Number(existing.credits ?? 0);
        const nextCredits = Math.max(0, (Number.isFinite(currentCredits) ? currentCredits : 0) + amount);

        await clerk.users.updateUserMetadata(userId, {
            publicMetadata: {
                ...existing,
                credits: nextCredits,
                isPaid: true,
            },
        });

        return { success: true, credits: nextCredits };
    }
}

export const authService = new AuthService();
