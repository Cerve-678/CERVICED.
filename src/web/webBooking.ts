/**
 * Booking from a provider's web page (/@handle).
 *
 * The page opens the app's own BookingSheet, then a short web checkout in
 * place of the app's Cart: email code (WebAccountStep), then the policies
 * tick, payment and Booked (WebPaymentStep). One service
 * per booking, as in the app (MULTI_SERVICE_BOOKING_ENABLED is off there too).
 */
import type { BookingSheetProps, BookingSheetResult } from '../features/bookings/BookingSheet';
import type { ProviderProfileService } from '../features/providers/profileTypes';
import { formatLongDateNoYear, formatTime12Safe } from '../utils/dateUtils';

/** Book buttons on provider web pages. On since Stripe went live
 * (29 November 2026, docs/PAYMENTS_AND_LOGIC.md). A provider who hasn't set
 * up Stripe yet can't be paid for: the checkout says so at the payment step
 * (provider_payments_unavailable). */
export const WEB_BOOKING_ENABLED = true;

/** What the client picked in the booking sheet. */
export interface WebBookingChoice {
  service: ProviderProfileService;
  result: BookingSheetResult;
}

/** What the checkout shows of the booking. No prices: the sheet's Confirm
 * step showed them, and the amount to pay comes from the server once the
 * time is held, never from the page. */
export interface WebBookingSummary {
  serviceName: string;
  when: string;
  addOns: { id: string; name: string }[];
}

/** What the booking sheet reopens with after Change: the same add-ons, day,
 * time, notes, deposit choice and any out-of-hours acceptance for that time
 * (the sheet seeds the acceptance only from here, so leaving it out would
 * drop it). The sheet names the day and time selectedDate/selectedTime where
 * its result says date/time. The sheet can't be reopened with a promo code, so
 * after Change the client enters it again. */
export function sheetInitialFrom(result: BookingSheetResult): NonNullable<BookingSheetProps['initial']> {
  return {
    selectedAddOns: result.selectedAddOns,
    selectedDate: result.date,
    selectedTime: result.time,
    notes: result.notes,
    isDepositOnly: result.isDepositOnly,
    emergencyRequest: result.emergencyRequest,
    // The answers to the provider's before-booking questions, shown again.
    ...(result.beforeBooking ? { beforeBooking: result.beforeBooking } : {}),
  };
}

export function summarizeWebBooking({ service, result }: WebBookingChoice): WebBookingSummary {
  const time = formatTime12Safe(result.time);
  return {
    serviceName: service.name,
    when: time ? `${formatLongDateNoYear(result.date)} at ${time}` : formatLongDateNoYear(result.date),
    addOns: result.selectedAddOns.map(addOn => ({ id: String(addOn.id), name: addOn.name })),
  };
}
