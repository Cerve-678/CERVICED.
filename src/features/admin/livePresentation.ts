import { formatShortDayDate, formatTime12Safe } from '../../utils/dateUtils';
import { formatCount, pounds } from './dashboardPresentation';
import type { AdminLiveArea, AdminLiveDays, AdminLiveEvent, AdminLiveToday } from '../../types/adminLive';

// ── Admin → Live: wording and grouping ─────────────────────────────────────
// Pure helpers for AdminLiveScreen. Internal tool, so English only.

export const LIVE_PERIODS: Array<{ days: AdminLiveDays; label: string }> = [
  { days: 1, label: 'TODAY' },
  { days: 7, label: '7 DAYS' },
  { days: 30, label: '30 DAYS' },
];

export type LiveFilter = 'all' | 'problems' | AdminLiveArea;

export const LIVE_FILTERS: Array<{ key: LiveFilter; label: string }> = [
  { key: 'all', label: 'Everything' },
  { key: 'Money', label: 'Money' },
  { key: 'Bookings', label: 'Bookings' },
  { key: 'Emails', label: 'Emails' },
  { key: 'People', label: 'People' },
  { key: 'Providers', label: 'Providers' },
  { key: 'Activity', label: 'Activity' },
  { key: 'Help', label: 'Help' },
  { key: 'problems', label: 'Problems only' },
];

/**
 * The owner's private "CERVICED live" pages in Claude: the same list as this
 * screen, for a computer. Each opens only for the Claude account that made it,
 * so there is one per account. Private pages, so nobody else gets in.
 */
export const LIVE_WEB_PAGES: Array<{ title: string; subtitle: string; url: string }> = [
  {
    title: 'Live on the web (Gmail account)',
    subtitle: 'The same, on a computer. Opens in Claude when you are signed in with your Gmail account',
    url: 'https://claude.ai/artifact/Prr9nrbmCJuMiEBbS2dPie',
  },
  {
    title: 'Live on the web (iCloud account)',
    subtitle: 'The same, on a computer. Opens in Claude when you are signed in with your iCloud account',
    url: 'https://claude.ai/artifact/C17amdJFcrmoEu9hRTXW8Y',
  },
];

/** How often the screen asks again while it's open. */
export const LIVE_REFRESH_MS = 60_000;

export function filterLiveEvents(events: AdminLiveEvent[], filter: LiveFilter): AdminLiveEvent[] {
  if (filter === 'all') return events;
  if (filter === 'problems') return events.filter(e => e.tone === 'bad');
  return events.filter(e => e.area === filter);
}

/** "£12.50", "£80". The feed's amounts are pounds. */
export function liveAmount(amount: number | null): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) return null;
  return pounds(Math.round(Number(amount) * 100));
}

/** The second line: business, detail and reference, whichever there are. */
export function liveEventLine(e: AdminLiveEvent): string {
  return [e.who, e.detail, e.ref].filter(part => !!part && String(part).trim()).join(' · ');
}

/** A key that stays put across refreshes: the event itself, plus a count when two are identical. */
export function liveEventKeys(events: AdminLiveEvent[]): string[] {
  const seen = new Map<string, number>();
  return events.map(e => {
    const base = [e.at, e.area, e.what, e.who ?? '', e.ref ?? '', e.detail ?? ''].join('|');
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}#${n}`;
  });
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** "Today", "Yesterday", or "Mon 14 Dec". */
export function liveDayTitle(at: string, now: Date = new Date()): string {
  const d = new Date(at);
  if (dayKey(d) === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
  return formatShortDayDate(d);
}

export interface LiveDay {
  title: string;
  data: Array<{ key: string; event: AdminLiveEvent }>;
}

/** Newest first, one section a day. */
export function groupLiveEventsByDay(events: AdminLiveEvent[], now: Date = new Date()): LiveDay[] {
  const keys = liveEventKeys(events);
  const days: LiveDay[] = [];
  events.forEach((event, i) => {
    const key = keys[i] ?? String(i);
    const title = liveDayTitle(event.at, now);
    const last = days[days.length - 1];
    if (last && last.title === title) last.data.push({ key, event });
    else days.push({ title, data: [{ key, event }] });
  });
  return days;
}

export function liveClock(at: string): string {
  return formatTime12Safe(new Date(at)) ?? '';
}

/** "Just now", "4 min ago", "2 hr ago", else the clock time. */
export function liveSince(at: string, now: Date = new Date()): string {
  const mins = Math.floor((now.getTime() - new Date(at).getTime()) / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 6 * 60) return `${Math.floor(mins / 60)} hr ago`;
  return liveClock(at);
}

export function liveTodayValue(t: AdminLiveToday, value: number = t.today): string {
  return t.unit === 'gbp' ? pounds(Math.round((Number(value) || 0) * 100)) : formatCount(Number(value) || 0);
}

/** "82 in the last 7 days, 61 the week before". */
export function liveTodayNote(t: AdminLiveToday): string {
  return `${liveTodayValue(t, t.last_7)} in the last 7 days, ${liveTodayValue(t, t.before_7)} the week before`;
}
