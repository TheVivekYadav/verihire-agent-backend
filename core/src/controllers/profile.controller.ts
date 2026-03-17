import { Request, Response } from 'express';
import { profileService, gitHubProfileService, linkedInProfileService } from '../services/profile.service';

export class ProfileController {
    async getProfile(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const profile = await profileService.getProfile(userId);

            if (!profile) {
                return res.status(404).json({
                    error: 'Profile not found',
                    message: 'No profile exists for this user'
                });
            }

            res.json(profile);
        } catch (error: any) {
            console.error('[Get Profile Error]', error);
            res.status(500).json({
                error: 'Failed to fetch profile',
                message: error.message
            });
        }
    }

    async getProfileGraph(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const graph = await profileService.getProfileGraph(userId);
            res.json(graph);
        } catch (error: any) {
            console.error('[Get Profile Graph Error]', error);
            res.status(500).json({
                error: 'Failed to fetch profile graph',
                message: error.message
            });
        }
    }

    async updateProfile(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const data = req.body;
            await profileService.updateProfile(userId, data);

            res.json({
                success: true,
                message: 'Profile updated successfully'
            });
        } catch (error: any) {
            console.error('[Update Profile Error]', error);
            res.status(500).json({
                error: 'Failed to update profile',
                message: error.message
            });
        }
    }

    async getProfileForAgent(req: Request, res: Response) {
        try {
            const userId = req.agentUserId!;

            const profile = await profileService.getProfile(userId);

            if (!profile) {
                return res.status(404).json({
                    error: 'Profile not found',
                    message: 'No profile exists for this user'
                });
            }

            res.json(profile);
        } catch (error: any) {
            console.error('[Get Profile For Agent Error]', error);
            res.status(500).json({
                error: 'Failed to fetch profile',
                message: error.message
            });
        }
    }

    async saveAgentProfile(req: Request, res: Response) {
        try {
            const userId = req.agentUserId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const profileData = req.body.data || req.body;
            console.log(`[Controller] Agent saving profile for user: ${userId}`);

            const graph = await profileService.saveAgentProfile(userId, profileData);

            res.json({
                success: true,
                message: 'Profile saved successfully',
                graph
            });
        } catch (error: any) {
            console.error('[Agent Save Profile Error]', error);
            res.status(500).json({
                error: 'Failed to save profile',
                message: error.message
            });
        }
    }

    async linkGitHub(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { githubUsername } = req.body;
            if (!githubUsername || typeof githubUsername !== 'string') {
                return res.status(400).json({ error: 'githubUsername is required' });
            }

            const result = await gitHubProfileService.linkGitHub(userId, githubUsername.trim());
            res.json({ success: true, ...result });
        } catch (error: any) {
            console.error('[Link GitHub Error]', error);
            res.status(500).json({
                error: 'Failed to link GitHub profile',
                message: error.message,
            });
        }
    }

    async saveLinkedIn(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { linkedinUrl } = req.body;
            if (!linkedinUrl || typeof linkedinUrl !== 'string') {
                return res.status(400).json({ error: 'linkedinUrl is required' });
            }

            try {
                const parsedUrl = new URL(linkedinUrl.trim());
                const { hostname } = parsedUrl;
                if (hostname !== 'linkedin.com' && !hostname.endsWith('.linkedin.com')) {
                    return res.status(400).json({ error: 'Please provide a valid LinkedIn URL' });
                }
            } catch {
                return res.status(400).json({ error: 'Please provide a valid LinkedIn URL' });
            }

            await linkedInProfileService.saveLinkedInUrl(userId, linkedinUrl.trim());
            res.json({ success: true, message: 'LinkedIn URL saved successfully' });
        } catch (error: any) {
            console.error('[Save LinkedIn Error]', error);
            res.status(500).json({
                error: 'Failed to save LinkedIn URL',
                message: error.message,
            });
        }
    }
}

export const profileController = new ProfileController();

