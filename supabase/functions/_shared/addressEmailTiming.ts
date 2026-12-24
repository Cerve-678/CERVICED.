// supabase/functions/_shared/addressEmailTiming.ts
// When the "here's the address" email goes out, so it never lands before the
// booking confirmation.

/** How long after the confirmation is queued the address email waits. */
export const ADDRESS_EMAIL_GAP_MS = 60_000;

/**
 * The time to schedule the address email for, or null to send it now.
 *
 * A same-day booking (or a provider who shares the address on booking) has
 * its address released in the same moment it's confirmed, so both emails
 * were sent within a tenth of a second and the inbox could show the address
 * first (user, 2026-12-24: "confirmation needs to come first then
 * address"). So while the confirmation is under a minute old, the address
 * email is scheduled for a minute after it. Any other time it goes now.
 */
export function addressEmailSendAt(confirmationQueuedAt: string | null | undefined, now: Date): string | null {
  if (!confirmationQueuedAt) return null;
  const queued = Date.parse(confirmationQueuedAt);
  if (Number.isNaN(queued)) return null;
  const sendAt = queued + ADDRESS_EMAIL_GAP_MS;
  return sendAt > now.getTime() ? new Date(sendAt).toISOString() : null;
}
