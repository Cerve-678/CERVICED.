import { webcrypto } from 'crypto';
import { isManageLinkKey, manageBookingUrl, manageLinkKey } from './manageLink.ts';
import { manageBookingCancel, manageLinkStillOpen, providerNoticeHours } from './manageBookingState.ts';

// jest's environment may not expose Web Crypto; the edge runtime always does.
if (!(globalThis as { crypto?: { subtle?: unknown } }).crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

const SECRET = 'x'.repeat(48);
const BOOKING = '3f2a1c4e-0000-4000-8000-000000000001';
const OTHER = '3f2a1c4e-0000-4000-8000-000000000002';

describe('manage booking links', () => {
  it('opens only the booking it was made for', async () => {
    const key = await manageLinkKey(SECRET, BOOKING);
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await isManageLinkKey(SECRET, BOOKING, key)).toBe(true);
    expect(await isManageLinkKey(SECRET, OTHER, key)).toBe(false);
    expect(await isManageLinkKey('y'.repeat(48), BOOKING, key)).toBe(false);
  });

  it('refuses a missing, short or altered key', async () => {
    const key = await manageLinkKey(SECRET, BOOKING);
    expect(await isManageLinkKey(SECRET, BOOKING, undefined)).toBe(false);
    expect(await isManageLinkKey(SECRET, BOOKING, key.slice(0, 42))).toBe(false);
    expect(await isManageLinkKey(SECRET, BOOKING, `${key.slice(0, 42)}${key[42] === 'A' ? 'B' : 'A'}`)).toBe(false);
  });

  it('makes no link, and accepts none, when the secret is not set', async () => {
    expect(await manageBookingUrl(undefined, BOOKING)).toBeNull();
    expect(await manageBookingUrl('short', BOOKING)).toBeNull();
    expect(await isManageLinkKey(undefined, BOOKING, await manageLinkKey(SECRET, BOOKING))).toBe(false);
  });

  it('puts the booking and its key on the website', async () => {
    const url = await manageBookingUrl(SECRET, BOOKING);
    expect(url).toBe(`https://www.cerviced.co/booking/${BOOKING}?k=${await manageLinkKey(SECRET, BOOKING)}`);
  });

  it('stays open until the end of the appointment day', () => {
    expect(manageLinkStillOpen('2026-12-05', '2026-12-05')).toBe(true);
    expect(manageLinkStillOpen('2026-12-05', '2026-12-04')).toBe(true);
    expect(manageLinkStillOpen('2026-12-05', '2026-12-06')).toBe(false);
  });
});

describe('what the booking page offers', () => {
  const HOUR = 3_600_000;
  const now = Date.UTC(2026, 11, 1, 12);
  const base = {
    status: 'confirmed', payment_status: 'fully_paid', deposit_amount: 0,
    late_reschedule_from: null, policy_snapshot: null, late_cancel_fee_pence: null,
  };

  it('cancels a confirmed booking before it starts, outside the window', () => {
    expect(manageBookingCancel(base, { noticeHours: 24, appointmentMs: now + 48 * HOUR, nowMs: now }))
      .toEqual({ action: 'cancel', isPastWindow: false, policyApplies: false, noticeHours: 24, depositNonRefundable: false, lateCancelFeePence: null });
  });

  it('warns inside the notice window', () => {
    const state = manageBookingCancel(base, { noticeHours: 24, appointmentMs: now + 5 * HOUR, nowMs: now });
    expect(state.isPastWindow).toBe(true);
    expect(state.policyApplies).toBe(true);
  });

  it('keeps the policy on a booking moved after its window started', () => {
    const state = manageBookingCancel({ ...base, late_reschedule_from: '2026-11-30' }, { noticeHours: 24, appointmentMs: now + 72 * HOUR, nowMs: now });
    expect(state.isPastWindow).toBe(false);
    expect(state.policyApplies).toBe(true);
  });

  it('offers nothing once it has started, as the app does', () => {
    expect(manageBookingCancel(base, { noticeHours: 24, appointmentMs: now - HOUR, nowMs: now }).action).toBeNull();
    expect(manageBookingCancel({ ...base, status: 'cancelled' }, { noticeHours: 24, appointmentMs: now + 48 * HOUR, nowMs: now }).action).toBeNull();
  });

  it('does not withdraw a request once its time has passed', () => {
    expect(manageBookingCancel({ ...base, status: 'pending' }, { noticeHours: 24, appointmentMs: now - HOUR, nowMs: now }).action).toBeNull();
  });

  it('withdraws a request, which no policy applies to', () => {
    const state = manageBookingCancel({ ...base, status: 'pending', payment_status: 'authorised' }, { noticeHours: 24, appointmentMs: now + HOUR, nowMs: now });
    expect(state.action).toBe('withdraw');
    expect(state.policyApplies).toBe(false);
  });

  it('reads a non-refundable deposit and the late-cancel top-up from the booking', () => {
    const state = manageBookingCancel(
      { ...base, payment_status: 'deposit_paid', deposit_amount: '20', policy_snapshot: { depositNonRefundable: true }, late_cancel_fee_pence: 1500 },
      { noticeHours: 24, appointmentMs: now + 5 * HOUR, nowMs: now },
    );
    expect(state.depositNonRefundable).toBe(true);
    expect(state.lateCancelFeePence).toBe(1500);
  });

  it('reads the notice window the way the database does', () => {
    expect(providerNoticeHours(48, { cancelNotice: '24h' })).toBe(48);
    expect(providerNoticeHours(null, { cancelNotice: '72h' })).toBe(72);
    expect(providerNoticeHours(0, null)).toBe(0);
  });
});
