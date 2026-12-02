import { addDaysYmd, ukTodayYmd } from '../utils/ukDays';

describe('UK dates', () => {
  it('gives the UK date, not the UTC one, late on a summer evening', () => {
    expect(ukTodayYmd(new Date('2027-07-01T23:30:00Z'))).toBe('2027-07-02');
  });

  it('adds days across a month end', () => {
    expect(addDaysYmd('2026-12-30', 3)).toBe('2027-01-02');
  });
});
