import { BookingStatus, type ConfirmedBooking } from "../../types/booking";

/**
 * The services the client had at their last finished visit with a provider:
 * every completed booking on the most recent day they were seen. These carry
 * the "Previously booked" tag on that provider's service cards.
 *
 * Only the last visit, never the whole history (owner, 2026-12-27). A
 * cancelled or no-show booking was never a visit, so it never counts, even
 * when it is newer.
 */
export function lastVisitServiceIds(
  bookings: readonly ConfirmedBooking[],
  providerId: string,
): ReadonlySet<string> {
  const visits = bookings.filter(
    (b) => b.status === BookingStatus.COMPLETED && b.providerId === providerId && !!b.serviceId,
  );
  let lastDate = "";
  for (const b of visits) if (b.bookingDate > lastDate) lastDate = b.bookingDate;
  return new Set(
    visits.filter((b) => b.bookingDate === lastDate).map((b) => b.serviceId as string),
  );
}
