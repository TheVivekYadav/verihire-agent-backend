import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET() {
  const { getToken } = await auth();

  const token = await getToken();
  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const body = await response
        .json()
        .catch(() => ({ error: 'Failed to parse response from backend' }));
      return NextResponse.json(body, { status: response.status });
    }

    const profile = await response.json();
    return NextResponse.json(profile);
  } catch (error) {
    console.error('Error fetching profile from backend:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const body = await req.json();
    const response = await fetch(`${BACKEND_URL}/api/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({ error: 'Bad response from backend' }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
