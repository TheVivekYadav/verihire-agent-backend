/**
 * Catch-all API proxy
 *
 * Forwards every /api/<anything> request to the core backend, automatically
 * injecting the Clerk bearer token when the user is authenticated.
 *
 * Specific route files (connection-details, dashboard, interview-types) take
 * priority over this catch-all in Next.js App Router, so they are unaffected.
 *
 * Path mapping: /api/<path> → BACKEND_URL/api/<path>
 * Query string is preserved.
 * Content-Type is forwarded as-is (supports JSON and multipart/form-data).
 */
import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await params;
  const { getToken } = await auth();
  const token = await getToken();

  // Build the backend URL, preserving query string
  const url = new URL(req.url);
  const backendUrl = `${BACKEND_URL}/api/${path.join('/')}${url.search}`;

  // Build forwarded headers
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Preserve Content-Type so multipart/form-data boundaries are not lost
  const contentType = req.headers.get('content-type');
  if (contentType) {
    headers['Content-Type'] = contentType;
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';

  try {
    const response = await fetch(backendUrl, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // Required for streaming request bodies (e.g. file uploads)
      // @ts-expect-error – Node 18+ fetch accepts duplex
      duplex: hasBody ? 'half' : undefined,
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
      return NextResponse.json(body, { status: response.status });
    }
    // Non-JSON response — forward body as plain text
    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: { 'Content-Type': contentType || 'text/plain' },
    });
  } catch (error) {
    console.error(`[API proxy] ${req.method} /api/${path.join('/')}`, error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
