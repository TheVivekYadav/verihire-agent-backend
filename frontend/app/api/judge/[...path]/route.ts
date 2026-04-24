import { NextRequest, NextResponse } from 'next/server';

const JUDGE0_URL   = process.env.JUDGE0_URL   ?? 'http://judge0-server:2358';
const JUDGE0_TOKEN = process.env.JUDGE0_AUTH_TOKEN ?? 'verihire-judge0-secret';

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: pathSegments } = await params;
  const path  = pathSegments.join('/');
  const url   = `${JUDGE0_URL}/${path}${req.nextUrl.search}`;

  const headers: Record<string, string> = {
    'X-Auth-Token': JUDGE0_TOKEN,
    'Content-Type': 'application/json',
  };

  const body = req.method !== 'GET' && req.method !== 'HEAD'
    ? await req.text()
    : undefined;

  const upstream = await fetch(url, {
    method:  req.method,
    headers,
    body,
  });

  const data = await upstream.text();
  return new NextResponse(data, {
    status:  upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };

