import type Stripe from 'npm:stripe@17.4.0';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.100.0';
import { chargeWasApproved } from './checkoutCharge.ts';
import { placeRequestHolds } from './requestCardHolds.ts';
import { reportError } from './reportError.ts';

// What the client paid with, in the app's own vocabulary
// (paymentPresentation.ts PAYMENT_METHOD_LABELS), so receipts and booking
// details stop defaulting to "Card" for PayPal or a wallet, plus the card's
// brand and last four digits for the receipt ("Visa •••• 4242"; never the
// full number). Best-effort: the booking is already paid and confirmed, so a
// failure here is only logged.
async function recordPaymentMethod(admin: SupabaseClient, stripe: Stripe, intent: Stripe.PaymentIntent) {
  try {
    const pm = typeof intent.payment_method === 'string'
      ? await stripe.paymentMethods.retrieve(intent.payment_method)
      : intent.payment_method;
    if (!pm) return;
    const wallet = pm.type === 'card' ? pm.card?.wallet?.type : undefined;
    const method = pm.type === 'paypal' ? 'paypal'
      : wallet === 'apple_pay' ? 'apple'
      : wallet === 'google_pay' ? 'google'
      : pm.type === 'card' ? 'card'
      : null;
    if (!method) return;
    const last4 = pm.type === 'card' ? pm.card?.last4 : undefined;
    const card = pm.type === 'card' && pm.card
      ? { card_brand: pm.card.brand ?? null, card_last4: last4 && /^[0-9]{4}$/.test(last4) ? last4 : null }
      : {};
    const { error } = await admin.from('bookings').update({ payment_method: method, ...card })
      .eq('payment_intent_id', intent.id).is('payment_method', null);
    if (error) throw error;
  } catch (err) {
    reportError(`[settleCheckout] could not record payment method for ${intent.id}: ${String(err)}`);
  }
}

// How a checkout that never became bookings ended, recorded once on the batch
// (checkout_batches.outcome) by record_checkout_outcome, which also tells the
// client unless nothing was ever taken. Best-effort: the money has already
// moved correctly, and a checkout left 'prepared' is picked up again by the
// reconcile-checkouts job, which records it then.
// 'declined' comes only from reconcile-checkouts: a refused attempt the
// client never saw, because the app had closed.
export type CheckoutOutcome = 'not_charged' | 'refunded' | 'abandoned' | 'declined';

async function recordOutcome(admin: SupabaseClient, batchId: string, outcome: CheckoutOutcome) {
  const { error } = await admin.rpc('record_checkout_outcome', {
    p_checkout_batch_id: batchId, p_outcome: outcome,
  });
  if (error) reportError(`[settleCheckout] could not record ${outcome} for ${batchId}: ${String(error.message ?? error)}`);
}

// A cancelled payment says something to the client only if the card had been
// approved: their bank may show it as pending. A declined or never-paid one
// was explained on the payment sheet or never started, except when the app
// had closed before the bank answered (reconcile-checkouts tells them then).
export async function outcomeOfCancelledIntent(stripe: Stripe, intentId: string): Promise<'not_charged' | 'abandoned'> {
  const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ['latest_charge'] });
  return chargeWasApproved(intent.latest_charge) ? 'not_charged' : 'abandoned';
}

// A request whose card hold is the sheet's own payment (a basket of requests
// only; plan_checkout_holds). That payment is never captured here:
// settleRequestHold takes it when the provider accepts.
async function readSheetHold(admin: SupabaseClient, batchId: string): Promise<string | null> {
  const { data, error } = await admin.from('request_card_holds').select('id')
    .eq('checkout_batch_id', batchId).eq('on_sheet', true).maybeSingle();
  if (error) throw error;
  return (data?.id as string | undefined) ?? null;
}

// Every other request's hold is placed once the checkout is booked. It never
// decides the checkout's own outcome: anything not placed now is retried by
// the settle-request-card-holds sweep.
async function placeHoldsQuietly(admin: SupabaseClient, stripe: Stripe, intent: Stripe.PaymentIntent) {
  try {
    await placeRequestHolds(admin, stripe, intent);
  } catch (err) {
    reportError(`[settleCheckout] request holds for ${intent.id} not all placed yet: ${String(err)}`);
  }
}

