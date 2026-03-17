import { NextResponse } from 'next/server';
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
            const body = await response.json().catch(() => ({ error: 'Failed to parse response from backend' }));
            return NextResponse.json(body, { status: response.status });
        }

        const profile = await response.json();
        return NextResponse.json(profile);
    } catch (error) {
        console.error('Error fetching profile from backend:', error);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
