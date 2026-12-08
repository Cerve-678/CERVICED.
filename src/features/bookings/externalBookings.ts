/**
 * "Booked elsewhere" entries — a client's own note of a booking they made on a
 * link-only provider's booking page. CERVICED doesn't handle these bookings;
 * the entry only keeps them alongside the client's CERVICED bookings.
 *
 * Pure helpers, so the upcoming/past split and the labels are testable
 * without a screen. Times are the client's local wall-clock time, the same
 * convention every other client booking date uses (see dateUtils.toLocalDate).
 */
import type { ClientExternalBookingWithProvider } from '../../services/databaseService';
import { toLocalDate } from '../../utils/dateUtils';
import { tr } from '../../i18n/translate';

/** The entry's start as a local Date. */
export function externalBookingStart(entry: Pick<ClientExternalBookingWithProvider, 'booking_date' | 'start_time'>): Date {
  const day = toLocalDate(entry.booking_date);
  const [h = '0', m = '0'] = entry.start_time.split(':');
  day.setHours(Number(h), Number(m), 0, 0);
  return day;
}

/** Upcoming soonest first; past most recent first. An entry stays upcoming
 *  until its start time has passed. */
export function splitExternalBookings<T extends Pick<ClientExternalBookingWithProvider, 'booking_date' | 'start_time'>>(
  entries: readonly T[],
  now: Date,
): { upcoming: T[]; past: T[] } {
  const withStart = entries.map(entry => ({ entry, start: externalBookingStart(entry).getTime() }));
  const nowMs = now.getTime();
  const upcoming = withStart
    .filter(row => row.start >= nowMs)
    .sort((a, b) => a.start - b.start)
    .map(row => row.entry);
  const past = withStart
    .filter(row => row.start < nowMs)
    .sort((a, b) => b.start - a.start)
    .map(row => row.entry);
  return { upcoming, past };
}

const KNOWN_BOOKING_SITES: readonly [string, string][] = [
  ['fresha.com', 'Fresha'],
  ['treatwell.co.uk', 'Treatwell'],
  ['treatwell.com', 'Treatwell'],
  ['acuityscheduling.com', 'Acuity'],
  ['as.me', 'Acuity'],
  ['booksy.com', 'Booksy'],
  ['vagaro.com', 'Vagaro'],
  ['squareup.com', 'Square'],
  ['square.site', 'Square'],
  ['setmore.com', 'Setmore'],
  ['calendly.com', 'Calendly'],
  ['timely.com', 'Timely'],
  ['gettimely.com', 'Timely'],
  ['phorest.com', 'Phorest'],
  ['styleseat.com', 'StyleSeat'],
  ['booksolo.co', 'Solo'],
  ['heygoldie.com', 'Goldie'],
  ['simplybook.me', 'SimplyBook'],
  ['simplybook.it', 'SimplyBook'],
  ['sumupbookings.com', 'SumUp'],
  ['vdit.co.uk', 'VDIT'],
];

/** "Fresha", "Treatwell" … for the "Booked on X" tag, from the provider's
 *  link. Falls back to "their site" rather than printing a raw hostname. */
export function bookingSiteName(url: string | null | undefined): string {
  return knownBookingSite(url) ?? tr('clientBooking.external.theirSite');
}

/** The booking system a link goes to ("Fresha"), or null when it isn't one
 *  the app knows. Also tells a directory listing's booking link apart from a
 *  Facebook page or a website (listingLink). */
export function knownBookingSite(url: string | null | undefined): string | null {
  if (!url) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  const match = KNOWN_BOOKING_SITES.find(([domain]) => host === domain || host.endsWith(`.${domain}`));
  return match ? match[1] : null;
}

/** "Booked on Fresha" / "Booked on their site". */
export function bookedOnLabel(url: string | null | undefined): string {
  const site = knownBookingSite(url);
  return site
    ? tr('clientBooking.external.bookedOn', { site })
    : tr('clientBooking.external.bookedOnTheirSite');
}

/** The line every booked-elsewhere surface carries, so the wording stays one.
 *  A liability statement, so it is held in English (clientBookingHeld). */
export const EXTERNAL_BOOKING_DISCLAIMER = tr('clientBooking.external.disclaimer');

/** Whether a booked-elsewhere entry's detail page offers "Message {provider}".
 *  A directory listing isn't on CERVICED, so it has no inbox; a provider no
 *  longer on CERVICED has none either. */
export function externalBookingCanMessage(provider: ClientExternalBookingWithProvider['provider']): boolean {
  return !!provider && !provider.is_listing;
}
