import { maxPerDayChoice, maxPerDayToSave, MAX_PER_DAY_OPTS } from '../features/business-details/options';

describe('Maximum bookings per day: Custom', () => {
  it('offers Custom as the last choice', () => {
    expect(MAX_PER_DAY_OPTS[MAX_PER_DAY_OPTS.length - 1]?.value).toBe('custom');
  });

  it('opens a preset number on its own choice', () => {
    expect(maxPerDayChoice(6)).toEqual({ choice: '6', custom: '' });
    expect(maxPerDayChoice('8')).toEqual({ choice: '8', custom: '' });
  });

  it('opens any other saved number on Custom, filled in', () => {
    expect(maxPerDayChoice(3)).toEqual({ choice: 'custom', custom: '3' });
    expect(maxPerDayChoice('15')).toEqual({ choice: 'custom', custom: '15' });
  });

  it('opens no cap on Unlimited', () => {
    for (const v of [0, null, undefined, '', 'unlimited']) {
      expect(maxPerDayChoice(v)).toEqual({ choice: 'unlimited', custom: '' });
    }
  });

  it('saves Unlimited as 0 and presets as their number', () => {
    expect(maxPerDayToSave('unlimited', '')).toBe(0);
    expect(maxPerDayToSave('10', '7')).toBe(10);
  });

  it('saves the typed number under Custom', () => {
    expect(maxPerDayToSave('custom', '3')).toBe(3);
    expect(maxPerDayToSave('custom', ' 99 ')).toBe(99);
  });

  it('refuses an empty, zero, too-large or non-whole Custom number', () => {
    for (const typed of ['', '0', '100', '2.5', 'abc']) {
      expect(maxPerDayToSave('custom', typed)).toBeNull();
    }
  });
});
