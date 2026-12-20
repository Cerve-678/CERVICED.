// What admin_live(p_days, p_limit) returns:
// supabase/migrations/20261220190000_admin_live_feed.sql. Admin-only. No
// client names, emails or message text: `who` is a business name, `ref` a
// booking reference or support ticket. Money here is pounds, not pence.

export type AdminLiveDays = 1 | 7 | 30;

export type AdminLiveArea = 'Money' | 'Bookings' | 'Emails' | 'People' | 'Providers' | 'Activity' | 'Help';

/** "bad" is what the Problems filter shows. */
export type AdminLiveTone = 'good' | 'info' | 'warn' | 'bad';

export interface AdminLiveEvent {
  /** ISO time it happened. */
  at: string;
  area: AdminLiveArea;
  tone: AdminLiveTone;
  /** "Payment received", "Booking cancelled", "Went live"… */
  what: string;
  /** A business name, when there is one. */
  who: string | null;
  detail: string | null;
  /** A booking reference or "#ticket". */
  ref: string | null;
  /** Pounds. */
  amount: number | null;
}

/** Only the rows with something in them come back. */
export interface AdminLiveNeed {
  ord: number;
  what: string;
  n: number;
  tone: 'bad' | 'warn';
}

export interface AdminLiveToday {
  ord: number;
  metric: string;
  /** gbp = pounds. */
  unit: 'gbp' | 'n';
  today: number;
  last_7: number;
  before_7: number;
}

export interface AdminLive {
  generated_at: string;
  needs: AdminLiveNeed[];
  today: AdminLiveToday[];
  events: AdminLiveEvent[];
}
