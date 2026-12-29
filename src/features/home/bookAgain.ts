// Home's Book again (the "the mix" mockup, owner 2026-12-29): one row per
// artist the client has been to, saying what they last had and when
// ("Classic infill · last on 5 Dec"). Only a visit that happened counts:
// a cancelled booking or a no-show is never "last on".

import { BookingStatus, type ConfirmedBooking } from '../../types/booking';
import { monthName, toLocalDate } from '../../utils/dateUtils';
import { tr } from '../../i18n/translate';

/** Rows Book again shows at most. */
export const BOOK_AGAIN_ROWS = 3;

const NOT_A_VISIT: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.CANCELLED,
  BookingStatus.NO_SHOW,
  BookingStatus.PROVIDER_NO_SHOW,
]);

/** "5 Dec" */
function dayMonth(bookingDate: string): string {
  const date = toLocalDate(bookingDate);
  return `${date.getDate()} ${monthName(date.getMonth(), 'short')}`;
}

/** "Classic infill · last on 5 Dec", or "Last on 5 Dec" with no service name. */
export function lastVisitLine(booking: ConfirmedBooking): string {
  const date = dayMonth(booking.bookingDate);
  const service = booking.serviceName?.trim();
  return service ? tr('discover.home.bookAgainLine', { service, date }) : tr('discover.home.bookAgainDate', { date });
}

/**
 * The artists Book again lists, most recently visited first, each with its
 * last visit. `past` is newest first, as BookingContext's pastBookings is;
 * an artist who isn't in `providers` (no longer live) is left out.
 */
export function bookAgainRows<T extends { id: string }>(
  providers: readonly T[],
  past: readonly ConfirmedBooking[],
): { provider: T; line: string }[] {
  const byId = new Map(providers.map(provider => [provider.id, provider]));
  const seen = new Set<string>();
  const rows: { provider: T; line: string }[] = [];
  for (const booking of past) {
    if (rows.length >= BOOK_AGAIN_ROWS) break;
    if (NOT_A_VISIT.has(booking.status) || !booking.providerId || !booking.bookingDate || seen.has(booking.providerId)) continue;
    const provider = byId.get(booking.providerId);
    if (!provider) continue;
    seen.add(booking.providerId);
    rows.push({ provider, line: lastVisitLine(booking) });
  }
  return rows;
}
