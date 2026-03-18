import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string; repo: string }> }
) {
  const { getToken } = await auth();
  const token = await getToken();

  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const { username, repo } = await params;

  try {
    const response = await fetch(
      `${BACKEND_URL}/api/github/analyze/${encodeURIComponent(username)}/${encodeURIComponent(repo)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[GitHub Analyze proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
