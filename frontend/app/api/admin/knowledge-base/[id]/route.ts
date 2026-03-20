import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const response = await fetch(`${BACKEND_URL}/api/admin/knowledge-base/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const responseBody = await response
      .json()
      .catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(responseBody, { status: response.status });
  } catch (error) {
    console.error('[Admin knowledge-base entry proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
