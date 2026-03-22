import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export async function GET() {
  try {
    const { getToken } = await auth();
    const token = await getToken();

    const response = await fetch(`${BACKEND_URL}/api/admin/agents`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error || 'Failed to fetch agents' },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('[Frontend] Error fetching agents:', error);
    return NextResponse.json(
      { error: 'Unable to reach the backend server. Please check that it is running.' },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { getToken } = await auth();
    const token = await getToken();
    const body = await request.json();

    const response = await fetch(`${BACKEND_URL}/api/admin/agents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error('[Frontend] Error creating agent:', error);
    return NextResponse.json(
      { error: 'Unable to reach the backend server. Please check that it is running.' },
      { status: 503 }
    );
  }
}
