import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { livekitService } from '../services/livekit.service';

export class LiveKitController {
    async generateToken(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            // Get user info
            const userAccess = await authService.checkUserAccess(userId);

            // Extract parameters from request
            const {
                roomName,
                agentName,
                agentConfigId,
                interviewTypeId,
                candidateUserId,
                topic,
            } = req.body;

            if (!roomName) {
                return res.status(400).json({ error: 'roomName is required' });
            }

            if ((userAccess.credits ?? 0) <= 0) {
                return res.status(402).json({
                    error: 'No interview credits remaining',
                    message: 'Please purchase credits or contact an admin.',
                });
            }

            // Consume credit BEFORE generating the token but roll back on
            // any subsequent failure so the user is not charged for a broken
            // session.
            const creditResult = await authService.consumeInterviewCredit(userId);
            if (!creditResult.success) {
                return res.status(402).json({
                    error: 'No interview credits remaining',
                    message: 'Please purchase credits or contact an admin.',
                });
            }

            let tokenData;
            try {
                // Generate LiveKit token
                tokenData = await livekitService.generateToken({
                    userId,
                    userName: userAccess.name,
                    roomName,
                    agentName,
                    agentConfigId,
                    interviewTypeId,
                    candidateUserId,
                    topic,
                });
            } catch (tokenError: any) {
                // Refund the credit since the session never started
                try {
                    await authService.addInterviewCredits(userId, 1);
                    console.warn(`[LiveKit] Refunded 1 credit to ${userId} after token generation failure`);
                } catch (refundError) {
                    console.error(`[LiveKit] Failed to refund credit to ${userId}:`, refundError);
                }
                throw tokenError;
            }

            res.json({
                ...tokenData,
                remainingCredits: creditResult.remainingCredits,
            });
        } catch (error: any) {
            console.error('[LiveKit Token Error]', error);
            res.status(500).json({
                error: 'Failed to generate token',
                message: error.message
            });
        }
    }

    /**
     * POST /api/livekit/room/dispatch-agent
     * Dispatch an additional agent into an already-running LiveKit room.
     */
    async dispatchAgent(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName, agentName, metadata } = req.body;

            if (!roomName || !agentName) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'roomName and agentName are required',
                });
            }

            const result = await livekitService.dispatchAgent({ roomName, agentName, metadata });
            res.json(result);
        } catch (error: any) {
            console.error('[LiveKit Dispatch Agent Error]', error);
            res.status(500).json({
                error: 'Failed to dispatch agent',
                message: error.message,
            });
        }
    }

    /**
     * POST /api/livekit/room/invite
     * Generate a LiveKit access token for a real person to join an existing room.
     */
    async inviteParticipant(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName, participantIdentity, participantName } = req.body;

            if (!roomName || !participantIdentity || !participantName) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'roomName, participantIdentity and participantName are required',
                });
            }

            const tokenData = await livekitService.generateInviteToken({
                roomName,
                participantIdentity,
                participantName,
            });

            res.json(tokenData);
        } catch (error: any) {
            console.error('[LiveKit Invite Error]', error);
            res.status(500).json({
                error: 'Failed to generate invite token',
                message: error.message,
            });
        }
    }
}

export const livekitController = new LiveKitController();
