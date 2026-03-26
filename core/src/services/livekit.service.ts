import { AccessToken, AgentDispatchClient, RoomConfiguration, RoomServiceClient } from 'livekit-server-sdk';
import { livekitConfig } from '../config/livekit';

export type ParticipantRole = 'candidate' | 'interviewer' | 'observer';

export interface GenerateTokenParams {
    userId: string;
    userName: string;
    roomName?: string;
    agentName?: string;
    /** ID of a VoiceAgentConfig stored in MongoDB. When provided the agent
     *  worker will fetch this config at runtime and use its model settings
     *  and optional custom instructions instead of the built-in defaults. */
    agentConfigId?: string;
    /** Room role embedded in participant metadata. Defaults to "candidate". */
    role?: ParticipantRole;
}

export interface RoomParticipantInfo {
    identity: string;
    name: string;
    metadata: string;
    /** true when the participant is a LiveKit agent worker (kind === 4). */
    isAgent: boolean;
    joinedAt: string;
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
    /** Room role for the invited participant. Defaults to "candidate". */
    role?: ParticipantRole;
}

export class LiveKitService {
    async generateToken(params: GenerateTokenParams): Promise<TokenResponse> {
        const {
            userId,
            userName,
            roomName = `${userId}-profile`,
            agentName,
            agentConfigId,
            role = 'candidate',
        } = params;

        console.debug(`[LiveKit] Generating token for user: ${userId}, room: ${roomName}`);

        const participantMetadata = JSON.stringify({ role });

        const token = new AccessToken(
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
            {
                identity: userId,
                name: userName,
                ttl: '15m',
                metadata: participantMetadata,
            }
        );

        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canPublishData: true,
            canSubscribe: true,
        });

        // Embed agent configuration in room metadata so the Python worker can
        // fetch the right VoiceAgentConfig at session start.
        const roomMetadata = agentConfigId ? JSON.stringify({ agentConfigId }) : undefined;

        // Request agent dispatch only when an agentName is provided
        if (agentName) {
            token.roomConfig = new RoomConfiguration({
                agents: [{ agentName }],
                ...(roomMetadata && { metadata: roomMetadata }),
            });
        } else if (roomMetadata) {
            token.roomConfig = new RoomConfiguration({ metadata: roomMetadata });
        }

        const jwt = await token.toJwt();

        console.debug(`[LiveKit] Token generated successfully for room: ${roomName}`);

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

        console.debug(`[LiveKit] Dispatching agent "${agentName}" to room: ${roomName}`);

        const client = new AgentDispatchClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
        );

        const dispatch = await client.createDispatch(roomName, agentName, { metadata });

        console.debug(`[LiveKit] Agent dispatched with id: ${dispatch.id}`);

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
        const { roomName, participantIdentity, participantName, role = 'candidate' } = params;

        console.debug(`[LiveKit] Generating invite token for participant: ${participantIdentity}, room: ${roomName}`);

        const participantMetadata = JSON.stringify({ role });

        const token = new AccessToken(
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
            {
                identity: participantIdentity,
                name: participantName,
                ttl: '15m',
                metadata: participantMetadata,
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

        console.debug(`[LiveKit] Invite token generated for room: ${roomName}`);

        return {
            token: jwt,
            serverUrl: livekitConfig.url,
            roomName,
            participantName,
        };
    }

    private getRoomServiceClient(): RoomServiceClient {
        return new RoomServiceClient(
            livekitConfig.url,
            livekitConfig.apiKey,
            livekitConfig.apiSecret,
        );
    }

    /**
     * List all participants currently in a room.
     */
    async listRoomParticipants(roomName: string): Promise<RoomParticipantInfo[]> {
        const client = this.getRoomServiceClient();
        const participants = await client.listParticipants(roomName);
        return participants.map((p) => ({
            identity: p.identity,
            name: p.name,
            metadata: p.metadata,
            // LiveKit protocol ParticipantInfo_Kind: STANDARD=0, INGRESS=1,
            // EGRESS=2, SIP=3, AGENT=4. Cast to access the field safely.
            isAgent: (p as { kind?: number }).kind === 4,
            joinedAt: new Date(Number(p.joinedAt) * 1000).toISOString(),
        }));
    }

    /**
     * Remove (kick) a participant from a room.
     */
    async removeRoomParticipant(roomName: string, identity: string): Promise<void> {
        const client = this.getRoomServiceClient();
        await client.removeParticipant(roomName, identity);
    }

    /**
     * Mute or unmute a participant by revoking/granting their canPublish permission.
     */
    async setParticipantMuted(roomName: string, identity: string, muted: boolean): Promise<void> {
        const client = this.getRoomServiceClient();
        await client.updateParticipant(roomName, identity, undefined, {
            canPublish: !muted,
            canSubscribe: true,
            canPublishData: true,
        });
    }

    /**
     * Update a participant's in-room role by overwriting their metadata.
     */
    async updateParticipantRole(roomName: string, identity: string, role: ParticipantRole): Promise<void> {
        const client = this.getRoomServiceClient();
        await client.updateParticipant(roomName, identity, JSON.stringify({ role }));
    }
}

export const livekitService = new LiveKitService();
