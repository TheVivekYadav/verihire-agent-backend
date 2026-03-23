import { Router } from 'express';
import Stripe from 'stripe';
import { getMongoDB } from '../config/mongodb';
import { requireAuth } from '../middleware/auth';
import { authService } from '../services/auth.service';

const router = Router();

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

const CREDIT_PACKS: Record<string, { priceId?: string; credits: number }> = {
  small: {
    priceId: process.env.STRIPE_PRICE_ID_SMALL,
    credits: Number(process.env.CREDITS_PACK_SMALL ?? 10),
  },
  medium: {
    priceId: process.env.STRIPE_PRICE_ID_MEDIUM,
    credits: Number(process.env.CREDITS_PACK_MEDIUM ?? 50),
  },
  large: {
    priceId: process.env.STRIPE_PRICE_ID_LARGE,
    credits: Number(process.env.CREDITS_PACK_LARGE ?? 200),
  },
};

function getFrontendOrigin() {
  return (process.env.FRONTEND_URL?.split(',')[0] || 'http://localhost:3000').replace(/\/$/, '');
}

/**
 * POST /api/billing/create-checkout-session
 * Body: { pack?: 'small' | 'medium' | 'large' }
 */
router.post('/create-checkout-session', requireAuth, async (req, res) => {
  try {
    if (!stripe) {
      return res.status(500).json({ error: 'Stripe is not configured' });
    }

    const userId = req.auth?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const requestedPack = String(req.body?.pack || 'small').toLowerCase();
    const pack = CREDIT_PACKS[requestedPack];
    if (!pack || !pack.priceId) {
      return res.status(400).json({ error: 'Invalid or unavailable credit pack' });
    }

    const origin = getFrontendOrigin();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price: pack.priceId, quantity: 1 }],
      success_url: `${origin}/?billing=success`,
      cancel_url: `${origin}/?billing=cancel`,
      client_reference_id: userId,
      metadata: {
        userId,
        pack: requestedPack,
        credits: String(pack.credits),
      },
    });

    if (!session.url) {
      return res.status(500).json({ error: 'Checkout URL not generated' });
    }

    res.json({ url: session.url });
  } catch (error: any) {
    console.error('[Billing] create-checkout-session failed:', error);
    res.status(500).json({ error: error?.message || 'Internal server error' });
  }
});

/**
 * POST /api/billing/stripe-webhook
 * Stripe webhook endpoint for successful payment credit top-up.
 */
router.post('/stripe-webhook', async (req, res) => {
  try {
    if (!stripe || !stripeWebhookSecret) {
      return res.status(500).json({ error: 'Stripe webhook is not configured' });
    }

    const signature = req.headers['stripe-signature'];
    if (!signature || Array.isArray(signature)) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    const rawBody = (req as any).rawBody as Buffer | undefined;
    if (!rawBody) {
      return res.status(400).json({ error: 'Missing raw request body for webhook verification' });
    }

    const event = stripe.webhooks.constructEvent(rawBody, signature, stripeWebhookSecret);

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === 'paid') {
        const eventId = event.id;
        const db = getMongoDB();

        if (db) {
          const already = await db.collection('billing_webhook_events').findOne({ eventId });
          if (already) {
            return res.json({ ok: true, duplicate: true });
          }
          await db.collection('billing_webhook_events').insertOne({ eventId, createdAt: new Date() });
        }

        const userId =
          session.client_reference_id ||
          session.metadata?.userId ||
          session.metadata?.user_id;

        if (!userId) {
          return res.status(400).json({ error: 'No userId in checkout session metadata' });
        }

        const metadataCredits = Number(session.metadata?.credits || 0);
        const creditsToAdd = Number.isFinite(metadataCredits) && metadataCredits > 0
          ? Math.floor(metadataCredits)
          : Number(process.env.CREDITS_PER_PURCHASE || 10);

        await authService.addInterviewCredits(userId, creditsToAdd);
      }
    }

    res.json({ ok: true });
  } catch (error: any) {
    console.error('[Billing] stripe-webhook failed:', error);
    res.status(400).json({ error: error?.message || 'Webhook processing failed' });
  }
});

function extractUserId(payload: any): string | undefined {
  return (
    payload?.data?.userId ||
    payload?.data?.user_id ||
    payload?.data?.customer?.userId ||
    payload?.data?.customer?.user_id ||
    payload?.data?.metadata?.userId ||
    payload?.data?.metadata?.user_id ||
    payload?.userId ||
    payload?.user_id
  );
}

function extractCredits(payload: any): number | undefined {
  const candidates = [
    payload?.data?.metadata?.credits,
    payload?.data?.credits,
    payload?.metadata?.credits,
    payload?.credits,
  ];

  for (const value of candidates) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }

  return undefined;
}

/**
 * POST /api/billing/clerk-webhook
 * Webhook endpoint to top-up interview credits after successful payment.
 *
 * Configure Clerk (or your payment automation) to call this endpoint and send:
 * - event type in payload.type
 * - userId in payload.data.userId (or metadata)
 * - optional credits in payload.data.metadata.credits
 *
 * Security: set CLERK_BILLING_WEBHOOK_SECRET and send it as x-billing-secret header.
 */
router.post('/clerk-webhook', async (req, res) => {
  try {
    const expectedSecret = process.env.CLERK_BILLING_WEBHOOK_SECRET;
    if (expectedSecret) {
      const actualSecret = req.headers['x-billing-secret'];
      if (!actualSecret || actualSecret !== expectedSecret) {
        return res.status(401).json({ error: 'Unauthorized webhook request' });
      }
    }

    const payload = req.body as any;
    const eventType = String(payload?.type || payload?.event || '').toLowerCase();

    const successEvents = (process.env.CLERK_BILLING_SUCCESS_EVENTS ||
      'payment.succeeded,checkout.completed,subscription.active,subscription.created')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    if (!successEvents.some((e) => eventType.includes(e))) {
      return res.status(200).json({ ok: true, ignored: true, reason: 'event not configured for credit top-up' });
    }

    const userId = extractUserId(payload);
    if (!userId) {
      return res.status(400).json({ error: 'Unable to resolve userId from webhook payload' });
    }

    const defaultCredits = Number(process.env.CREDITS_PER_PURCHASE || 10);
    const creditsToAdd = extractCredits(payload) ?? (Number.isFinite(defaultCredits) ? Math.max(1, Math.floor(defaultCredits)) : 10);

    const result = await authService.addInterviewCredits(userId, creditsToAdd);

    res.json({
      ok: true,
      userId,
      creditsAdded: creditsToAdd,
      totalCredits: result.credits,
    });
  } catch (error) {
    console.error('[Billing Webhook] Failed to process webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
