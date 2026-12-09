// src/services/bookingService.ts
import type { CartItem } from '../types/cart';
import {
  ConfirmedBooking,
  PaymentStatus,
  BookingCoordinates,
  ADDRESS_PENDING_PLACEHOLDER,
  PHONE_PENDING_PLACEHOLDER,
  AvailableDate,
  mapDbBookingStatus,
} from '../types/booking';
import type { BookingWithAddOns, DbBookingRescheduleRequest, DbBookingVenue } from '../types/database';
import type { ProviderLocationData } from './databaseService';
import { getMyBookings } from './databaseService';
import { formatTime12, formatShortDate, formatDurationMinutes } from '../utils/dateUtils';
import { mapDbPaymentStatus } from '../features/bookings/paymentStatus';
import { toPence } from '../features/cart/platformFee';


export interface DepositPolicy {
  type: 'percentage' | 'fixed';
  amount: number;
}

export interface ServiceBookingData {
  selectedDate: string;
  selectedTime: string;
  notes: string;
  isDepositOnly?: boolean;
  depositPolicy?: DepositPolicy;
}

export interface PaymentInfo {
  method: 'card' | 'paypal' | 'apple' | 'google';
  amount: number;
  isDeposit: boolean;
  depositPercentage?: number;
}

export const DEPOSIT_PERCENTAGE = 20; // 20% deposit

/**
 * The deposit in whole pence, rounded exactly like prepare_checkout's
 * LEAST(subtotal, round(subtotal * pct / 100, 2)): half a penny rounds up.
 * Working in floating-point pounds doesn't: 25% of £34.30 is 857.4999…p in
 * binary, which rounded down to £8.57 while the card was charged £8.58, and
 * checkout then reported a price change that never happened.
 */
export function calculateDepositPence(totalPence: number, policy: DepositPolicy): number {
  if (totalPence <= 0) return 0;
  if (policy.type === 'fixed') return Math.min(toPence(policy.amount), totalPence);
  // pence × percentage is the deposit in hundredths of a penny. Snap off the
  // float noise first (33.3 has no exact binary form), then round half up.
  const hundredths = Math.round(totalPence * policy.amount * 1e6) / 1e6;
  return Math.min(totalPence, Math.floor((hundredths + 50) / 100));
}

export class BookingService {
  /**
   * Calculate deposit amount.
   * Accepts either a legacy percentage number (default 20) or a DepositPolicy object.
   * For 'fixed' type, the deposit is the fixed amount (capped at totalAmount).
   * For 'percentage' type, the deposit is that percentage of totalAmount.
   */
  static calculateDeposit(totalAmount: number, policyOrPercentage: DepositPolicy | number = DEPOSIT_PERCENTAGE): number {
    const policy: DepositPolicy = typeof policyOrPercentage === 'number'
      ? { type: 'percentage', amount: policyOrPercentage }
      : policyOrPercentage;
    return calculateDepositPence(toPence(totalAmount), policy) / 100;
  }

  /**
   * Calculate remaining balance after deposit
   */
  static calculateRemainingBalance(totalAmount: number, policyOrPercentage: DepositPolicy | number = DEPOSIT_PERCENTAGE): number {
    const deposit = this.calculateDeposit(totalAmount, policyOrPercentage);
    return (toPence(totalAmount) - toPence(deposit)) / 100;
  }

  /**
   * Get payment summary
   */
  static getPaymentSummary(
    totalAmount: number,
    isDeposit: boolean,
    depositPercentage: number = 20
  ): {
    amountDue: number;
    remainingBalance: number;
    depositAmount: number;
    paymentType: 'full' | 'deposit';
  } {
    if (isDeposit) {
      const depositAmount = this.calculateDeposit(totalAmount, depositPercentage);
      return {
        amountDue: depositAmount,
        remainingBalance: this.calculateRemainingBalance(totalAmount, depositPercentage),
        depositAmount,
        paymentType: 'deposit',
      };
    }

    return {
      amountDue: totalAmount,
      remainingBalance: 0,
      depositAmount: 0,
      paymentType: 'full',
    };
  }

