// What an edge function failure may carry to Sentry. Error text often echoes
// what it was handed: Resend repeats the recipient's address, a Postgres error
// can quote a row. Clients' contact details never leave for a third party, so
// every string is scrubbed before it is sent. Ids (uuids, Stripe ids) stay:
// they are what lets support find the booking, and they mean nothing outside.

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// UK numbers written the ways people type them: +44 7700 900123, 07700900123,
// 020 7946 0958. Never inside a longer token, so a uuid that happens to start
// 0123… keeps its digits; amounts and timestamps don't start with 0 + 9 digits.
const PHONE = /(?<![\w-])(?:\+44\s?(?:\(0\)\s?)?|0)\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}(?![\w-])/g;
// A full UK postcode (SW1A 1AA, M1 1AE). Capitals only and whole words, so it
// can't bite into a mixed-case Stripe id or a lowercase uuid.
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b/g;

// Any other international number written with its + prefix.
const INTERNATIONAL_PHONE = /(?<![\w-])\+\d[\d\s-]{7,}\d(?![\w-])/g;
// An Expo push token identifies one person's phone; Expo's error text quotes it.
const PUSH_TOKEN = /Expo(?:nent)?PushToken\[[^\]]*\]/g;
// Secrets, in case an error ever quotes one: Stripe secret/restricted keys and
// webhook secrets, bearer headers, and JWTs (the service-role key is one).
// Stripe object ids (pi_, re_, ch_, acct_) are not secrets and stay.
const SECRET = /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9*]+|\bwhsec_[A-Za-z0-9]+|\bBearer\s+\S+|\beyJ[\w-]+\.[\w-]+\.[\w-]+|\bak_[A-Za-z0-9]+|\bapi_key=[^&\s]+/g;

export function scrubPii(text: string): string {
  return text
    .replace(SECRET, '[secret]')
    .replace(PUSH_TOKEN, '[push token]')
    .replace(EMAIL, '[email]')
    .replace(INTERNATIONAL_PHONE, '[phone]')
    .replace(PHONE, '[phone]')
    .replace(POSTCODE, '[postcode]');
}

function scrubValue(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return scrubPii(value);
  if (depth > 4 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) out[key] = scrubValue(item, depth + 1);
  return out;
}

/** The parts of a Sentry event this file touches. */
export interface ReportEvent {
  message?: string;
  exception?: { values?: Array<{ value?: string }> };
  extra?: Record<string, unknown>;
  request?: unknown;
  user?: unknown;
  breadcrumbs?: unknown;
}

/**
 * Sentry's beforeSend: scrub every message and extra, and drop the request,
 * the user and breadcrumbs outright. One function instance serves many
 * requests, so anything collected along the way could belong to someone else.
 */
export function scrubEvent<E extends ReportEvent>(event: E): E {
  const out: E = { ...event };
  delete out.request;
  delete out.user;
  delete out.breadcrumbs;
  if (out.message) out.message = scrubPii(out.message);
  if (out.exception?.values) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((v) => (v.value ? { ...v, value: scrubPii(v.value) } : v)),
    };
  }
  if (out.extra) out.extra = scrubValue(out.extra) as Record<string, unknown>;
  return out;
}

/** One readable line for whatever was thrown or returned as an error. */
export function describeFailure(detail: unknown): string {
  if (detail instanceof Error) return detail.message;
  if (typeof detail === 'string') return detail;
  if (detail && typeof detail === 'object') {
    const { message, code } = detail as { message?: unknown; code?: unknown };
    if (typeof message === 'string') return typeof code === 'string' && code ? `${message} (${code})` : message;
    try {
      return JSON.stringify(detail);
    } catch {
      return String(detail);
    }
  }
  return String(detail);
}
