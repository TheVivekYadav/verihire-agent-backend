import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { livekitService, type ParticipantRole } from '../services/livekit.service';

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
            const { roomName, agentName, agentConfigId } = req.body;

            if (!roomName) {
                return res.status(400).json({ error: 'roomName is required' });
            }

            if ((userAccess.credits ?? 0) <= 0) {
                return res.status(402).json({
                    error: 'No interview credits remaining',
                    message: 'Please purchase credits or contact an admin.',
                });
            }

            const creditResult = await authService.consumeInterviewCredit(userId);
            if (!creditResult.success) {
                return res.status(402).json({
                    error: 'No interview credits remaining',
                    message: 'Please purchase credits or contact an admin.',
                });
            }

            // Determine room role from Clerk metadata
            const clerkUser = await authService.getUserById(userId);
            const role: ParticipantRole =
                clerkUser.publicMetadata?.role === 'admin' ? 'interviewer' : 'candidate';

            // Generate LiveKit token
            const tokenData = await livekitService.generateToken({
                userId,
                userName: userAccess.name,
                roomName,
                agentName,
                agentConfigId,
                role,
            });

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

            const { roomName, participantIdentity, participantName, role } = req.body;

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
                role,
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

    /**
     * GET /api/livekit/room/:roomName/participants
     * List all participants in a room.
     */
    async listParticipants(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName } = req.params;
            if (!roomName) {
                return res.status(400).json({ error: 'roomName is required' });
            }

            const participants = await livekitService.listRoomParticipants(roomName);
            res.json({ participants });
        } catch (error: any) {
            console.error('[LiveKit ListParticipants Error]', error);
            res.status(500).json({ error: 'Failed to list participants', message: error.message });
        }
    }

    /**
     * POST /api/livekit/room/remove-participant
     * Remove (kick) a participant from a room.
     */
    async removeParticipant(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName, participantIdentity } = req.body;
            if (!roomName || !participantIdentity) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'roomName and participantIdentity are required',
                });
            }

            await livekitService.removeRoomParticipant(roomName, participantIdentity);
            res.json({ success: true });
        } catch (error: any) {
            console.error('[LiveKit RemoveParticipant Error]', error);
            res.status(500).json({ error: 'Failed to remove participant', message: error.message });
        }
    }

    /**
     * POST /api/livekit/room/mute-participant
     * Mute or unmute a participant.
     */
    async muteParticipant(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName, participantIdentity, muted } = req.body;
            if (!roomName || !participantIdentity || typeof muted !== 'boolean') {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'roomName, participantIdentity and muted (boolean) are required',
                });
            }

            await livekitService.setParticipantMuted(roomName, participantIdentity, muted);
            res.json({ success: true });
        } catch (error: any) {
            console.error('[LiveKit MuteParticipant Error]', error);
            res.status(500).json({ error: 'Failed to mute participant', message: error.message });
        }
    }

    /**
     * POST /api/livekit/room/update-participant-role
     * Promote or demote a participant's room role.
     */
    async updateParticipantRole(req: Request, res: Response) {
        try {
            const userId = req.auth?.userId;
            if (!userId) {
                return res.status(401).json({ error: 'Unauthorized' });
            }

            const { roomName, participantIdentity, role } = req.body;
            if (!roomName || !participantIdentity || !role) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'roomName, participantIdentity and role are required',
                });
            }

            const validRoles: ParticipantRole[] = ['candidate', 'interviewer', 'observer'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'role must be one of: candidate, interviewer, observer',
                });
            }

            await livekitService.updateParticipantRole(roomName, participantIdentity, role);
            res.json({ success: true });
        } catch (error: any) {
            console.error('[LiveKit UpdateParticipantRole Error]', error);
            res.status(500).json({ error: 'Failed to update participant role', message: error.message });
        }
    }
}

export const livekitController = new LiveKitController();
