import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { getToken } = await auth();
    const token = await getToken();

    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('[Frontend] Error fetching agent:', error);
    return NextResponse.json(
      { error: 'Unable to reach the backend server. Please check that it is running.' },
      { status: 503 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { getToken } = await auth();
    const token = await getToken();
    const body = await request.json();

    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      method: 'PUT',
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

    return NextResponse.json(data);
  } catch (error) {
    console.error('[Frontend] Error updating agent:', error);
    return NextResponse.json(
      { error: 'Unable to reach the backend server. Please check that it is running.' },
      { status: 503 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  try {
    const { agentId } = await params;
    const { getToken } = await auth();
    const token = await getToken();

    const response = await fetch(`${BACKEND_URL}/api/admin/agents/${agentId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('[Frontend] Error deleting agent:', error);
    return NextResponse.json(
      { error: 'Unable to reach the backend server. Please check that it is running.' },
      { status: 503 }
    );
  }
}
