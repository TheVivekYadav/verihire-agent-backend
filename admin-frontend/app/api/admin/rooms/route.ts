import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://core:8000';

export async function GET() {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/rooms`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Admin rooms proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const body = await req.text();
    const url = new URL(req.url);
    // If roomName query param is present, proxy to the invite-link endpoint
    const roomName = url.searchParams.get('roomName');

    if (roomName) {
      const response = await fetch(
        `${BACKEND_URL}/api/admin/rooms/${encodeURIComponent(roomName)}/invite-link`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body,
        }
      );
      const resBody = await response.json().catch(() => ({ error: 'Bad response from backend' }));
      return NextResponse.json(resBody, { status: response.status });
    }

    // Otherwise, create a new room
    const response = await fetch(`${BACKEND_URL}/api/admin/rooms`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body,
    });
    const resBody = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(resBody, { status: response.status });
  } catch (error) {
    console.error('[Admin rooms proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
