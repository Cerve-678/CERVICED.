import { freeSlots } from '../features/home/freeTime';

const TODAY = '2026-12-30'; // a Wednesday

const times = (slots: ReturnType<typeof freeSlots>) => slots.map(s => (s.day ? `${s.day} ${s.time}` : s.time));

describe("Available this week's time boxes (owner, 2026-12-30)", () => {
  it('shows up to three times on the Today and Tomorrow tabs, no day', () => {
    expect(times(freeSlots('today', ['2026-12-30T14:30:00', '2026-12-30T15:30:00', '2026-12-30T16:30:00'], TODAY)))
      .toEqual(['2:30pm', '3:30pm', '4:30pm']);
    expect(times(freeSlots('tomorrow', ['2026-12-31T09:00:00'], TODAY))).toEqual(['09:00am']);
  });

  it('puts the day in each box on This week', () => {
    expect(times(freeSlots('week', ['2026-12-30T14:30:00', '2026-12-31T09:00:00', '2027-01-01T10:00:00'], TODAY)))
      .toEqual(['Today 2:30pm', 'Tomorrow 09:00am', 'Fri 10:00am']);
  });

  it('never shows more than three', () => {
    const four = ['2026-12-30T10:00:00', '2026-12-30T11:00:00', '2026-12-30T12:00:00', '2026-12-30T13:00:00'];
    expect(freeSlots('today', four, TODAY)).toHaveLength(3);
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
