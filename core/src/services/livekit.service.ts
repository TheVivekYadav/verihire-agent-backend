import { AccessToken, AgentDispatchClient, RoomConfiguration } from 'livekit-server-sdk';
import { livekitConfig } from '../config/livekit';

export interface GenerateTokenParams {
    userId: string;
    userName: string;
    roomName?: string;
    agentName?: string;
}

export interface TokenResponse {
    token: string;
    serverUrl: string;
    roomName: string;
    participantName: string;
}

export interface DispatchAgentParams {
    roomName: string;
    agentName: string;
    metadata?: string;
}

export interface InviteParticipantParams {
    roomName: string;
    participantIdentity: string;
    participantName: string;
}

export class LiveKitService {
    async generateToken(params: GenerateTokenParams): Promise<TokenResponse> {
        const {
            userId,
            userName,
            roomName = `${userId}-profile`,
            agentName,
        } = params;

        console.log(`[LiveKit] Generating token for user: ${userId}, room: ${roomName}`);

        const token = new AccessToken(
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
            {
                identity: userId,
                name: userName,
                ttl: '15m',
            }
        );

        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canPublishData: true,
            canSubscribe: true,
        });

        // Request agent dispatch only when an agentName is provided
        if (agentName) {
            token.roomConfig = new RoomConfiguration({
                agents: [{ agentName }],
            });
        }

        const jwt = await token.toJwt();

        console.log(`[LiveKit] Token generated successfully for room: ${roomName}`);

        return {
            token: jwt,
            serverUrl: livekitConfig.url,
            roomName,
            participantName: userName,
        };
    }

    /**
     * Dispatch an additional agent into an already-running room.
     * Uses the LiveKit AgentDispatchClient (server-to-server API).
     */
    async dispatchAgent(params: DispatchAgentParams): Promise<{ dispatchId: string; roomName: string; agentName: string }> {
        const { roomName, agentName, metadata } = params;

        console.log(`[LiveKit] Dispatching agent "${agentName}" to room: ${roomName}`);

        const client = new AgentDispatchClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
        );

        const dispatch = await client.createDispatch(roomName, agentName, { metadata });

        console.log(`[LiveKit] Agent dispatched with id: ${dispatch.id}`);

        return {
            dispatchId: dispatch.id,
            roomName,
            agentName,
        };
    }

    /**
     * Generate a short-lived token for a real person (non-agent) to join an
     * existing room as an additional participant.
     */
    async generateInviteToken(params: InviteParticipantParams): Promise<TokenResponse> {
        const { roomName, participantIdentity, participantName } = params;

        console.log(`[LiveKit] Generating invite token for participant: ${participantIdentity}, room: ${roomName}`);

        const token = new AccessToken(
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
            {
                identity: participantIdentity,
                name: participantName,
                ttl: '15m',
            }
        );

        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canPublishData: true,
            canSubscribe: true,
        });

        const jwt = await token.toJwt();

        console.log(`[LiveKit] Invite token generated for room: ${roomName}`);

        return {
            token: jwt,
            serverUrl: livekitConfig.url,
            roomName,
            participantName,
        };
    }
}

export const livekitService = new LiveKitService();
