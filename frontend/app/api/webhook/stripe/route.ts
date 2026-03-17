import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { mergeUser, updateUserSubscription } from '@/lib/neo4j';
import { stripe } from '@/lib/stripe';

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
      try {
        // Ensure user exists (in case they paid without onboarding)
        await mergeUser(userId, customerEmail);
        // Update subscription status
        await updateUserSubscription(userId, true);
        console.log(`User ${userId} marked as paid.`);
      } catch (error) {
        console.error('Error updating user in Neo4j:', error);
        return new NextResponse('Database Error', { status: 500 });
      }
    }
  }

  return new NextResponse(null, { status: 200 });
}
