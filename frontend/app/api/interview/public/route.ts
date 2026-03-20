import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const response = await fetch(`${BACKEND_URL}/api/interview/public${url.search}`);
    const data = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('[Public interviews proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
