import { webcrypto } from 'crypto';
import { isManageLinkKey, manageBookingUrl, manageLinkKey } from './manageLink.ts';
import {
  isOfferedTime,
  manageBookingCancel,
  manageBookingReschedule,
  manageLinkStillOpen,
  movedEndTime,
  providerNoticeHours,
  replyWindowWords,
  toHhmm,
} from './manageBookingState.ts';
import type { ManageBookingRescheduleRequest } from './manageBookingState.ts';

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

describe('moving a booking from the booking page', () => {
  const ahead = { appointmentMs: Date.UTC(2026, 11, 20, 10), nowMs: Date.UTC(2026, 11, 8, 10) };
  const confirmed = { status: 'confirmed', group_booking_count: 1 };
  const request = (over: Partial<ManageBookingRescheduleRequest>): ManageBookingRescheduleRequest => ({
    status: 'pending',
    requested_by: 'user',
    requested_dates: null,
    requested_times: null,
    provider_available_slots: null,
    response_note: null,
    cancel_if_declined: false,
    group_reschedule_batch_id: null,
    ...over,
  });

  it('can be asked for when nothing is in progress', () => {
    expect(manageBookingReschedule(confirmed, null, ahead)).toEqual({ state: 'can_ask' });
  });

  it('is not offered for services booked together, an unconfirmed booking, or one that has started', () => {
    expect(manageBookingReschedule({ ...confirmed, group_booking_count: 2 }, null, ahead).state).toBe('unavailable');
    expect(manageBookingReschedule({ ...confirmed, status: 'pending' }, null, ahead).state).toBe('unavailable');
    expect(manageBookingReschedule(confirmed, null, { appointmentMs: 1, nowMs: 2 }).state).toBe('unavailable');
    expect(manageBookingReschedule(confirmed, request({ group_reschedule_batch_id: 'g' }), ahead).state).toBe('unavailable');
  });

  it('shows what was asked while the provider answers', () => {
    const state = manageBookingReschedule(
      confirmed,
      request({ requested_dates: ['2026-12-22'], requested_times: ['14:30'] }),
      ahead,
    );
    expect(state).toEqual({ state: 'asked', asked: [{ date: '2026-12-22', time: '14:30' }] });
  });

  it('offers the provider’s times, cleaned, with their note and what declining does', () => {
    const state = manageBookingReschedule(confirmed, request({
      status: 'provider_responded',
      requested_by: 'provider',
      provider_available_slots: [
        { date: '2026-12-22', times: ['2:30 PM', '16:00:00', 'soon'] },
        { date: 'not a date', times: ['10:00'] },
        { date: '2026-12-23', times: [] },
      ],
      response_note: '  Sorry, a training day  ',
      cancel_if_declined: true,
    }), ahead);
    expect(state).toEqual({
      state: 'offered',
      offered: [{ date: '2026-12-22', times: ['14:30', '16:00'] }],
      note: 'Sorry, a training day',
      byProvider: true,
      cancelIfDeclined: true,
    });
  });

  it('only accepts a pick that was offered', () => {
    const offered = [{ date: '2026-12-22', times: ['14:30'] }];
    expect(isOfferedTime(offered, '2026-12-22', '14:30')).toBe(true);
    expect(isOfferedTime(offered, '2026-12-22', '2:30 PM')).toBe(true);
    expect(isOfferedTime(offered, '2026-12-22', '15:00')).toBe(false);
    expect(isOfferedTime(offered, '2026-12-23', '14:30')).toBe(false);
  });

  it('keeps the booking’s length when it moves, and never runs past midnight', () => {
    expect(movedEndTime('10:00:00', '11:15:00', '14:30')).toBe('15:45');
    expect(movedEndTime('10:00:00', null, '14:30')).toBe('15:30');
    expect(movedEndTime('10:00:00', '11:15:00', '23:00')).toBeNull();
    expect(movedEndTime('10:00:00', '11:15:00', 'later')).toBeNull();
  });

  it('reads times in any of the shapes they arrive in', () => {
    expect(toHhmm('9:05')).toBe('09:05');
    expect(toHhmm('12:00 AM')).toBe('00:00');
    expect(toHhmm('12:30 pm')).toBe('12:30');
    expect(toHhmm('25:00')).toBeNull();
    expect(toHhmm(42)).toBeNull();
  });

  it('says the reply window in words, or not at all', () => {
    expect(replyWindowWords('00:45:00')).toBe('45 minutes');
    expect(replyWindowWords('02:00:00')).toBe('2 hours');
    expect(replyWindowWords('01:00:00')).toBe('1 hour');
    expect(replyWindowWords('1 day')).toBeNull();
    expect(replyWindowWords(null)).toBeNull();
  });
});
