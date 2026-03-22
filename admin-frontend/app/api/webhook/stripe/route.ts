import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get('Stripe-Signature') as string;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return new NextResponse(`Webhook Error: ${errorMessage}`, { status: 400 });
  }

  const session = event.data.object as Stripe.Checkout.Session;

  if (event.type === 'checkout.session.completed') {
    const userId = session.metadata?.userId;
    const customerEmail = session.customer_details?.email;

    if (userId && customerEmail) {
      const agentSecret = process.env.AGENT_SECRET;
      if (!agentSecret) {
        console.error('[Stripe Webhook] AGENT_SECRET is not configured');
        return new NextResponse('Server configuration error', { status: 500 });
      }

      try {
        const response = await fetch(`${BACKEND_URL}/api/profile/subscription`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-agent-secret': agentSecret,
          },
          body: JSON.stringify({ userId, email: customerEmail, isPaid: true }),
        });

        if (!response.ok) {
          console.error('[Stripe Webhook] Backend subscription update failed:', response.status);
          return new NextResponse('Backend Error', { status: 500 });
        }

        console.log(`User ${userId} marked as paid.`);
      } catch (error) {
        console.error('[Stripe Webhook] Error calling backend:', error);
        return new NextResponse('Internal Error', { status: 500 });
      }
    }
  }

  return new NextResponse(null, { status: 200 });
}
