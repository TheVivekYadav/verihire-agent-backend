import { Request, Response } from 'express';
import { livekitService } from '../services/livekit.service';
import { authService } from '../services/auth.service';

export class LiveKitController {
    async generateToken(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            // Get user info
            const userAccess = await authService.checkUserAccess(userId);

            if (!userAccess.isPaid) {
                return res.status(403).json({
                    error: 'Subscription required',
                    message: 'Please upgrade to access voice profile creation'
                });
            }

            // Extract parameters from request
            const { roomName, agentName } = req.body;

            // Generate LiveKit token
            const tokenData = await livekitService.generateToken({
                userId,
                userName: userAccess.name,
                roomName,
                agentName,
            });

            res.json(tokenData);
        } catch (error: any) {
            console.error('[LiveKit Token Error]', error);
            res.status(500).json({
                error: 'Failed to generate token',
                message: error.message
            });
        }
    }
}

export const livekitController = new LiveKitController();
