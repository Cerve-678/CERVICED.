import { buildClientReceiptHTML, buildProviderInvoiceHTML } from '../features/bookings/receipt';
import { paymentMethodLabel } from '../features/bookings/paymentPresentation';
import { BookingStatus, type ConfirmedBooking } from '../contexts/BookingContext';
import { PaymentStatus } from '../types/booking';

describe('which card paid, on the receipt', () => {
  it('names the card brand and its last four digits', () => {
    expect(paymentMethodLabel({ paymentMethod: 'card', cardBrand: 'visa', cardLast4: '4242' })).toBe('Visa •••• 4242');
  });

  it('says a wallet paid, then which card was in it', () => {
    expect(paymentMethodLabel({ paymentMethod: 'apple', cardBrand: 'mastercard', cardLast4: '0005' })).toBe('Apple Pay · Mastercard •••• 0005');
    expect(paymentMethodLabel({ paymentMethod: 'google', cardBrand: 'amex', cardLast4: '8431' })).toBe('Google Pay · Amex •••• 8431');
  });

  it('keeps the plain method when the card was never recorded', () => {
    expect(paymentMethodLabel({ paymentMethod: 'apple' })).toBe('Apple Pay');
    expect(paymentMethodLabel({ paymentMethod: 'paypal' })).toBe('PayPal');
    expect(paymentMethodLabel({})).toBe('Card');
  });

  it('never prints something that isn\'t four digits', () => {
    expect(paymentMethodLabel({ paymentMethod: 'card', cardBrand: 'visa', cardLast4: '4242424242424242' })).toBe('Credit/Debit Card');
  });

  const paid = {
    id: 'card1234-booking',
    serviceName: 'Gel manicure',
    providerName: 'Studio One',
    bookingDate: '2026-12-10',
    bookingTime: '10:00',
    createdAt: '2026-11-30T12:00:00.000Z',
    price: 30,
    serviceCharge: 1.99,
    amountPaid: 31.99,
    paymentType: 'full',
    paymentStatus: PaymentStatus.PAID_IN_FULL,
    status: BookingStatus.UPCOMING,
    paymentMethod: 'apple',
    cardBrand: 'visa',
    cardLast4: '4242',
  } as unknown as ConfirmedBooking;

  it('prints them on the client\'s PDF receipt', () => {
    expect(buildClientReceiptHTML(paid)).toContain('Apple Pay · Visa •••• 4242');
  });

  it('keeps the client\'s card digits off the provider\'s invoice', () => {
    const invoice = buildProviderInvoiceHTML(paid);
    expect(invoice).toContain('Apple Pay');
    expect(invoice).not.toContain('4242');
  });
});
