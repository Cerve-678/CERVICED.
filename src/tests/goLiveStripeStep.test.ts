import { buildGoLiveSteps, type GoLiveStatus } from '../features/providers/goLiveStatus';

/**
 * The Stripe go-live step is BLOCKING but conditional: it exists only when
 * `stripeSet` is present (the feature flag decides that upstream, in
 * deriveStripeGoLiveField). These tests pin the step-emission contract that
 * keeps the checklist honest against the server gate — the whole reason
 * goLiveStatus.ts warns "never add a blocking step the server doesn't gate on".
 */

const base: GoLiveStatus = {
  scheduleSet: true,
  servicesSet: true,
  addressSet: true,
  profileCompleteSet: true,
  policiesSet: true,
  paymentSet: true,
  brandingSet: true,
  isLive: false,
};

const stripeStep = (status: GoLiveStatus) =>
  buildGoLiveSteps(status).find(step => step.key === 'stripe');

describe('go-live Stripe step', () => {
  it('is absent when stripeSet is undefined (feature off)', () => {
    // Byte-for-byte the pre-Stripe checklist: six blocking steps, no stripe.
    const steps = buildGoLiveSteps({ ...base, stripeSet: undefined });
    expect(stripeStep({ ...base, stripeSet: undefined })).toBeUndefined();
    expect(steps.filter(s => s.blocking)).toHaveLength(6);
  });

  it('adds a blocking Stripe row beside the deposit row when the feature is on', () => {
    const steps = buildGoLiveSteps({ ...base, stripeSet: false });
    const step = stripeStep({ ...base, stripeSet: false });
    expect(step?.blocking).toBe(true);
    expect(step?.done).toBe(false);
    expect(steps.find(s => s.key === 'payment')?.blocking).toBe(true);
    // Seven blocking steps: Stripe and the deposit choice are separate rows.
    expect(steps.filter(s => s.blocking)).toHaveLength(7);
  });

  it('ticks Stripe and the deposit choice separately', () => {
    const steps = buildGoLiveSteps({ ...base, stripeSet: true, paymentSet: false });
    expect(steps.find(s => s.key === 'stripe')?.done).toBe(true);
    expect(steps.find(s => s.key === 'payment')?.done).toBe(false);
  });

  it('sits after policies, with the deposit row straight after it', () => {
    const keys = buildGoLiveSteps({
      ...base,
      stripeSet: false,
      portfolioSet: false,
      termsSet: false,
    }).map(s => s.key);
    expect(keys.indexOf('stripe')).toBe(keys.indexOf('policies') + 1);
    expect(keys.indexOf('payment')).toBe(keys.indexOf('stripe') + 1);
  });
});
