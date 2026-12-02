import { parseSuggestedSlots, spreadTimes } from '../features/bookings/suggestedRescheduleSlots';

describe('parseSuggestedSlots', () => {
  it('keeps well-formed days and times', () => {
    expect(parseSuggestedSlots([{ date: '2026-12-04', times: ['10:00', '14:30'] }]))
      .toEqual([{ date: '2026-12-04', times: ['10:00', '14:30'] }]);
  });

  it('drops anything malformed, and duplicate times', () => {
    expect(parseSuggestedSlots([
      { date: '4 Dec', times: ['10:00'] },
      { date: '2026-12-05', times: ['10:00', '10:00', '2pm', 7] },
      { date: '2026-12-06', times: [] },
      null,
    ])).toEqual([{ date: '2026-12-05', times: ['10:00'] }]);
  });

  it('opens the sheet empty when nothing usable was passed', () => {
    expect(parseSuggestedSlots(undefined)).toEqual([]);
    expect(parseSuggestedSlots('10:00')).toEqual([]);
  });

  it('keeps the list short', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      date: `2026-12-1${i}`,
      times: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'],
    }));
    const parsed = parseSuggestedSlots(many);
    expect(parsed).toHaveLength(5);
    expect(parsed[0]!.times).toHaveLength(6);
  });
});

describe('spreadTimes', () => {
  const day = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];

  it('picks a morning, a middle and a late time', () => {
    expect(spreadTimes(day, 3)).toEqual(['09:00', '12:00', '15:00']);
  });

  it('returns them all when there are only a few', () => {
    expect(spreadTimes(['10:00', '11:00'], 3)).toEqual(['10:00', '11:00']);
  });
});
