import { AccessToken, RoomConfiguration } from 'livekit-server-sdk';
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
}

export const livekitService = new LiveKitService();