  /**
   * Format booking summary for confirmation
   */
  static formatBookingSummary(
    cartItems: CartItem[],
    bookings: Record<string, ServiceBookingData>
  ): string {
    const summary = cartItems.map(item => {
      const booking = bookings[item.id];
      
      if (!booking) {
        return `• ${item.serviceName} - Not scheduled`;
      }
      
      const date = formatShortDate(booking.selectedDate);

      return `• ${item.serviceName} - ${date} at ${formatTime12(booking.selectedTime)}`;
    });

    return summary.join('\n');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Supabase-backed booking operations
// These are the single implementations — do NOT duplicate in BookingContext.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The provider's venue for a booking row, from whichever read produced it.
 *
 * A client reads client_bookings, whose three venue columns are null until
 * the address is released. A provider reads bookings with a
 * booking_venue_details embed (their own venue, always). The bookings table
 * itself has no venue columns (migration 20261108180000), so a plain
 * select('*') gets neither and the venue is simply empty.
 */
export function readBookingVenue(db: Pick<BookingWithAddOns,
  'provider_address_snapshot' | 'provider_directions_snapshot' | 'provider_coordinates' | 'booking_venue_details'>,
): DbBookingVenue {
  const e = db.booking_venue_details;
  // booking_id is that table's primary key, so PostgREST returns one object,
  // but handle an array too rather than guess (see booking_client_addresses).
  const embedded = Array.isArray(e) ? e[0] : e;
  return {
    address: db.provider_address_snapshot ?? embedded?.address ?? null,
    directions: db.provider_directions_snapshot ?? embedded?.directions ?? null,
    coordinates: db.provider_coordinates ?? embedded?.coordinates ?? null,
  };
}

/**
 * Map a Supabase BookingWithAddOns row → ConfirmedBooking shape for local display.
 * This is the SINGLE SOURCE OF TRUTH for the DB→local mapping.
 * Screens and contexts import this from here, never redefine it.
 */
export const mapDbBookingToConfirmed = (db: BookingWithAddOns): ConfirmedBooking => {
  const toDisplayTime = (t: string): string => formatTime12(t);
  const venue = readBookingVenue(db);


  const startTime = toDisplayTime(db.booking_time);
  const endTime   = toDisplayTime((db as any).end_time ?? db.booking_time);

  // Compute duration string from start/end minutes
  const toMin = (t: string | null | undefined): number => {
    if (!t) return 0;
    const clean = t.trim().toUpperCase();
    const isPM = clean.includes('PM');
    const isAM = clean.includes('AM');
    const part  = clean.replace(/[AP]M/i, '').trim();
    const [hs, ms] = part.split(':');
    let h = parseInt(hs || '0', 10);
    const m = parseInt(ms || '0', 10);
    if (isAM && h === 12) h = 0;
    if (isPM && h !== 12) h += 12;
    return h * 60 + m;
  };
  // Formatted through the shared helper, not inline: the provider screens
  // recover a length for legacy bookings written with no end_time and format
  // it the same way, so a recovered duration has to be indistinguishable from
  // a stored one. Two copies of this arithmetic is how they drift apart.
  const diffMin = toMin(endTime) - toMin(startTime);
  const durationStr = formatDurationMinutes(diffMin);

  return {
    id: db.id,
    cartItemId: db.id,
    bookingRef: db.booking_ref ?? undefined,
    serviceId: db.service_id ?? undefined,
    providerName: db.provider_name_snapshot,
    providerImage: db.provider_logo_snapshot ?? null,
    providerService: db.service_category_snapshot ?? '',
    serviceName: db.service_name_snapshot,
    serviceDescription: '',
    price: db.base_price,
    duration: durationStr,
    quantity: 1,
    bookingDate: db.booking_date,
    bookingTime: startTime,
    endTime,
    status: mapDbBookingStatus(db.status),
    address: venue.address ?? '',
    howToGetThere: venue.directions ?? undefined,
    // Coordinates are stored as { lat, lng }, but the whole app reads
    // coordinates.latitude/.longitude — normalize both shapes so the map
    // marker works after a DB reload (and only once the address-release view
    // returns non-null coordinates).
    coordinates: (() => {
      const c = venue.coordinates as any;
      if (!c) return null as unknown as BookingCoordinates;
      const latitude = c.latitude ?? c.lat;
      const longitude = c.longitude ?? c.lng;
      return latitude != null && longitude != null
        ? ({ latitude: Number(latitude), longitude: Number(longitude) } as BookingCoordinates)
        : (null as unknown as BookingCoordinates);
    })(),
    phone: db.provider_phone_snapshot ?? '',
    customerName: db.customer_name ?? '',
    customerEmail: db.customer_email ?? '',
    customerPhone: db.customer_phone ?? '',
    notes: db.notes ?? undefined,
    bookingInstructions: db.booking_instructions ?? undefined,
    isEmergencyRequest: db.is_emergency_request ?? false,
    policyAcceptedAt: db.policy_accepted_at ?? undefined,
    policySnapshot: (db.policy_snapshot as Record<string, unknown>) ?? undefined,
    // Two shapes, one field.
    //
    // Since 20260827161000 was applied (2026-08-27) the SECOND branch is the
    // live one: the address moved into booking_client_addresses, an RLS-gated
    // row a provider cannot read before accepting, and bookings.client_address
    // is a write-only funnel that is always NULL at rest.
    //
    // The first branch is kept for the client_bookings view, which still
    // exposes the address as a plain `client_address` column (sourced from the
    // gated table via a join), and for any read that has not been moved to the
    // embed. It costs nothing and reading it wrongly is the difference between
    // an address and an empty field, not an error — which is exactly why the
    // reader assertions in clientAddressGating.test.ts are not optional.
    clientAddress:
      (db as any).client_address ??
      (() => {
        // booking_id is that table's PRIMARY KEY so PostgREST returns one
        // object, but a to-one embed is indistinguishable from to-many by the
        // foreign key alone — handle both rather than guess. Guessing wrong
        // reads as "no address given" and sends a mobile provider nowhere.
        const e = (db as any).booking_client_addresses;
        if (!e) return undefined;
        return (Array.isArray(e) ? e[0]?.address : e.address) ?? undefined;
      })(),
    providerBusinessType: (db as any).provider_business_type ?? undefined,
    addressReleasedAt: db.address_released_at ?? undefined,
    // Undefined rather than null on both counts: absent (migration
    // 20260827154500 not applied / column not selected) and never-marked are
    // the same thing to every caller — see canDisputeNoShow.
    noShowMarkedAt: db.no_show_marked_at ?? undefined,
    noShowDisputedAt: db.no_show_disputed_at ?? undefined,
    noShowDisputeReason: db.no_show_dispute_reason ?? undefined,
    // numeric columns arrive as strings from PostgREST; Number() both.
    refundedAmount: db.refunded_amount != null ? Number(db.refunded_amount) : undefined,
    promoDiscount: db.promo_discount != null ? Number(db.promo_discount) : undefined,
    loyaltyDiscount: db.loyalty_discount != null ? Number(db.loyalty_discount) : undefined,
    policyRetainedAmount: db.policy_retained_amount != null ? Number(db.policy_retained_amount) : undefined,
    lateRescheduleFrom: db.late_reschedule_from ?? undefined,
    lateRescheduleRuleApplies: db.late_reschedule_rule_applies ?? undefined,
    refundRequestWindowApplies: db.refund_request_window_applies ?? undefined,
    cancelledBy: db.cancelled_by ?? undefined,
    declinedAt: db.declined_at ?? undefined,
    providerId: (db as any).provider_id ?? undefined,
    clientUserId: (db as any).user_id ?? undefined,
    addOns: (db.add_ons ?? []).map((a: any, idx: number) => ({
      id: idx,
      name: a.name_snapshot,
      price: a.price_snapshot,
    })),
    paymentType: db.payment_type as 'full' | 'deposit',
    amountPaid: db.amount_paid,
    depositAmount: db.deposit_amount ?? 0,
    remainingBalance: db.remaining_balance ?? 0,
    serviceCharge: db.service_charge ?? 2.99,
    paymentStatus: mapDbPaymentStatus(db.payment_status),
    paymentMethod: (db as any).payment_method ?? undefined,
    cardBrand: db.card_brand ?? undefined,
    cardLast4: db.card_last4 ?? undefined,
    groupBookingId: db.group_booking_id ?? undefined,
    isGroupBooking: db.is_group_booking ?? undefined,
    groupBookingCount: db.group_booking_count ?? undefined,
    createdAt: db.created_at ?? new Date().toISOString(),
    updatedAt: db.updated_at ?? new Date().toISOString(),
  };
};

/**
 * Overlay reschedule state from a booking_reschedule_requests row onto a booking.
 *
 * mapDbBookingToConfirmed cannot do this — the state lives in a different table —
 * so it is applied separately during hydration. Without it, isPendingReschedule
 * and rescheduleRequest exist only in AsyncStorage, making an in-flight
 * reschedule invisible on another device.
 *
 * `row` of null/undefined means "no open request", which clears the pending flag.
 */
export function applyRescheduleRequestRow(
  b: ConfirmedBooking,
  row: DbBookingRescheduleRequest | null | undefined
): ConfirmedBooking {
  // lastRescheduledAt drives the 24h re-request cooldown and has NO DB column,
  // so it is app-only state that must survive hydration in every branch.
  const lastRescheduledAt = b.rescheduleRequest?.lastRescheduledAt;

  if (!row) {
    if (!b.isPendingReschedule && !b.rescheduleRequest) return b;
    return {
      ...b,
      isPendingReschedule: false,
      rescheduleRequest: {
        ...(b.rescheduleRequest?.originalDate ? { originalDate: b.rescheduleRequest.originalDate } : {}),
        ...(b.rescheduleRequest?.originalTime ? { originalTime: b.rescheduleRequest.originalTime } : {}),
        ...(b.rescheduleRequest?.rescheduleCount != null
          ? { rescheduleCount: b.rescheduleRequest.rescheduleCount }
          : {}),
        ...(lastRescheduledAt ? { lastRescheduledAt } : {}),
      },
    };
  }

  const responded = row.status === 'provider_responded' && !!row.provider_available_slots;

  return {
    ...b,
    isPendingReschedule: true,
    rescheduleRequest: {
      originalDate: row.original_date,
      originalTime: row.original_time,
      ...(row.requested_dates ? { requestedDates: row.requested_dates } : {}),
      ...(row.requested_times ? { requestedTimes: row.requested_times } : {}),
      requestedAt: row.created_at,
      requestedBy: row.requested_by,
      cancelIfDeclined: row.cancel_if_declined === true,
      ...(row.response_note ? { providerNote: row.response_note } : {}),
      ...(responded
        ? {
            providerAvailableDates: row.provider_available_slots as AvailableDate[],
            providerRespondedAt: row.updated_at,
          }
        : {}),
      rescheduleCount: row.reschedule_count,
      ...(lastRescheduledAt ? { lastRescheduledAt } : {}),
      ...(row.group_reschedule_batch_id ? { groupRescheduleBatchId: row.group_reschedule_batch_id } : {}),
    },
  };
}

/**
 * Fetch all bookings for the current authenticated user from Supabase,
 * mapped to the local ConfirmedBooking shape.
 * Throws on network / DB error so callers can handle loading state.
 */
export async function fetchBookingsFromSupabase(userId: string): Promise<ConfirmedBooking[]> {
  // userId is accepted for interface clarity but getMyBookings() uses the
  // session internally — keep consistent with the rest of the service layer.
  void userId;
  const rows = await getMyBookings();
  return rows.map(mapDbBookingToConfirmed);
}

// cancelBookingInSupabase() and rescheduleBookingInSupabase() were removed
// here (2026-08-20) — both were 100% dead (zero callers anywhere in the
// app) and both wrapped an enforcement gap: cancelBookingInSupabase called
// updateBookingStatus(id, 'cancelled'), which the live
// provider_update_booking_status() RPC now rejects outright ("Use
// provider_cancel_own_booking() to cancel a booking" — see
// supabase/migrations/20260817105507_fix_client_reliability_tracking.sql),
// and rescheduleBookingInSupabase called databaseService.ts's
// updateBookingDateTime(), a raw .update() on booking_date/booking_time/
// end_time with none of the reschedule-request approval flow, reschedule-
// count limit, or notice-window checks the real path
// (requestRescheduleOwnBooking / confirmRescheduleOwnBooking) enforces —
// and bookings' RLS has no WITH CHECK clause to catch it at the DB layer
// either. Real cancellation goes through BookingContext's cancelBooking()
// (cancelOwnBooking/providerCancelOwnBooking); real reschedule goes through
// the request/confirm RPC pair. updateBookingDateTime() itself was removed
// from databaseService.ts in the same pass for the same reason.
