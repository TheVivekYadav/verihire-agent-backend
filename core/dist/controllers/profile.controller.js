"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.profileController = exports.ProfileController = void 0;
const profile_service_1 = require("../services/profile.service");
class ProfileController {
    async getProfile(req, res) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            const profile = await profile_service_1.profileService.getProfile(userId);
            if (!profile) {
                return res.status(404).json({
                    error: 'Profile not found',
                    message: 'No profile exists for this user'
                });
            }
            res.json(profile);
        }
        catch (error) {
            console.error('[Get Profile Error]', error);
            res.status(500).json({
                error: 'Failed to fetch profile',
                message: error.message
            });
        }
    }
    async getProfileGraph(req, res) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            const graph = await profile_service_1.profileService.getProfileGraph(userId);
            res.json(graph);
        }
        catch (error) {
            console.error('[Get Profile Graph Error]', error);
            res.status(500).json({
                error: 'Failed to fetch profile graph',
                message: error.message
            });
        }
    }
    async updateProfile(req, res) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            const data = req.body;
            await profile_service_1.profileService.updateProfile(userId, data);
            res.json({
                success: true,
                message: 'Profile updated successfully'
            });
        }
        catch (error) {
            console.error('[Update Profile Error]', error);
            res.status(500).json({
                error: 'Failed to update profile',
                message: error.message
            });
        }
    }
    async saveAgentProfile(req, res) {
        try {
            const userId = req.agentUserId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            const profileData = req.body.data || req.body;
            console.log(`[Controller] Agent saving profile for user: ${userId}`);
            const graph = await profile_service_1.profileService.saveAgentProfile(userId, profileData);
            res.json({
                success: true,
                message: 'Profile saved successfully',
                graph
            });
        }
        catch (error) {
            console.error('[Agent Save Profile Error]', error);
            res.status(500).json({
                error: 'Failed to save profile',
                message: error.message
            });
        }
    }
}
exports.ProfileController = ProfileController;
exports.profileController = new ProfileController();
