// supabase/functions/_shared/notificationEmailOutcome.ts
// Turns what send-booking-update-email answered into the row it writes to
// notification_emails: sent (with Resend's id), skipped (with why) or failed
// (with why). Pure, so the jest suite can pin it.

export type NotificationEmailOutcome = {
  outcome: 'sent' | 'skipped' | 'failed';
  detail: string | null;
  resendId: string | null;
};

/** What the function answers with; every field is optional and checked. */
export type SendReply = {
  type?: unknown;
  skipped?: unknown;
  sent?: unknown;
  failed?: unknown;
  resendId?: unknown;
  resendIds?: unknown;
  reason?: unknown;
  error?: unknown;
};

export function outcomeOf(status: number, body: SendReply | null): NotificationEmailOutcome {
  const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
  if (!body) return { outcome: 'failed', detail: `HTTP ${status}, no body`, resendId: null };
  if (typeof body.skipped === 'string') return { outcome: 'skipped', detail: body.skipped, resendId: null };
  // An Info Pack notification can send several packs at once.
  if (typeof body.sent === 'number') {
    const failed = typeof body.failed === 'number' ? body.failed : 0;
    const ids = Array.isArray(body.resendIds)
      ? body.resendIds.filter((id): id is string => typeof id === 'string')
      : [];
    return body.sent > 0
      ? {
          outcome: 'sent',
          detail: failed > 0 ? `${body.sent} of ${body.sent + failed} Info Packs sent` : null,
          resendId: ids.join(',') || null,
        }
      : { outcome: 'failed', detail: `none of ${failed} Info Packs sent`, resendId: null };
  }
  if (body.sent === true) return { outcome: 'sent', detail: null, resendId: text(body.resendId) };
  return { outcome: 'failed', detail: text(body.reason) ?? text(body.error) ?? `HTTP ${status}`, resendId: null };
}
