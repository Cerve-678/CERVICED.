// Home's "Coming up" row and the count on the Bookings button.
//
// Both read BookingContext's `upcomingBookings` — the same list the Bookings
// tab's Upcoming view shows — so the number on Home and the list it opens
// can never disagree.

import { BookingStatus, isMobileBooking, type ConfirmedBooking } from '../../types/booking';
import { formatShortDayDate, formatTime12Safe, toLocalDate } from '../../utils/dateUtils';
import { tr, trp } from '../../i18n/translate';
import { initialsFor } from '../social/presentation';

/** At most this many cards on Home; VIEW ALL opens the full list. */
export const COMING_UP_MAX_CARDS = 10;

export interface ComingUpCard {
  id: string;
  providerId: string | undefined;
  providerName: string;
  serviceName: string;
  /** Round logo URL, when the booking carries one as a URL. */
  logoUri: string | undefined;
  /** Two letters for when there's no logo. */
  initials: string;
  /** "Sat 19 Dec, 11:00am" */
  when: string;
  /** The two halves of `when`, for the next-booking card: "Sat 19 Dec" and "11:00am". */
  day: string;
  time: string | null;
  /** The area the provider works in ("Hackney"), for the card's WHERE
   *  column: their public area, never the address. Null for a mobile artist,
   *  who comes to the client, and when the area isn't known. */
  where: string | null;
  /** A request the provider hasn't accepted yet: its chat opens as an enquiry. */
  pending: boolean;
  /** "Today", "Tomorrow", "In 4 days", "In 3 weeks", or null once it has passed. */
  soon: string | null;
}

function startOfDay(date: Date): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** How far away the day is, in words, counted in calendar days from `now`. */
export function comingUpSoonLabel(bookingDate: string, now: Date): string | null {
  const days = Math.round((startOfDay(toLocalDate(bookingDate)) - startOfDay(now)) / 86_400_000);
  if (days < 0) return null;
  if (days === 0) return tr('common.date.today');
  if (days === 1) return tr('common.date.tomorrow');
  if (days < 14) return trp('discover.home.comingUpInDays', days);
  return trp('discover.home.comingUpInWeeks', Math.floor(days / 7));
}

function logoUriOf(image: unknown): string | undefined {
  if (typeof image === 'string' && image.length > 0) return image;
  if (image && typeof image === 'object' && 'uri' in image) {
    const uri = (image as { uri?: unknown }).uri;
    if (typeof uri === 'string' && uri.length > 0) return uri;
  }
  return undefined;
}

/** Where the booking's provider works, by provider id, or null. */
export type ComingUpPlaceOf = (providerId: string | undefined) => string | null;

export function toComingUpCard(booking: ConfirmedBooking, now: Date, placeOf?: ComingUpPlaceOf): ComingUpCard {
  const time = formatTime12Safe(booking.bookingTime) ?? booking.bookingTime;
  const day = formatShortDayDate(booking.bookingDate);
  return {
    id: booking.id,
    providerId: booking.providerId,
    providerName: booking.providerName,
    serviceName: booking.serviceName,
    logoUri: logoUriOf(booking.providerImage),
    initials: initialsFor(booking.providerName ?? ''),
    when: time ? `${day}, ${time}` : day,
    day,
    time: time || null,
    // A mobile artist comes to the client, so their own area isn't where it happens.
    where: isMobileBooking(booking) ? null : placeOf?.(booking.providerId)?.trim() || null,
    pending: booking.status === BookingStatus.PENDING,
    soon: comingUpSoonLabel(booking.bookingDate, now),
  };
}

/** The cards Home shows, soonest first (upcomingBookings is already sorted). */
export function comingUpCards(upcoming: readonly ConfirmedBooking[], now: Date, placeOf?: ComingUpPlaceOf): ComingUpCard[] {
  return upcoming.slice(0, COMING_UP_MAX_CARDS).map(booking => toComingUpCard(booking, now, placeOf));
}

/** The Bookings button's count text: hidden at 0, capped at 99+. */
export function bookingsCountBadge(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}
