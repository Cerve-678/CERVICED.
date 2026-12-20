import { outcomeOf } from '../../supabase/functions/_shared/notificationEmailOutcome';

// send-booking-update-email writes one notification_emails row per call, so
// "was the address email sent?" can be answered from the database.
describe('outcomeOf', () => {
  it('records a sent email with its Resend id', () => {
    expect(outcomeOf(200, { sent: true, type: 'address_released', resendId: 're_123' }))
      .toEqual({ outcome: 'sent', detail: null, resendId: 're_123' });
  });

  it('records a skip with the reason', () => {
    expect(outcomeOf(200, { skipped: 'not the booking client' }))
      .toEqual({ outcome: 'skipped', detail: 'not the booking client', resendId: null });
  });

  it('records a refused email with what Resend said', () => {
    expect(outcomeOf(502, { error: 'Send failed.', reason: 'Resend 422: invalid to address' }))
      .toEqual({ outcome: 'failed', detail: 'Resend 422: invalid to address', resendId: null });
  });

  it('records an unhandled error', () => {
    expect(outcomeOf(500, { error: 'booking read failed' }))
      .toEqual({ outcome: 'failed', detail: 'booking read failed', resendId: null });
    expect(outcomeOf(500, null)).toEqual({ outcome: 'failed', detail: 'HTTP 500, no body', resendId: null });
  });

  it('counts Info Packs: some sent is sent, none sent is failed', () => {
    expect(outcomeOf(200, { sent: 2, failed: 0, resendIds: ['re_a', 're_b'] }))
      .toEqual({ outcome: 'sent', detail: null, resendId: 're_a,re_b' });
    expect(outcomeOf(200, { sent: 1, failed: 1, resendIds: ['re_a'] }))
      .toEqual({ outcome: 'sent', detail: '1 of 2 Info Packs sent', resendId: 're_a' });
    expect(outcomeOf(200, { sent: 0, failed: 2, resendIds: [] }))
      .toEqual({ outcome: 'failed', detail: 'none of 2 Info Packs sent', resendId: null });
  });
});
