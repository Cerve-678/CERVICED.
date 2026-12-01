// What the website's booking page may do with a booking, worked out on the
// server by manage-booking. Mirrors the app's BookingDetailScreen, so a client
// gets the same buttons and the same warnings on either:
//  • a request the provider hasn't answered can be withdrawn before its time;
//  • a confirmed booking can be cancelled until it starts;
//  • inside the provider's notice window, or after moving the booking once the
//    window had started, the provider's cancellation policy applies.
// cancel_own_booking() and apply-cancellation-refund remain the rules that
// decide what actually happens; this only decides what to offer and say.

export interface ManageBookingRow {
  status: string;
  payment_status: string | null;
  deposit_amount: number | string | null;
  late_reschedule_from: string | null;
  policy_snapshot: Record<string, unknown> | null;
  late_cancel_fee_pence: number | null;
}

export interface ManageBookingCancel {
  /** Which button to show, if any: 'withdraw' a pending request, 'cancel' a confirmed booking. */
  action: 'withdraw' | 'cancel' | null;
  /** Inside the provider's notice window right now. */
  isPastWindow: boolean;
  /** The provider's cancellation policy applies to cancelling now. */
  policyApplies: boolean;
  /** The booking's notice window in hours; 0 when there isn't one. */
  noticeHours: number;
  /** The frozen policy makes the deposit non-refundable. */
  depositNonRefundable: boolean;
  /** What the provider could charge on top of a kept deposit if cancelled late. */
  lateCancelFeePence: number | null;
}

/** Mirror of cancel_notice_hours() (SQL): an explicit column value wins, else
 *  the policy's cancelNotice, else no window. */
export function providerNoticeHours(column: unknown, policies: Record<string, unknown> | null): number {
  const hours = Number(column);
  if (Number.isFinite(hours) && hours > 0) return hours;
  switch (policies?.['cancelNotice']) {
    case '24h': return 24;
    case '48h': return 48;
    case '72h': return 72;
    default: return 0;
  }
}

/** A link opens its booking until the end of the appointment day (UK). */
export function manageLinkStillOpen(bookingDate: string, londonToday: string): boolean {
  return bookingDate >= londonToday;
}

export function manageBookingCancel(
  row: ManageBookingRow,
  opts: { noticeHours: number; appointmentMs: number; nowMs: number },
): ManageBookingCancel {
  const notice = opts.noticeHours > 0 ? opts.noticeHours : 0;
  // Nothing once the appointment time has come, request or not: the app
  // shows no Cancel then, and a withdrawn request after its time is no answer.
  const ahead = opts.appointmentMs > opts.nowMs;
  const action = !ahead ? null : row.status === 'pending' ? 'withdraw' : row.status === 'confirmed' ? 'cancel' : null;
  const isPastWindow = row.status === 'confirmed' && notice > 0
    && Number.isFinite(opts.appointmentMs)
    && (opts.appointmentMs - opts.nowMs) / 3_600_000 < notice;
  const policyApplies = isPastWindow || (!!row.late_reschedule_from && notice > 0);
  const depositNonRefundable = row.policy_snapshot?.['depositNonRefundable'] === true
    && (row.payment_status === 'deposit_paid' || Number(row.deposit_amount ?? 0) > 0);
  const fee = Number(row.late_cancel_fee_pence ?? 0);
  const lateCancelFeePence = action && row.payment_status === 'deposit_paid' && fee > 0 ? fee : null;
  return { action, isPastWindow, policyApplies, noticeHours: notice, depositNonRefundable, lateCancelFeePence };
}
