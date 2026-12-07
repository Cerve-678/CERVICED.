import { depositForBookings } from '../features/cart/pricing';

// The multi-service booking sheet shows the deposit due now for several
// bookings. prepare_checkout prices a deposit per booking, so the sheet must
// add up per-booking deposits rather than take one off the group's total.
describe('depositForBookings', () => {
  it('rounds each booking on its own, as checkout does', () => {
    // 25% of £34.30 is £8.575 → £8.58, twice = £17.16. On the £68.60 total it
    // would be £17.15, a penny short of what the card is charged.
    expect(depositForBookings([34.3, 34.3], { type: 'percentage', amount: 25 }))
      .toEqual({ deposit: 17.16, remaining: 51.44 });
  });

  it('takes a fixed deposit once per booking, never more than its price', () => {
    // £10 fixed on three services: £30 now. On the group it showed £10.
    expect(depositForBookings([40, 25, 60], { type: 'fixed', amount: 10 }))
      .toEqual({ deposit: 30, remaining: 95 });
    expect(depositForBookings([40, 8], { type: 'fixed', amount: 10 }))
      .toEqual({ deposit: 18, remaining: 30 });
  });

  it('uses the 20% fallback when given a bare percentage', () => {
    expect(depositForBookings([50, 30], 20)).toEqual({ deposit: 16, remaining: 64 });
  });

  it('is nothing for no bookings', () => {
    expect(depositForBookings([], 20)).toEqual({ deposit: 0, remaining: 0 });
  });
});
