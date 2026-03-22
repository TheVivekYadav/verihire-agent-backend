import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://core:8000';

/**
 * POST /api/admin/rooms/dispatch
 * Dispatch a named agent into an existing LiveKit room.
 * Body: { roomName: string; agentName: string; metadata?: string }
 * Proxies to the core backend POST /api/livekit/room/dispatch-agent.
 * Only admin users (publicMetadata.role === 'admin') are authorised.
 */
export async function POST(request: NextRequest) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  const user = await currentUser();
  if (user?.publicMetadata?.role !== 'admin') {
    return new NextResponse('Forbidden', { status: 403 });
  }

  try {
    const body = await request.text();

    const response = await fetch(`${BACKEND_URL}/api/livekit/room/dispatch-agent`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body,
    });

    const data = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('[Admin dispatch proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
