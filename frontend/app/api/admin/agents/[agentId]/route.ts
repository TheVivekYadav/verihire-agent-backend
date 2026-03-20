import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Admin agent proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const body = await req.text();
    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body,
    });
    const responseBody = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(responseBody, { status: response.status });
  } catch (error) {
    console.error('[Admin agent proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const responseBody = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(responseBody, { status: response.status });
  } catch (error) {
    console.error('[Admin agent proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
