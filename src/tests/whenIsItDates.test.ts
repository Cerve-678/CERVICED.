import {
  WHEEL_MINUTES,
  DEFAULT_WHEEL_MINUTES,
  canShowMonth,
  isInEntryWindow,
  minutesToHHMM,
  monthGrid,
  wheelIndexForOffset,
} from '../features/providers/whenIsItDates';

describe('"When is it?" date helpers', () => {
  const today = new Date(2026, 11, 30); // Wed 30 Dec 2026

  it('lays a month out Monday first in whole weeks', () => {
    // 1 January 2027 is a Friday: four blanks (Mon–Thu) before it.
    const cells = monthGrid(new Date(2027, 0, 1));
    expect(cells.length % 7).toBe(0);
    expect(cells.slice(0, 4)).toEqual([null, null, null, null]);
    expect(cells[4]?.getDate()).toBe(1);
    expect(cells.filter(Boolean)).toHaveLength(31);
  });

  it('puts a month starting on a Sunday in the last column', () => {
    // 1 November 2026 is a Sunday.
    const cells = monthGrid(new Date(2026, 10, 1));
    expect(cells.slice(0, 6).every(cell => cell === null)).toBe(true);
    expect(cells[6]?.getDate()).toBe(1);
  });

  it('accepts days a year back to two years ahead, like the insert policy', () => {
    expect(isInEntryWindow(today, today)).toBe(true);
    expect(isInEntryWindow(new Date(2025, 11, 30), today)).toBe(true);
    expect(isInEntryWindow(new Date(2025, 11, 29), today)).toBe(false);
    expect(isInEntryWindow(new Date(2028, 11, 29), today)).toBe(true);
    expect(isInEntryWindow(new Date(2028, 11, 30), today)).toBe(false);
  });

  it('stops the month arrows at the edge of that window', () => {
    expect(canShowMonth(new Date(2025, 11, 1), today)).toBe(true);
    expect(canShowMonth(new Date(2025, 10, 1), today)).toBe(false);
    expect(canShowMonth(new Date(2028, 11, 1), today)).toBe(true);
    expect(canShowMonth(new Date(2029, 0, 1), today)).toBe(false);
  });

  it('offers quarter hours from 6am to 10pm, starting at 10am', () => {
    expect(WHEEL_MINUTES[0]).toBe(6 * 60);
    expect(WHEEL_MINUTES[WHEEL_MINUTES.length - 1]).toBe(22 * 60);
    expect(WHEEL_MINUTES).toContain(DEFAULT_WHEEL_MINUTES);
    expect(minutesToHHMM(14 * 60 + 30)).toBe('14:30');
    expect(minutesToHHMM(9 * 60 + 5)).toBe('09:05');
  });

  it('snaps a scroll offset to the nearest row, inside the list', () => {
    expect(wheelIndexForOffset(0, 32)).toBe(0);
    expect(wheelIndexForOffset(47, 32)).toBe(1);
    expect(wheelIndexForOffset(-50, 32)).toBe(0);
    expect(wheelIndexForOffset(1e6, 32)).toBe(WHEEL_MINUTES.length - 1);
  });
});
