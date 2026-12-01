import { describeCancelConfirm } from '../features/bookings/cancelConfirm';

// The words in the "cancel this booking?" box, shared by the app's booking
// screen and the website's booking page.

const base = {
  serviceName: 'Classic lash full set',
  providerName: 'Amara Lash Studio',
  policyApplies: false,
  isPastWindow: false,
  noticeWindowText: '24 hours',
  depositNonRefundable: false,
  cancelRefund: null,
};

describe('describeCancelConfirm', () => {
  it('asks plainly outside the notice window', () => {
    const copy = describeCancelConfirm({
      ...base,
      cancelRefund: { confirmLine: " You'll be refunded £68.65 in full, including the platform fee.", doneMessage: '' },
    });
    expect(copy.warning).toBe(false);
    expect(copy.title).toBe('Cancel Booking');
    expect(copy.body).toBe("Cancel \"Classic lash full set\"? This can't be undone. You'll be refunded £68.65 in full, including the platform fee.");
    expect([copy.keepLabel, copy.confirmLabel]).toEqual(['Keep Booking', 'Yes, Cancel']);
  });

  it('warns inside the window', () => {
    const copy = describeCancelConfirm({ ...base, policyApplies: true, isPastWindow: true });
    expect(copy.warning).toBe(true);
    expect(copy.title).toBe('Cancelling Now');
    expect(copy.body).toBe('Amara Lash Studio requires 24 hours notice to cancel — cancelling now may be subject to their policy.');
    expect([copy.keepLabel, copy.confirmLabel]).toEqual(['Got it', 'Cancel']);
  });

  it('explains a booking moved after the window started', () => {
    const copy = describeCancelConfirm({ ...base, policyApplies: true, depositNonRefundable: true });
    expect(copy.body).toBe("You moved this booking after Amara Lash Studio's 24 hours cancellation notice had started, so cancelling it may still be subject to their policy. Your deposit is non-refundable, so Amara Lash Studio keeps it.");
  });

  it('shows the late-cancel money line on its own, in bold, when it replaces the warning', () => {
    const line = "Late cancellation: you'll lose your £20.00 deposit and may be charged up to £15.00 more.";
    const copy = describeCancelConfirm({ ...base, policyApplies: true, isPastWindow: true, cancelRefund: { confirmLine: line, doneMessage: '', replacesWarning: true } });
    expect(copy.body).toBe(line);
    expect(copy.emphasiseBody).toBe(true);
  });
});
