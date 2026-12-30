// What a list screen showed the last time it was open, kept in memory for
// this run of the app, so opening it again draws straight away instead of a
// loader while the same rows come back. The screen still reads fresh every
// time it opens and swaps the new rows in; this only fills the gap.
//
// Home does the same across launches with a snapshot on disk
// (features/home/homeSnapshot.ts). These lists hold messages and saved
// providers, so they stay in memory only: nothing is written to
// the phone, and the app closing forgets them.
//
// Every entry belongs to the account that saw it and is only handed back to
// that account, and every way of signing out forgets everything
// (AuthContext: logout, SIGNED_OUT, an expired session, declined
// reactivation), so a
// handed-on phone never opens on someone else's list. Entries older than
// LAST_SHOWN_MAX_AGE_MS aren't shown; the screen loads as it always did.

/** A list remembered for longer than this is too old to be worth showing. */
export const LAST_SHOWN_MAX_AGE_MS = 30 * 60 * 1000;

/** The screens that remember their list. One key per screen. */
export type LastShownKey =
  | 'savedProviders'
  | 'clientConversations'
  | 'providerInbox';

interface Entry {
  userId: string;
  value: unknown;
  savedAt: number;
}

const shown = new Map<LastShownKey, Entry>();

/** What this account's screen showed last, if it's recent enough to show. */
export function peekLastShown<T>(
  key: LastShownKey,
  userId: string | null | undefined,
  now: number = Date.now(),
): T | undefined {
  if (!userId) return undefined;
  const entry = shown.get(key);
  if (!entry || entry.userId !== userId) return undefined;
  if (now - entry.savedAt > LAST_SHOWN_MAX_AGE_MS) {
    shown.delete(key);
    return undefined;
  }
  return entry.value as T;
}

/** Remember what the screen is showing now, for the next time it opens. */
export function rememberLastShown<T>(
  key: LastShownKey,
  userId: string | null | undefined,
  value: T,
  now: number = Date.now(),
): void {
  if (!userId) return;
  shown.set(key, { userId, value, savedAt: now });
}

/** Forget every remembered list. Called on log out. */
export function forgetLastShown(): void {
  shown.clear();
}
