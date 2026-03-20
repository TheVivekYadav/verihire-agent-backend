import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function GET() {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) return new NextResponse('Unauthorized', { status: 401 });

  try {
    const response = await fetch(`${BACKEND_URL}/api/profile/completeness`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => ({ error: 'Bad response' }));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Error fetching profile completeness:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
