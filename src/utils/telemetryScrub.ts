// src/utils/telemetryScrub.ts
//
// Strips identifying detail out of request URLs before Sentry sends them.
// Performance spans and error breadcrumbs both carry the address of every
// request the app made, and Supabase addresses hold who and what in them:
// `rest/v1/bookings?client_id=eq.<uuid>`, `storage/v1/object/…/<uuid>/logo.png`.
// App Store Connect declares diagnostics as NOT linked to the person, so
// nothing that points back to an account may leave the phone in them.
//
// What survives: the host and the path's shape (`rest/v1/bookings`,
// `storage/v1/object/public/provider-logos/:id/logo.png`), which is all a
// slow-request report needs.

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const EMAIL = /[^/?#@\s]+@[^/?#@\s]+\.[^/?#@\s]+/g;
/** A path segment that is only digits, or a long run of hex: an id, not a name. */
const ID_SEGMENT = /^(?:\d+|[0-9a-f]{16,})$/i;

/**
 * The URL without its query string or fragment, with ids and emails in the
 * path replaced by `:id` / `:email`. Works on a bare URL or on a span
 * description like `GET https://host/path?x=1`.
 */
export function scrubUrl(text: string): string {
  return text
    .replace(/[?#]\S*/g, '')
    .replace(UUID, ':id')
    .replace(EMAIL, ':email')
    .split('/')
    .map(segment => (ID_SEGMENT.test(segment) ? ':id' : segment))
    .join('/');
}

/** Data keys that hold a query string or fragment on their own: dropped whole. */
const DROPPED_KEYS = new Set(['http.query', 'http.fragment', 'url.query', 'url.fragment']);
/** Data keys that hold a full URL: scrubbed. */
const URL_KEYS = new Set(['url', 'http.url', 'url.full']);

function scrubData(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (DROPPED_KEYS.has(key)) continue;
    out[key] = URL_KEYS.has(key) && typeof value === 'string' ? scrubUrl(value) : value;
  }
  return out;
}

interface SpanLike {
  description?: string;
  data?: Record<string, unknown>;
}

/** A performance span with its description and URL data scrubbed. */
export function scrubSpan<T extends SpanLike>(span: T): T {
  return {
    ...span,
    ...(span.description != null ? { description: scrubUrl(span.description) } : {}),
    ...(span.data ? { data: scrubData(span.data) } : {}),
  };
}

interface BreadcrumbLike {
  message?: string;
  data?: { [key: string]: unknown };
}

/** A breadcrumb (attached to error reports) with its request URL scrubbed. */
export function scrubBreadcrumb<T extends BreadcrumbLike>(breadcrumb: T): T {
  return {
    ...breadcrumb,
    ...(breadcrumb.data ? { data: scrubData(breadcrumb.data) } : {}),
  };
}

interface TransactionLike {
  spans?: SpanLike[];
  request?: { url?: string; query_string?: unknown };
}

/** A whole performance transaction: every child span, plus any request info. */
export function scrubTransaction<T extends TransactionLike>(event: T): T {
  const out: T = { ...event };
  if (event.spans) out.spans = event.spans.map(scrubSpan);
  if (event.request) {
    const { query_string: _dropped, ...request } = event.request;
    out.request = request.url != null ? { ...request, url: scrubUrl(request.url) } : request;
  }
  return out;
}
