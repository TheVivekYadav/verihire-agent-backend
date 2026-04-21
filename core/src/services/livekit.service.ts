import { AccessToken, AgentDispatchClient, RoomConfiguration } from 'livekit-server-sdk';
import { livekitConfig } from '../config/livekit';

export interface GenerateTokenParams {
    userId: string;
    userName: string;
    roomName?: string;
    agentName?: string;
    /** ID of a VoiceAgentConfig stored in MongoDB. When provided the agent
     *  worker will fetch this config at runtime and use its model settings
     *  and optional custom instructions instead of the built-in defaults. */
    agentConfigId?: string;
    /** ID of the InterviewType whose knowledge base should be injected into
     *  the agent's context via the on-enter webhook. */
    interviewTypeId?: string;
    /** Canonical candidate id for the voice worker. Avoids deriving user ids
     *  from arbitrary room names. */
    candidateUserId?: string;
    /** Canonical interview topic for history and RAG. */
    topic?: string;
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
            agentConfigId,
            interviewTypeId,
            candidateUserId,
            topic,
        } = params;

        console.debug(`[LiveKit] Generating token for user: ${userId}, room: ${roomName}`);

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

        // Embed agent configuration in room metadata so the Python worker can
        // fetch the right VoiceAgentConfig at session start.  Include
        // interviewTypeId so the on-enter webhook can load the correct
        // knowledge base entries.
        const metadataPayload: Record<string, string> = {};
        if (agentConfigId) metadataPayload.agentConfigId = agentConfigId;
        if (interviewTypeId) metadataPayload.interviewTypeId = interviewTypeId;
        if (candidateUserId || userId) metadataPayload.candidateUserId = candidateUserId || userId;
        if (topic) metadataPayload.topic = topic;
        const roomMetadata = Object.keys(metadataPayload).length > 0
            ? JSON.stringify(metadataPayload)
            : undefined;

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
        const { roomName, participantIdentity, participantName } = params;

        console.debug(`[LiveKit] Generating invite token for participant: ${participantIdentity}, room: ${roomName}`);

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

        console.debug(`[LiveKit] Invite token generated for room: ${roomName}`);

        return {
            token: jwt,
            serverUrl: livekitConfig.url,
            roomName,
            participantName,
        };
    }
}

export const livekitService = new LiveKitService();
