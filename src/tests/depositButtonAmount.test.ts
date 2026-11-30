import { fixedDepositButtonAmount } from '../features/bookings/paymentPresentation';

describe('the deposit button amount', () => {
  it('shows the provider\'s deposit when the booking costs more', () => {
    expect(fixedDepositButtonAmount(65, 30)).toBe('£30');
  });

  it('drops to the booking\'s price when the deposit is bigger, as checkout charges', () => {
    expect(fixedDepositButtonAmount(20, 30)).toBe('£20');
    expect(fixedDepositButtonAmount(12.5, 30)).toBe('£12.50');
  });

  it('keeps the pence on a deposit that has them', () => {
    expect(fixedDepositButtonAmount(40, 7.5)).toBe('£7.50');
  });
});
