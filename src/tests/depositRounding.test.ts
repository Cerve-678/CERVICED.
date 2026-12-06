import { BookingService } from '../services/bookingService';

// prepare_checkout works the deposit out with Postgres's
// round(subtotal * pct / 100, 2), which rounds half a penny up. The app has to
// land on the same penny, or the cart shows one deposit, the card is charged
// another, and checkout reports a "price changed" that never happened.
describe('BookingService.calculateDeposit matches prepare_checkout', () => {
  // [price, percentage, deposit prepare_checkout charges]
  const percentageCases: [number, number, number][] = [
    [34.3, 25, 8.58], // 8.575: the case from the audit
    [10.1, 25, 2.53], // 2.525
    [10.02, 25, 2.51], // 2.505
    [15, 33.3, 5], // 4.995
    [33.33, 15, 5], // 4.9995
    [34.3, 12.5, 4.29], // 4.2875
    [0.05, 10, 0.01], // half a penny on its own
    [50, 20, 10],
    [120, 25, 30],
    [99.99, 20, 20], // 19.998
    [42.5, 30, 12.75],
    [0, 25, 0],
  ];

  it.each(percentageCases)('%s at %s%% is £%s', (price, pct, expected) => {
    expect(BookingService.calculateDeposit(price, { type: 'percentage', amount: pct })).toBe(expected);
    expect(BookingService.calculateDeposit(price, pct)).toBe(expected);
  });

  it('defaults to 20%', () => {
    expect(BookingService.calculateDeposit(34.3)).toBe(6.86);
  });

  it('takes a fixed deposit, never more than the price', () => {
    expect(BookingService.calculateDeposit(34.3, { type: 'fixed', amount: 10 })).toBe(10);
    expect(BookingService.calculateDeposit(30, { type: 'fixed', amount: 50 })).toBe(30);
    expect(BookingService.calculateDeposit(34.3, { type: 'fixed', amount: 34.3 })).toBe(34.3);
  });

  it('leaves the balance as price minus deposit, to the penny', () => {
    expect(BookingService.calculateRemainingBalance(34.3, { type: 'percentage', amount: 25 })).toBe(25.72);
    expect(BookingService.calculateRemainingBalance(10.02, 25)).toBe(7.51);
    expect(BookingService.calculateRemainingBalance(30, { type: 'fixed', amount: 50 })).toBe(0);
  });
});
