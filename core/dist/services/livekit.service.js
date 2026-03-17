"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.livekitService = exports.LiveKitService = void 0;
const livekit_server_sdk_1 = require("livekit-server-sdk");
const livekit_1 = require("../config/livekit");
class LiveKitService {
    async generateToken(params) {
        const { userId, userName, roomName = `${userId}-profile`, agentName, } = params;
        console.log(`[LiveKit] Generating token for user: ${userId}, room: ${roomName}`);
        const token = new livekit_server_sdk_1.AccessToken(livekit_1.livekitConfig.apiKey, livekit_1.livekitConfig.apiSecret, {
            identity: userId,
            name: userName,
            ttl: '15m',
        });
        token.addGrant({
            room: roomName,
            roomJoin: true,
            canPublish: true,
            canPublishData: true,
            canSubscribe: true,
        });
        // Request agent dispatch
        token.roomConfig = new livekit_server_sdk_1.RoomConfiguration({
            agents: agentName ? [{ agentName }] : [{}],
        });
        const jwt = await token.toJwt();
        console.log(`[LiveKit] Token generated successfully for room: ${roomName}`);
        return {
            token: jwt,
            serverUrl: livekit_1.livekitConfig.url,
            roomName,
            participantName: userName,
        };
    }
}
exports.LiveKitService = LiveKitService;
exports.livekitService = new LiveKitService();
