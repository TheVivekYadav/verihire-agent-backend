import { Router } from 'express';
import { authService } from '../services/auth.service';

const router = Router();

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
