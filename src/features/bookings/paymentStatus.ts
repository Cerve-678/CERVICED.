import { PaymentStatus } from '../../types/booking';

/** bookings.payment_status as the app's PaymentStatus. The one mapping, used
 *  by mapDbBookingToConfirmed and by the website's booking page. */
export function mapDbPaymentStatus(status: string | null | undefined): PaymentStatus {
  switch (status) {
    case 'fully_paid':         return PaymentStatus.PAID_IN_FULL;
    case 'deposit_paid':       return PaymentStatus.DEPOSIT_PAID;
    case 'refunded':           return PaymentStatus.REFUNDED;
    case 'partially_refunded': return PaymentStatus.PARTIALLY_REFUNDED;
    case 'refund_pending':     return PaymentStatus.REFUND_PENDING;
    case 'failed':             return PaymentStatus.FAILED;
    case 'authorised':         return PaymentStatus.AUTHORISED;
    case 'not_charged':        return PaymentStatus.NOT_CHARGED;
    default:                   return PaymentStatus.PENDING;
  }
}
