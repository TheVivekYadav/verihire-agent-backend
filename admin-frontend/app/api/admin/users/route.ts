import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

async function proxy(req: NextRequest, path: string): Promise<NextResponse> {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const url = new URL(req.url);
    const backendUrl = `${BACKEND_URL}/api/admin${path}${url.search}`;

    const isBodyMethod = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH';
    const body = isBodyMethod ? await req.text() : undefined;

    const response = await fetch(backendUrl, {
      method: req.method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(isBodyMethod ? { 'Content-Type': 'application/json' } : {}),
      },
      body,
    });

    const responseBody = await response
      .json()
      .catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(responseBody, { status: response.status });
  } catch (error) {
    console.error(`[Admin proxy error] ${path}`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return proxy(req, '/users');
}
