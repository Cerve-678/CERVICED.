// src/features/providers/bookingCalendarSync.ts
// Keeps a full provider's CERVICED bookings in a calendar on their phone: the
// one they picked on Calendar Sync, or a "CERVICED" calendar made for it. Runs
// on Home (on focus and when the app comes back) and from "Sync now"; each run
// adds new bookings, moves changed ones and removes upcoming ones that were
// cancelled. Which calendar, and which events it
// wrote, are remembered per phone. Nothing here goes to the server.
import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createBookingEvent,
  deleteBookingEvent,
  getCalendarAccess,
  isWritableCalendar,
  updateBookingEvent,
} from '../../services/deviceCalendarService';
import { getProviderUpcomingBookings } from '../../services/databaseService';
import { STORAGE_KEYS } from '../../utils/storageKeys';
import { logger } from '../../utils/logger';
import { ukTodayYmd } from '../../utils/ukDays';
import {
  planBookingCalendarSync,
  toBookingCalendarEntries,
  type WrittenBookingEvent,
  type WrittenBookingEvents,
} from './bookingCalendarEvents';

/** How many upcoming bookings one run reads, like other provider lists. */
const MAX_BOOKINGS = 200;
const AUTO_SYNC_GAP_MS = 5 * 60_000;

export interface BookingsCalendarState {
  calendarId: string;
  events: WrittenBookingEvents;
  syncedAt: string | null;
}

export type BookingsCalendarResult =
  | { outcome: 'synced'; count: number; syncedAt: string }
  /** The switch is off on this phone. */
  | { outcome: 'not_connected' }
  /** Calendar permission is off in the phone's Settings. */
  | { outcome: 'no_access' }
  /** The chosen calendar was deleted or became read-only. */
  | { outcome: 'calendar_gone' }
  | { outcome: 'skipped' };

function isWritten(value: unknown): value is WrittenBookingEvent {
  const v = value as WrittenBookingEvent | null;
  return !!v && typeof v.eventId === 'string' && typeof v.signature === 'string' && typeof v.startMs === 'number';
}

export async function getBookingsCalendar(): Promise<BookingsCalendarState | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.BOOKINGS_CALENDAR);
  if (raw == null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BookingsCalendarState> | null;
    if (!parsed || typeof parsed.calendarId !== 'string') return null;
    const events: Record<string, WrittenBookingEvent> = {};
    for (const [id, value] of Object.entries(parsed.events ?? {})) if (isWritten(value)) events[id] = value;
    return { calendarId: parsed.calendarId, events, syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : null };
  } catch {
    return null;
  }
}

async function saveBookingsCalendar(state: BookingsCalendarState): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.BOOKINGS_CALENDAR, JSON.stringify(state));
}

/** Removes the upcoming events this phone wrote (past ones stay as a record). */
async function removeUpcomingEvents(state: BookingsCalendarState): Promise<void> {
  const now = Date.now();
  for (const event of Object.values(state.events)) {
    if (event.startMs > now) await deleteBookingEvent(event.eventId);
  }
}

let lastSyncedAt = 0;
let lastProviderId: string | null = null;
let inFlight: Promise<BookingsCalendarResult> | null = null;

async function runSync(providerId: string): Promise<BookingsCalendarResult> {
  const state = await getBookingsCalendar();
  if (!state) return { outcome: 'not_connected' };
  if ((await getCalendarAccess()) !== 'granted') return { outcome: 'no_access' };
  if (!(await isWritableCalendar(state.calendarId))) return { outcome: 'calendar_gone' };

  const bookings = await getProviderUpcomingBookings(providerId, ukTodayYmd(), MAX_BOOKINGS);
  const entries = toBookingCalendarEntries(bookings);
  const plan = planBookingCalendarSync(entries, state.events, new Date(), bookings.length < MAX_BOOKINGS);

  const events: Record<string, WrittenBookingEvent> = { ...state.events };
  try {
    // One at a time: these are calls into the phone's calendar store, not
    // the server, and they're few once the first run has caught up.
    for (const { bookingId, eventId } of plan.remove) {
      await deleteBookingEvent(eventId);
      delete events[bookingId];
    }
    for (const bookingId of plan.forget) delete events[bookingId];
    for (const { eventId, entry } of plan.update) {
      try {
        await updateBookingEvent(eventId, entry);
        events[entry.bookingId] = { eventId, signature: entry.signature, startMs: entry.start.getTime() };
      } catch (error) {
        // Deleted by hand in the calendar app: add it again.
        logger.warn('[bookingCalendar] update failed, adding again', error);
        const newId = await createBookingEvent(state.calendarId, entry);
        events[entry.bookingId] = { eventId: newId, signature: entry.signature, startMs: entry.start.getTime() };
      }
    }
    for (const entry of plan.create) {
      const eventId = await createBookingEvent(state.calendarId, entry);
      events[entry.bookingId] = { eventId, signature: entry.signature, startMs: entry.start.getTime() };
    }
  } finally {
    // Whatever got written is remembered, even if a later step failed, so
    // the next run doesn't add it twice.
    await saveBookingsCalendar({ ...state, events });
  }

  const syncedAt = new Date().toISOString();
  await saveBookingsCalendar({ calendarId: state.calendarId, events, syncedAt });
  lastSyncedAt = Date.now();
  lastProviderId = providerId;
  return { outcome: 'synced', count: entries.length, syncedAt };
}

/** Brings the calendar up to date. Automatic runs (`force` false) happen at
 *  most every 5 minutes; runs already going are shared. Throws when the phone
 *  or the server fails; callers decide whether to show that. */
export function syncBookingsToCalendar({ providerId, force = false }: { providerId: string; force?: boolean }): Promise<BookingsCalendarResult> {
  if (inFlight) {
    return force ? inFlight.catch(() => undefined).then(() => syncBookingsToCalendar({ providerId, force: true })) : inFlight;
  }
  if (!force && lastProviderId === providerId && Date.now() - lastSyncedAt < AUTO_SYNC_GAP_MS) {
    return Promise.resolve({ outcome: 'skipped' });
  }
  inFlight = runSync(providerId).finally(() => { inFlight = null; });
  return inFlight;
}

/** Switch on, or move to another calendar: the upcoming events already
 *  written elsewhere are taken out first, so nothing shows twice. */
export async function startAddingBookings(calendarId: string): Promise<void> {
  const previous = await getBookingsCalendar();
  if (previous && previous.calendarId !== calendarId) await removeUpcomingEvents(previous);
  const events = previous && previous.calendarId === calendarId ? previous.events : {};
  await saveBookingsCalendar({ calendarId, events, syncedAt: previous?.syncedAt ?? null });
  lastSyncedAt = 0;
}

/** Switch off: upcoming booking events are removed, past ones stay. */
export async function stopAddingBookings(): Promise<void> {
  const state = await getBookingsCalendar();
  if (state) await removeUpcomingEvents(state);
  await AsyncStorage.removeItem(STORAGE_KEYS.BOOKINGS_CALENDAR);
  lastSyncedAt = 0;
}

/** A full provider's Home: keep the calendar up to date while it's on screen
 *  and whenever the app comes back to the front. Silent: does nothing until
 *  they switch it on, and failures are only logged. */
export function useAutoBookingsCalendarSync(providerId: string | null): void {
  useFocusEffect(useCallback(() => {
    if (!providerId) return undefined;
    const run = () => {
      syncBookingsToCalendar({ providerId }).catch(error => logger.warn('[bookingCalendar] automatic sync failed', error));
    };
    run();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') run();
    });
    return () => subscription.remove();
  }, [providerId]));
}
