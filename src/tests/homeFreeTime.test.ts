import { freeTimeLabel } from '../features/home/freeTime';

const TODAY = '2026-12-30'; // a Wednesday

describe("Available this week's next free time (owner, 2026-12-30)", () => {
  it('shows just the time on the Today and Tomorrow tabs', () => {
    expect(freeTimeLabel('today', '2026-12-30T14:30:00', TODAY)).toBe('2:30pm');
    expect(freeTimeLabel('tomorrow', '2026-12-31T09:00:00', TODAY)).toBe('09:00am');
  });

  it('adds the day on This week', () => {
    expect(freeTimeLabel('week', '2026-12-30T14:30:00', TODAY)).toBe('Today 2:30pm');
    expect(freeTimeLabel('week', '2026-12-31T09:00:00', TODAY)).toBe('Tomorrow 09:00am');
    expect(freeTimeLabel('week', '2027-01-01T10:00:00', TODAY)).toBe('Fri 10:00am');
  });

  it('reads the time as written on the UK clock, not through the phone timezone', () => {
    expect(freeTimeLabel('today', '2026-12-30 23:30:00', TODAY)).toBe('11:30pm');
  });

  it('shows nothing when there is no time', () => {
    expect(freeTimeLabel('week', null, TODAY)).toBeNull();
    expect(freeTimeLabel('week', undefined, TODAY)).toBeNull();
    expect(freeTimeLabel('today', 'not a time', TODAY)).toBeNull();
  });
});
