/**
 * Tests for src/services/livekit.service.ts
 *
 * livekit-server-sdk is mocked so that no real JWT signing or network calls
 * occur during the test suite.
 */

// ── Mocks ─────────────────────────────────────────────────────────────────

const mockToJwt = jest.fn().mockResolvedValue('signed.jwt.token');
const mockAddGrant = jest.fn();

const MockAccessToken = jest.fn().mockImplementation(() => ({
    addGrant: mockAddGrant,
    toJwt: mockToJwt,
    roomConfig: undefined,
}));

const mockCreateDispatch = jest.fn().mockResolvedValue({ id: 'dispatch-123' });
const MockAgentDispatchClient = jest.fn().mockImplementation(() => ({
    createDispatch: mockCreateDispatch,
}));

const MockRoomConfiguration = jest.fn().mockImplementation((args: any) => args);

jest.mock('livekit-server-sdk', () => ({
    AccessToken: MockAccessToken,
    AgentDispatchClient: MockAgentDispatchClient,
    RoomConfiguration: MockRoomConfiguration,
}));

// ── Subject under test ────────────────────────────────────────────────────

import { LiveKitService } from '../services/livekit.service';

const service = new LiveKitService();

beforeEach(() => {
    jest.clearAllMocks();
    process.env.LIVEKIT_URL = 'wss://test.livekit.cloud';
    process.env.LIVEKIT_API_KEY = 'APIkey';
    process.env.LIVEKIT_API_SECRET = 'secret';
    mockToJwt.mockResolvedValue('signed.jwt.token');
});

afterEach(() => {
    delete process.env.LIVEKIT_URL;
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
});

// ── generateToken ─────────────────────────────────────────────────────────

describe('LiveKitService.generateToken()', () => {
    it('returns token, serverUrl, roomName, and participantName', async () => {
        const result = await service.generateToken({
            userId: 'user_abc',
            userName: 'Alice',
            roomName: 'user_abc-interview-python',
        });

        expect(result.token).toBe('signed.jwt.token');
        expect(result.serverUrl).toBe('wss://test.livekit.cloud');
        expect(result.roomName).toBe('user_abc-interview-python');
        expect(result.participantName).toBe('Alice');
    });

    it('defaults roomName to "<userId>-profile" when not provided', async () => {
        const result = await service.generateToken({
            userId: 'user_xyz',
            userName: 'Bob',
        });

        expect(result.roomName).toBe('user_xyz-profile');
    });

    it('calls addGrant with room join permissions', async () => {
        await service.generateToken({ userId: 'user1', userName: 'User One' });

        expect(mockAddGrant).toHaveBeenCalledWith(
            expect.objectContaining({
                roomJoin: true,
                canPublish: true,
                canSubscribe: true,
            })
        );
    });

    it('does not set roomConfig when agentName is omitted', async () => {
        const tokenInstance = { addGrant: mockAddGrant, toJwt: mockToJwt, roomConfig: undefined };
        MockAccessToken.mockImplementationOnce(() => tokenInstance);

        await service.generateToken({ userId: 'user1', userName: 'User One' });

        expect(tokenInstance.roomConfig).toBeUndefined();
    });

    it('sets roomConfig when agentName is provided', async () => {
        const tokenInstance: any = { addGrant: mockAddGrant, toJwt: mockToJwt };
        MockAccessToken.mockImplementationOnce(() => tokenInstance);

        await service.generateToken({
            userId: 'user1',
            userName: 'User One',
            agentName: 'my-agent',
        });

        expect(MockRoomConfiguration).toHaveBeenCalledWith(
            expect.objectContaining({ agents: [{ agentName: 'my-agent' }] })
        );
    });
});

// ── generateInviteToken ───────────────────────────────────────────────────

describe('LiveKitService.generateInviteToken()', () => {
    it('returns token, serverUrl, roomName, and participantName', async () => {
        const result = await service.generateInviteToken({
            roomName: 'user_abc-profile',
            participantIdentity: 'interviewer_1',
            participantName: 'Dr. Smith',
        });

        expect(result.token).toBe('signed.jwt.token');
        expect(result.serverUrl).toBe('wss://test.livekit.cloud');
        expect(result.roomName).toBe('user_abc-profile');
        expect(result.participantName).toBe('Dr. Smith');
    });

    it('creates an AccessToken with the participant identity', async () => {
        await service.generateInviteToken({
            roomName: 'room1',
            participantIdentity: 'part_id',
            participantName: 'Part Name',
        });

        expect(MockAccessToken).toHaveBeenCalledWith(
            'APIkey',
            'secret',
            expect.objectContaining({ identity: 'part_id', name: 'Part Name' })
        );
    });
});

// ── dispatchAgent ─────────────────────────────────────────────────────────

describe('LiveKitService.dispatchAgent()', () => {
    it('returns dispatchId, roomName, and agentName', async () => {
        const result = await service.dispatchAgent({
            roomName: 'room-abc',
            agentName: 'interview-agent',
        });

        expect(result.dispatchId).toBe('dispatch-123');
        expect(result.roomName).toBe('room-abc');
        expect(result.agentName).toBe('interview-agent');
    });

    it('forwards optional metadata to createDispatch', async () => {
        await service.dispatchAgent({
            roomName: 'room-abc',
            agentName: 'interview-agent',
            metadata: '{"topic":"python"}',
        });

        expect(mockCreateDispatch).toHaveBeenCalledWith(
            'room-abc',
            'interview-agent',
            { metadata: '{"topic":"python"}' }
        );
    });
});
