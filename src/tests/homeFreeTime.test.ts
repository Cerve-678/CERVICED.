import { boxTime, freeSlots } from '../features/home/freeTime';

const TODAY = '2026-12-30'; // a Wednesday

const times = (slots: ReturnType<typeof freeSlots>) => slots.map(s => (s.day ? `${s.day} ${s.time}` : s.time));

describe("Available this week's time boxes (owner, 2026-12-30)", () => {
  it('shows up to three times on the Today and Tomorrow tabs, no day', () => {
    expect(times(freeSlots('today', ['2026-12-30T14:30:00', '2026-12-30T15:00:00', '2026-12-30T16:30:00', '2026-12-30T17:00:00'], TODAY)))
      .toEqual(['2:30pm', '3pm', '4:30pm']);
    expect(times(freeSlots('tomorrow', ['2026-12-31T09:00:00'], TODAY))).toEqual(['9am']);
  });

  it('gives each box on This week its own day, up to five, Today and then short day names', () => {
    const week = ['2026-12-30T16:30:00', '2026-12-31T09:00:00', '2027-01-01T09:00:00', '2027-01-04T11:00:00', '2027-01-05T09:00:00', '2027-01-06T09:00:00'];
    expect(times(freeSlots('week', week, TODAY))).toEqual(['Today 4:30pm', 'Thu 9am', 'Fri 9am', 'Mon 11am', 'Tue 9am']);
  });

  it('writes times short enough for five boxes', () => {
    expect(boxTime('09:00')).toBe('9am');
    expect(boxTime('12:00')).toBe('12pm');
    expect(boxTime('00:30')).toBe('12:30am');
    expect(boxTime('23:45')).toBe('11:45pm');
    expect(boxTime('25:00')).toBeNull();
  });

  it('reads the time as written on the UK clock, not through the phone timezone', () => {
    expect(times(freeSlots('today', ['2026-12-30 23:30:00'], TODAY))).toEqual(['11:30pm']);
  });

  it('shows no boxes when there are no times', () => {
    expect(freeSlots('week', [], TODAY)).toEqual([]);
    expect(freeSlots('week', null, TODAY)).toEqual([]);
    expect(freeSlots('today', ['not a time'], TODAY)).toEqual([]);
  });
});
