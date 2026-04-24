import { RoomServiceClient } from 'livekit-server-sdk';
import { NextResponse } from 'next/server';

const API_KEY = process.env.LIVEKIT_API_KEY;
const API_SECRET = process.env.LIVEKIT_API_SECRET;
const LIVEKIT_URL = process.env.LIVEKIT_URL;

export const revalidate = 0;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ roomName: string }> }
) {
  try {
    const { roomName } = await params;
    if (!LIVEKIT_URL || !API_KEY || !API_SECRET) {
      return NextResponse.json({ error: 'Server not configured' }, { status: 500 });
    }

    const roomClient = new RoomServiceClient(LIVEKIT_URL, API_KEY, API_SECRET);
    const rooms = await roomClient.listRooms([roomName]);
    const room = rooms.find((r) => r.name === roomName);

    if (!room) {
      return NextResponse.json({ error: 'Room not found or no longer active' }, { status: 404 });
    }

    // Parse room metadata for topic, publicJoin flag, etc.
    let meta: Record<string, unknown> = {};
    try { meta = JSON.parse(room.metadata ?? '{}'); } catch { /* empty */ }

    const isPublic = meta?.publicJoin === true;

    return NextResponse.json({
      name: room.name,
      numParticipants: Number(room.numParticipants ?? 0),
      creationTime: Number(room.creationTime ?? 0) * 1000, // convert to ms
      isPublic,
      topic: (meta?.topic as string) ?? null,
      hostName: (meta?.hostName as string) ?? null,
      maxParticipants: Number(room.maxParticipants ?? 0),
    });
  } catch (err) {
    console.error('[Room Info API]', err);
    return NextResponse.json({ error: 'Failed to fetch room info' }, { status: 500 });
  }
}
