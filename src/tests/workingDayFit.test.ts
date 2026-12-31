import {
  fitsWorkingDay,
  longestStretch,
  runsIntoBreak,
  serviceRunsIntoBreak,
  servicesRunningIntoBreak,
} from '../utils/workingDayFit';
import { findScheduleIssues } from '../utils/scheduleIssues';
import { BookingStatus } from '../types/booking';

const at = (h: number, m = 0) => h * 60 + m;

// CuratedByCilva's day (live, 2026-12-31): 10:30–13:45 and 15:00–17:30.
const cilva = [
  { start: at(10, 30), end: at(13, 45) },
  { start: at(15), end: at(17, 30) },
];
const CORNROWS = 210; // 3h30: longer than both stretches (3h15, 2h30)

describe('fitsWorkingDay', () => {
  it('still fits anything inside one stretch', () => {
    expect(fitsWorkingDay(cilva, at(10, 30), at(12, 30))).toBe(true);
    expect(fitsWorkingDay(cilva, at(15), at(17, 30))).toBe(true);
  });

  it('lets a service longer than every stretch start inside one and run into the break', () => {
    expect(fitsWorkingDay(cilva, at(10, 30), at(10, 30) + CORNROWS)).toBe(true); // ends 14:00
    expect(fitsWorkingDay(cilva, at(13, 30), at(13, 30) + CORNROWS)).toBe(true); // ends 17:00
  });

  it('never lets it run past the end of the day', () => {
    expect(fitsWorkingDay(cilva, at(14), at(14) + CORNROWS)).toBe(false); // starts in the break
    expect(fitsWorkingDay(cilva, at(15), at(15) + CORNROWS)).toBe(false); // ends 18:30
  });

  it('never lets it start in the break', () => {
    expect(fitsWorkingDay(cilva, at(14), at(14) + 60)).toBe(false);
    expect(fitsWorkingDay(cilva, at(14, 15), at(14, 15) + CORNROWS)).toBe(false);
  });

  it('keeps a service that fits a stretch out of the break', () => {
    // 2h30 fits the 3h15 morning, so it may not span the break.
    expect(fitsWorkingDay(cilva, at(13), at(15, 30))).toBe(false);
  });

  it('changes nothing for a day with one stretch', () => {
    const oneStretch = [{ start: at(9), end: at(12) }];
    expect(fitsWorkingDay(oneStretch, at(9), at(13))).toBe(false);
    expect(runsIntoBreak(oneStretch, at(9), at(13))).toBe(false);
  });

  it('refuses an empty or backwards span', () => {
    expect(fitsWorkingDay(cilva, at(11), at(11))).toBe(false);
    expect(fitsWorkingDay(cilva, at(11), at(10))).toBe(false);
  });
});

describe('serviceRunsIntoBreak', () => {
  it('is true only for a service longer than every stretch that still fits the day', () => {
    expect(longestStretch(cilva)).toBe(195);
    expect(serviceRunsIntoBreak(cilva, CORNROWS)).toBe(true);
    expect(serviceRunsIntoBreak(cilva, 150)).toBe(false); // fits the morning
    expect(serviceRunsIntoBreak(cilva, at(17, 30) - at(10, 30) + 1)).toBe(false); // longer than the whole day
  });

  it('names the services, in order, for any working day where they only fit that way', () => {
    const services = [
      { name: 'Knotless', durationMinutes: 150 },
      { name: 'Freestyle Cornrows', durationMinutes: CORNROWS },
      { name: 'Unknown length', durationMinutes: 0 },
    ];
    expect(servicesRunningIntoBreak(services, [cilva]).map(s => s.name)).toEqual(['Freestyle Cornrows']);
    expect(servicesRunningIntoBreak(services, [[{ start: at(9), end: at(18) }]])).toEqual([]);
  });
});

describe('the provider\'s booking list', () => {
  const kindsFor = (bookingTime: string, endTime: string) => (findScheduleIssues(
    [{
      id: 'b1',
      bookingDate: '2027-01-04',
      bookingTime,
      endTime,
      duration: '',
      status: BookingStatus.UPCOMING,
    }],
    {
      windowsByDate: new Map([['2027-01-04', [
        { start_time: '10:30:00', end_time: '13:45:00' },
        { start_time: '15:00:00', end_time: '17:30:00' },
      ]]]),
      blockedDates: [],
      now: new Date(2027, 0, 1),
    },
  ).get('b1') ?? []).map(i => i.kind);

  it('does not flag a long booking that runs into the break', () => {
    expect(kindsFor('10:30', '14:00')).not.toContain('time_unavailable'); // 3h30
  });

  it('still flags a shorter booking that spans the break', () => {
    expect(kindsFor('13:00', '15:30')).toContain('time_unavailable'); // 2h30 fits the morning
  });

  it('still flags a long booking that runs past the end of the day', () => {
    expect(kindsFor('15:00', '18:30')).toContain('time_unavailable');
  });
});
