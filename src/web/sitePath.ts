/**
 * Which page of the website an address asks for. The site's own pages (Home,
 * About, Legal) are static HTML that Vercel serves before this app loads, so
 * the app only ever sees a provider's page, a client's booking page and the
 * developer previews.
 */

/** A provider's public handle: providers.slug, as in www.cerviced.co/@handle.
 *  Every live slug is lowercase letters, digits, ".", "_" and "-". */
const HANDLE_PATTERN = /^[a-z0-9._-]{1,64}$/;

/** A booking id, as in www.cerviced.co/booking/<id>?k=<key>. */
const BOOKING_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The private link's key: base64url, as _shared/manageLink.ts makes it. */
const MANAGE_KEY_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export type SitePage =
  | { kind: 'provider'; handle: string }
  /** A client's booking, from the private link in their emails (`key`), or
   *  for the signed-in client when there's no key. `openForm` is the form
   *  email's link (&form=1): the page opens on the form to fill in. */
  | { kind: 'booking'; bookingId: string; key: string | null; openForm: boolean }
  | { kind: 'pageStylePreview'; styleKey: string | null }
  /** Developer-only: Branding's Preview beside the real page, style by style. */
  | { kind: 'brandingPreviewComparison' }
  | { kind: 'notFound' };

/** Turns `location.pathname` (and `location.search`, for the preview) into a page.
 *  `/@Halo.Lash/` and `/@halo.lash` are the same provider. The preview is
 *  only reachable in a development build: `devPreview` is `__DEV__`. */
export function parseSitePath(pathname: string, search: string, devPreview: boolean): SitePage {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return { kind: 'notFound' };
  }
  path = path.replace(/\/+$/, '');

  if (path.startsWith('/@')) {
    const handle = path.slice(2).toLowerCase();
    return HANDLE_PATTERN.test(handle) ? { kind: 'provider', handle } : { kind: 'notFound' };
  }

  if (path.startsWith('/booking/')) {
    const bookingId = path.slice('/booking/'.length).toLowerCase();
    if (!BOOKING_ID_PATTERN.test(bookingId)) return { kind: 'notFound' };
    const params = new URLSearchParams(search);
    const key = params.get('k');
    return {
      kind: 'booking', bookingId, key: key && MANAGE_KEY_PATTERN.test(key) ? key : null, openForm: params.get('form') === '1',
    };
  }

  if (devPreview && path === '/_dev/page-styles') {
    const styleKey = new URLSearchParams(search).get('style');
    return { kind: 'pageStylePreview', styleKey: styleKey && styleKey.length > 0 ? styleKey : null };
  }

  if (devPreview && path === '/_dev/branding-preview') {
    return { kind: 'brandingPreviewComparison' };
  }

  return { kind: 'notFound' };
}
