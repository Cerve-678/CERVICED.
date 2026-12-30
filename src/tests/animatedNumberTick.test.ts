import { NUMBER_TICK_MS, shouldShowCountText } from '../components/analytics/AnalyticsKit';

describe('AnimatedNumber count text', () => {
  it('waits a tick before showing the next figure while counting', () => {
    expect(shouldShowCountText('£12.40', false, '£10.05', 1000 + NUMBER_TICK_MS - 1, 1000)).toBe(false);
    expect(shouldShowCountText('£12.40', false, '£10.05', 1000 + NUMBER_TICK_MS, 1000)).toBe(true);
  });

  it('always shows the figure it lands on, however soon after the last', () => {
    expect(shouldShowCountText('£1234.56', true, '£1230.10', 1001, 1000)).toBe(true);
  });

  it('never redraws the same text', () => {
    expect(shouldShowCountText('£1234.56', true, '£1234.56', 5000, 1000)).toBe(false);
  });
});
