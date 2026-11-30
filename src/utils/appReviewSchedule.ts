// When the app may ask for an App Store / Play Store rating.
//
// The app asks at most once every REVIEW_PROMPT_INTERVAL_DAYS, and never in
// someone's first REVIEW_PROMPT_INTERVAL_DAYS on this device. Asking is not
// the same as showing: iOS shows the rating sheet at most three times a year
// per person and may skip any request without saying so, and Android applies
// its own quota. So this only decides when the app is allowed to ask.

export const REVIEW_PROMPT_INTERVAL_DAYS = 42;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ReviewPromptHistory {
  /** First time the app saw a signed-in session on this device (ms epoch). */
  firstSeenAt: number | null;
  /** Last time the app asked for a rating (ms epoch). */
  lastAskedAt: number | null;
}

export function isReviewPromptDue(history: ReviewPromptHistory, now: number): boolean {
  const intervalMs = REVIEW_PROMPT_INTERVAL_DAYS * DAY_MS;
  if (history.firstSeenAt === null) return false;
  if (now - history.firstSeenAt < intervalMs) return false;
  if (history.lastAskedAt === null) return true;
  return now - history.lastAskedAt >= intervalMs;
}

// Only on a hat's home screen, so the sheet never lands on top of checkout,
// a payment sheet, a form being filled in or a conversation.
const HOME_ROUTES: ReadonlySet<string> = new Set(['HomeMain', 'ProviderHomeMain', 'LinkOnlyHomeMain']);

export function isReviewPromptRoute(routeName: string | undefined): boolean {
  return routeName !== undefined && HOME_ROUTES.has(routeName);
}
