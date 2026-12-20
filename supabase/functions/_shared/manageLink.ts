// Private "Manage booking" links (user decision 2026-12-01).
//
// Each booking email carries https://www.cerviced.co/booking/<id>?k=<key>.
// The key is an HMAC of the booking id under MANAGE_BOOKING_LINK_SECRET, an
// edge-function secret, so nothing is stored: a database leak gives away no
// working link, and rotating the secret switches every link off at once.
// Anyone holding the email can open that one booking and cancel it, the same
// trade-off every booking site's email link makes; the link reaches nothing
// else, and manage-booking stops honouring it once the appointment day ends.

const encoder = new TextEncoder();

export const MANAGE_BOOKING_PAGE = 'https://www.cerviced.co/booking/';

/** Shorter than this and the secret is treated as not set: no links go out. */
const MIN_SECRET_LENGTH = 32;

/** A SHA-256 HMAC in base64url is always this long. */
const KEY_LENGTH = 43;

function base64url(bytes: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function usableSecret(secret: string | null | undefined): secret is string {
  return typeof secret === 'string' && secret.length >= MIN_SECRET_LENGTH;
}

/** The key for one booking. The prefix keeps it from matching any other HMAC
 *  someone might one day make with the same secret. */
export async function manageLinkKey(secret: string, bookingId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(`manage-booking:${bookingId.toLowerCase()}`));
  return base64url(mac);
}

/** The link for an email, or null when the secret isn't set (the email then
 *  keeps its plain "email support" line instead of a button). */
export async function manageBookingUrl(secret: string | null | undefined, bookingId: string): Promise<string | null> {
  if (!usableSecret(secret)) return null;
  return `${MANAGE_BOOKING_PAGE}${bookingId}?k=${await manageLinkKey(secret, bookingId)}`;
}

/** The same link, opening on the booking's forms to fill in. */
export function bookingFormUrl(manageUrl: string): string {
  return `${manageUrl}&form=1`;
}

/** Whether `key` is this booking's key. Compared in constant time. */
export async function isManageLinkKey(
  secret: string | null | undefined,
  bookingId: string,
  key: unknown,
): Promise<boolean> {
  if (!usableSecret(secret) || typeof key !== 'string' || key.length !== KEY_LENGTH) return false;
  const expected = await manageLinkKey(secret, bookingId);
  let diff = 0;
  for (let i = 0; i < KEY_LENGTH; i += 1) diff |= expected.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}