// Both the authenticated endpoint, signed webhooks and the reconcile-checkouts
// job converge here. Capture precedes booking confirmation; a paid checkout
// which loses its reservation is refunded. Requests are held, not charged:
// see requestCardHolds.ts.
export async function settleCheckout(admin: SupabaseClient, stripe: Stripe, intentId: string) {
  let intent = await stripe.paymentIntents.retrieve(intentId);
  const batchId = intent.metadata.checkout_batch_id;
  if (!batchId) throw new Error('Missing checkout metadata');
  const readBatch = async () => {
    const { data, error } = await admin.from('checkout_batches').select('*').eq('id', batchId).single();
    if (error) throw error;
    // The sheet's payment is for sheet_amount_pence once requests are held
    // separately; a checkout paid before that existed is for amount_due.
    const expectedPence = data.sheet_amount_pence ?? Math.round(Number(data.amount_due) * 100);
    if (data.payment_intent_id !== intent.id || data.user_id !== intent.metadata.user_id ||
        expectedPence !== intent.amount || data.currency !== intent.currency) {
      throw new Error('Payment does not match checkout');
    }
    return data;
  };
  let batch = await readBatch();
  if (intent.status === 'canceled') {
    // Cancelled before it could be settled (by an earlier run, or by Stripe
    // after an approval sat uncaptured).
    if (batch.status === 'prepared' || batch.status === 'expired') {
      await recordOutcome(admin, batchId, await outcomeOfCancelledIntent(stripe, intent.id));
    }
    return 'canceled';
  }
  const available = () => batch.status === 'prepared' && Date.parse(batch.expires_at) > Date.now();

  if (intent.status === 'requires_capture' && await readSheetHold(admin, batchId)) {
    if (batch.status !== 'finalised') {
      if (!available()) {
        await stripe.paymentIntents.cancel(intent.id, {}, { idempotencyKey: `checkout_cancel_${batchId}` });
        await recordOutcome(admin, batchId, 'not_charged');
        return 'canceled';
      }
      const { error } = await admin.rpc('finalize_checkout', {
        p_checkout_batch_id: batchId, p_payment_intent_id: intent.id,
      });
      if (error) {
        // A concurrent webhook may already have booked the same checkout.
        batch = await readBatch();
        if (batch.status !== 'finalised') throw error;
      } else {
        await recordPaymentMethod(admin, stripe, intent);
      }
    }
    await placeHoldsQuietly(admin, stripe, intent);
    return 'held';
  }

  if (batch.status === 'finalised' && intent.status === 'succeeded') {
    await placeHoldsQuietly(admin, stripe, intent);
    return 'succeeded';
  }
  if (intent.status === 'requires_capture') {
    if (!available()) {
      // Older deployments finalised before capture: finish those too.
      if (batch.status !== 'finalised') {
        await stripe.paymentIntents.cancel(intent.id, {}, { idempotencyKey: `checkout_cancel_${batchId}` });
        await recordOutcome(admin, batchId, 'not_charged');
        return 'canceled';
      }
    }
    intent = await stripe.paymentIntents.capture(intent.id, {}, { idempotencyKey: `checkout_capture_${batchId}` });
  }
  if (intent.status !== 'succeeded') throw new Error('Payment is not ready to finalise');
  if (intent.amount_received !== intent.amount) throw new Error('Incomplete capture');
  if (batch.status === 'finalised') {
    await placeHoldsQuietly(admin, stripe, intent);
    return 'succeeded';
  }
  if (available()) {
    const { error } = await admin.rpc('finalize_checkout', {
      p_checkout_batch_id: batchId, p_payment_intent_id: intent.id,
    });
    if (!error) {
      await recordPaymentMethod(admin, stripe, intent);
      await placeHoldsQuietly(admin, stripe, intent);
      return 'succeeded';
    }
    // A concurrent webhook may already have committed the same booking.
    batch = await readBatch();
    if (batch.status === 'finalised') {
      await placeHoldsQuietly(admin, stripe, intent);
      return 'succeeded';
    }
    if (available()) throw error;
  }
  await stripe.refunds.create({ payment_intent: intent.id,
    metadata: { checkout_batch_id: batchId, reason: 'reservation_unavailable' },
  }, { idempotencyKey: `checkout_refund_${batchId}` });
  await recordOutcome(admin, batchId, 'refunded');
  return 'refunded';
}
