import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://core:8000';

export async function GET() {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {

    console.log('--- ADMIN STATS FETCHING FROM:', `${BACKEND_URL}/api/admin/stats`);
    const response = await fetch(`${BACKEND_URL}/api/admin/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Admin stats proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
