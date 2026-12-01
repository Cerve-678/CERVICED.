import { tr } from '../../i18n/translate';
import type { CancelRefundCopy } from './paymentPresentation';

/**
 * What the "cancel this booking?" box says, for the app's booking screen and
 * the website's booking page alike, so a client reads the same warning in
 * both. `cancelRefund` is describeCancelRefund's answer for the booking.
 *
 * Two shapes, as the app has always had:
 *  • the provider's policy applies (inside their notice window, or moved after
 *    it had started): a warning, with Got it / Cancel;
 *  • otherwise a plain "can't be undone" check, with Keep Booking / Yes, Cancel.
 */
export interface CancelConfirmCopy {
  warning: boolean;
  title: string;
  body: string;
  /** The body is the late-cancel money line on its own, shown in bold. */
  emphasiseBody: boolean;
  keepLabel: string;
  confirmLabel: string;
}

export function describeCancelConfirm(input: {
  serviceName: string;
  providerName: string;
  policyApplies: boolean;
  isPastWindow: boolean;
  /** formatNoticeWindow(hours), e.g. "24 hours". */
  noticeWindowText: string;
  depositNonRefundable: boolean;
  cancelRefund: CancelRefundCopy | null;
}): CancelConfirmCopy {
  const provider = input.providerName;
  const confirmLine = input.cancelRefund?.confirmLine ?? '';
  if (input.policyApplies) {
    const replaces = !!input.cancelRefund?.replacesWarning;
    const body = replaces
      ? confirmLine
      : (input.isPastWindow
        ? `${provider} requires ${input.noticeWindowText} notice to cancel — cancelling now may be subject to their policy.`
        : `You moved this booking after ${provider}'s ${input.noticeWindowText} cancellation notice had started, so cancelling it may still be subject to their policy.`)
        + (input.depositNonRefundable ? ` Your deposit is non-refundable, so ${provider} keeps it.` : '')
        + confirmLine;
    return {
      warning: true,
      title: tr('clientBooking.detail.cancellingNowTitle'),
      body,
      emphasiseBody: replaces,
      keepLabel: tr('common.gotIt'),
      confirmLabel: tr('common.cancel'),
    };
  }
  return {
    warning: false,
    title: tr('clientBooking.detail.cancelBooking'),
    body: `Cancel "${input.serviceName}"? This can't be undone.`
      + (input.depositNonRefundable ? ` Your deposit is non-refundable, so ${provider} keeps it. The rest, including the platform fee, comes back to you.` : '')
      + confirmLine,
    emphasiseBody: false,
    keepLabel: tr('clientBooking.detail.keepBooking'),
    confirmLabel: tr('clientBooking.detail.yesCancel'),
  };
}
