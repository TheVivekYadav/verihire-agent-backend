import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  const { sessionId } = await params;

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/sessions/${sessionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Admin session detail proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: RouteContext) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  const { sessionId } = await params;

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/sessions/${sessionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Admin session delete proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
