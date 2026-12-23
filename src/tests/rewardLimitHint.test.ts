import { rewardLimitHint } from '../features/loyalty/rewardLimitHint';

test('says what the limit is for, in the percentage she typed', () => {
  expect(rewardLimitHint('20')).toBe('So 20% off a pricier visit never takes off more than this. Leave it empty for no limit.');
  expect(rewardLimitHint('12.5')).toContain('So 12.5% off');
});

test('reads plainly before a percentage is typed', () => {
  for (const typed of ['', ' ', 'abc', '0']) {
    expect(rewardLimitHint(typed)).toContain('So the % off');
  }
});
