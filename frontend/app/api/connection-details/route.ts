import { RoomConfiguration } from '@livekit/protocol';
import {
  AccessToken,
  RoomServiceClient,
  type AccessTokenOptions,
  type VideoGrant,
} from 'livekit-server-sdk';
import { NextResponse } from 'next/server';

type ConnectionDetails = {
  serverUrl: string;
  roomName: string;
  participantName: string;
  participantToken: string;
};

// NOTE: you are expected to define the following environment variables in `.env.local`:
const API_KEY = process.env.LIVEKIT_API_KEY;
const API_SECRET = process.env.LIVEKIT_API_SECRET;
const LIVEKIT_URL = process.env.LIVEKIT_URL;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';
const DEFAULT_AGENT_CONFIG_ID = process.env.DEFAULT_AGENT_CONFIG_ID || 'agent_interview_sys123';

// don't cache the results
export const revalidate = 0;

async function canJoinPublicRoom(roomName: string): Promise<boolean> {
  if (!LIVEKIT_URL || !API_KEY || !API_SECRET) return false;

  const roomClient = new RoomServiceClient(LIVEKIT_URL, API_KEY, API_SECRET);
  const rooms = await roomClient.listRooms([roomName]);
  const room = rooms.find((r) => r.name === roomName);

  if (!room) return false;

  if (!room.metadata) return false;
  try {
    const parsed = JSON.parse(room.metadata);
    return parsed?.publicJoin === true;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    if (LIVEKIT_URL === undefined) {
      throw new Error('LIVEKIT_URL is not defined');
    }
    if (API_KEY === undefined) {
      throw new Error('LIVEKIT_API_KEY is not defined');
    }
    if (API_SECRET === undefined) {
      throw new Error('LIVEKIT_API_SECRET is not defined');
    }

    // Parse agent configuration from request body
    const body = await req.json();
    const agentName: string = body?.room_config?.agents?.[0]?.agent_name;
    const topic: string = body?.topic || 'general'; // Default topic if not provided
    const requestedRoomName: string | undefined = body?.roomName;
    const requestedAgentConfigId: string | undefined = body?.agentConfigId;
    const interviewTypeId: string | undefined = body?.interviewTypeId;
    // Fallback keeps dynamic agent tools/webhooks active even if client omitted the id.
    const agentConfigId: string | undefined = requestedAgentConfigId || DEFAULT_AGENT_CONFIG_ID;

    if (requestedRoomName?.trim()) {
      const isPublic = await canJoinPublicRoom(requestedRoomName.trim());
      if (!isPublic) {
        return new NextResponse('This room is not enabled for public join', { status: 403 });
      }
    }

    // In Next.js App Router we need to import auth dynamically or at top-level
    const { auth, clerkClient } = await import('@clerk/nextjs/server');
    const { userId, getToken } = await auth();

    let participantName = 'Participant';
    const participantIdentity = userId || `voice_assistant_user_${Math.floor(Math.random() * 10_000)}`;

    // Fetch the actual user name from Clerk so the room shows real names
    if (userId) {
      try {
        const clerk = await clerkClient();
        const clerkUser = await clerk.users.getUser(userId);
        participantName =
          clerkUser.fullName ||
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') ||
          clerkUser.username ||
          'Participant';
      } catch {
        // Non-fatal – fall back to generic name
      }
    }
    
    // Core fix: Format room name to match Python pipeline.py regex
    // <userId>-interview-<topic>[-<timestamp>]
    const safeTopic = topic.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
    const roomName = requestedRoomName?.trim()
      ? requestedRoomName.trim()
      : `${participantIdentity}-interview-${safeTopic}-${Date.now()}`;

    let participantToken = '';

    // Existing/public room joins remain credit-free.
    // New self-started interview sessions are credit-gated via backend.
    if (requestedRoomName?.trim()) {
      participantToken = await createParticipantToken(
        { identity: participantIdentity, name: participantName },
        roomName,
        undefined,
        undefined
      );
    } else {
      const bearer = await getToken();
      if (!bearer) {
        return new NextResponse('Unauthorized', { status: 401 });
      }

      const livekitResponse = await fetch(`${BACKEND_URL}/api/livekit/token`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${bearer}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          roomName,
          agentName,
          agentConfigId,
          candidateUserId: participantIdentity,
          topic,
          ...(interviewTypeId ? { interviewTypeId } : {}),
        }),
      });

      if (!livekitResponse.ok) {
        const errorBody = await livekitResponse.json().catch(() => ({} as { error?: string; message?: string }));
        const message = errorBody.message || errorBody.error || 'Failed to start interview session';
        return new NextResponse(message, { status: livekitResponse.status });
      }

      const livekitData = await livekitResponse.json() as {
        token: string;
        participantName?: string;
      };
      participantToken = livekitData.token;
      participantName = livekitData.participantName || participantName;
    }

    // Return connection details
    const data: ConnectionDetails = {
      serverUrl: LIVEKIT_URL,
      roomName,
      participantToken: participantToken,
      participantName,
    };
    const headers = new Headers({
      'Cache-Control': 'no-store',
    });
    return NextResponse.json(data, { headers });
  } catch (error) {
    if (error instanceof Error) {
      console.error(error);
      return new NextResponse(error.message, { status: 500 });
    }
  }
}

function createParticipantToken(
  userInfo: AccessTokenOptions,
  roomName: string,
  agentName?: string,
  agentConfigId?: string
): Promise<string> {
  const at = new AccessToken(API_KEY, API_SECRET, {
    ...userInfo,
    ttl: '15m',
  });
  const grant: VideoGrant = {
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
  };
  at.addGrant(grant);

  if (agentName || agentConfigId) {
    at.roomConfig = new RoomConfiguration({
      agents: agentName ? [{ agentName }] : [],
      metadata: agentConfigId ? JSON.stringify({ agentConfigId }) : undefined,
    });
  }

  return at.toJwt();
}
