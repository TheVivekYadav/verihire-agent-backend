import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function POST(req: NextRequest) {
  const { getToken } = await auth();
  const token = await getToken();

  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    // Forward the multipart form data directly to the backend
    const formData = await req.formData();

    const response = await fetch(`${BACKEND_URL}/api/resume/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        // Do NOT set Content-Type; fetch will set it automatically with the correct boundary
      },
      body: formData,
    });

    const body = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(body, { status: response.status });
  } catch (error) {
    console.error('[Resume Upload proxy error]', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
