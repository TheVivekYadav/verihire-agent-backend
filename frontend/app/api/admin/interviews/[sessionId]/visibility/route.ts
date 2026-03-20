import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const { sessionId } = await params;
    const body = await req.text();
    const response = await fetch(
      `${BACKEND_URL}/api/admin/interviews/${sessionId}/visibility`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body,
      }
    );
    const data = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('[Admin interview visibility proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
