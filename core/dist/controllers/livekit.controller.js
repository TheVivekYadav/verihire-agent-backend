"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.livekitController = exports.LiveKitController = void 0;
const livekit_service_1 = require("../services/livekit.service");
const auth_service_1 = require("../services/auth.service");
class LiveKitController {
    async generateToken(req, res) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }
            // Get user info
            const userAccess = await auth_service_1.authService.checkUserAccess(userId);
            if (!userAccess.isPaid) {
                return res.status(403).json({
                    error: 'Subscription required',
                    message: 'Please upgrade to access voice profile creation'
                });
            }
            // Extract parameters from request
            const { roomName, agentName } = req.body;
            // Generate LiveKit token
            const tokenData = await livekit_service_1.livekitService.generateToken({
                userId,
                userName: userAccess.name,
                roomName,
                agentName,
            });
            res.json(tokenData);
        }
        catch (error) {
            console.error('[LiveKit Token Error]', error);
            res.status(500).json({
                error: 'Failed to generate token',
                message: error.message
            });
        }
    }
}
exports.LiveKitController = LiveKitController;
exports.livekitController = new LiveKitController();
