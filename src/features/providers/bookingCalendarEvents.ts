// src/features/providers/bookingCalendarEvents.ts
// A full provider's CERVICED bookings as events in a calendar on their phone
// (the "Add my bookings to my calendar" switch on Calendar Sync). This file is
// the pure part: which bookings become events, what each event says, and what
// a sync has to create, change or remove. The phone side is in
// deviceCalendarService; the run itself is bookingCalendarSync.ts.
import { ukWallToInstant } from '../../utils/bookingHorizon';
import { shortClientName } from './todaySchedule';

/** The booking fields an event is made from. */
export interface CalendarBookingSource {
  id: string;
  status: string;
  booking_date: string;
  booking_time: string;
  end_time: string | null;
  service_name_snapshot: string;
  customer_name: string | null;
}

/** One booking as a calendar event. */
export interface BookingCalendarEntry {
  bookingId: string;
  title: string;
  start: Date;
  end: Date;
  notes: string;
  /** Changes whenever anything shown in the event changes, so an unchanged
   *  booking isn't rewritten on every sync. */
  signature: string;
}

/** What this phone remembers about an event it wrote. */
export interface WrittenBookingEvent {
  eventId: string;
  signature: string;
  /** Start, in ms. */
  startMs: number;
}

export type WrittenBookingEvents = Readonly<Record<string, WrittenBookingEvent>>;

export interface BookingCalendarPlan {
  create: BookingCalendarEntry[];
  update: { eventId: string; entry: BookingCalendarEntry }[];
  /** Upcoming events whose booking was cancelled, declined or moved off the list. */
  remove: { bookingId: string; eventId: string }[];
  /** Past events: left in the calendar as a record, and no longer tracked. */
  forget: string[];
}

/** Statuses that are going ahead (or waiting on the provider's answer). */
const SHOWN_STATUSES = new Set(['confirmed', 'in_progress', 'pending']);

/** A booking with no end time shows as an hour. */
const DEFAULT_LENGTH_MS = 60 * 60_000;

export function toBookingCalendarEntry(booking: CalendarBookingSource): BookingCalendarEntry | null {
  if (!SHOWN_STATUSES.has(booking.status)) return null;
  const start = ukWallToInstant(booking.booking_date, booking.booking_time);
  if (Number.isNaN(start.getTime())) return null;
  let end = booking.end_time ? ukWallToInstant(booking.booking_date, booking.end_time) : null;
  if (!end || Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + DEFAULT_LENGTH_MS);
  }
  const service = booking.service_name_snapshot?.trim() || 'Booking';
  const who = shortClientName(booking.customer_name);
  const request = booking.status === 'pending';
  const title = `${request ? 'Request: ' : ''}${service} · ${who}`;
  const notes = request
    ? 'Booking request on CERVICED. Open the app to accept or decline it.'
    : 'Booked on CERVICED. Open the app for the details.';
  return {
    bookingId: booking.id,
    title,
    start,
    end,
    notes,
    signature: [title, start.toISOString(), end.toISOString()].join('|'),
  };
}

export function toBookingCalendarEntries(bookings: readonly CalendarBookingSource[]): BookingCalendarEntry[] {
  return bookings.flatMap(booking => {
    const entry = toBookingCalendarEntry(booking);
    return entry ? [entry] : [];
  });
}

/**
 * What a sync has to do so the calendar matches `entries` (the provider's
 * bookings from today on). An event this phone wrote whose booking is no
 * longer in the list is removed if it hadn't started yet (cancelled, declined
 * or gone), and simply forgotten if it's in the past, so yesterday's
 * appointments stay in the calendar as a record.
 *
 * `complete` is false when the fetch hit its row limit: bookings after the
 * last one fetched may still exist, so their events are left alone.
 */
export function planBookingCalendarSync(
  entries: readonly BookingCalendarEntry[],
  written: WrittenBookingEvents,
  now: Date = new Date(),
  complete = true,
): BookingCalendarPlan {
  const plan: BookingCalendarPlan = { create: [], update: [], remove: [], forget: [] };
  const current = new Set<string>();
  for (const entry of entries) {
    current.add(entry.bookingId);
    const known = written[entry.bookingId];
    if (!known) plan.create.push(entry);
    else if (known.signature !== entry.signature) plan.update.push({ eventId: known.eventId, entry });
  }
  const lastFetchedMs = entries.reduce((latest, entry) => Math.max(latest, entry.start.getTime()), 0);
  for (const [bookingId, known] of Object.entries(written)) {
    if (current.has(bookingId)) continue;
    if (!complete && known.startMs > lastFetchedMs) continue;
    if (known.startMs > now.getTime()) plan.remove.push({ bookingId, eventId: known.eventId });
    else plan.forget.push(bookingId);
  }
  return plan;
}
