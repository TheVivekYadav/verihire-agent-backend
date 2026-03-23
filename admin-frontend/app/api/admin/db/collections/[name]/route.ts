import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://core:8000';

export async function GET(req: NextRequest, { params }: { params: { name: string } }) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const url = new URL(req.url);
    const qs = url.searchParams.toString();
    const response = await fetch(
      `${BACKEND_URL}/api/admin/db/collections/${encodeURIComponent(params.name)}${qs ? `?${qs}` : ''}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const body = await response.json().catch(() => ({ error: 'Bad response' }));
    return NextResponse.json(body, { status: response.status });
  } catch {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
