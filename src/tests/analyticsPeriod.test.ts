import {
  addDays,
  chartBuckets,
  currentWindow,
  inWindow,
  previousPeriodLabel,
  previousWindow,
} from '../utils/analyticsPeriod';

const TODAY = '2026-09-27';

describe('analytics period windows', () => {
  it('7 days is today plus the six days before it, boundary day included', () => {
    const w = currentWindow('7d', TODAY)!;
    expect(w).toEqual({ start: '2026-09-21', end: TODAY });
    expect(inWindow('2026-09-21', w)).toBe(true);
    expect(inWindow('2026-09-20', w)).toBe(false);
    expect(inWindow('2026-09-28', w)).toBe(false);
  });

  it('the previous 7-day window is the same length and never overlaps the current one', () => {
    const cur = currentWindow('7d', TODAY)!;
    const prev = previousWindow('7d', TODAY)!;
    expect(addDays(prev.end, 1)).toBe(cur.start);
    expect(prev).toEqual({ start: '2026-09-14', end: '2026-09-20' });
  });

  it('30d is today plus the 29 days before it', () => {
    expect(currentWindow('30d', TODAY)).toEqual({ start: '2026-08-29', end: TODAY });
  });

  it('the previous 30d window is the 30 days before that, with no gap or overlap', () => {
    const cur = currentWindow('30d', TODAY)!;
    const prev = previousWindow('30d', TODAY)!;
    expect(prev).toEqual({ start: '2026-07-30', end: '2026-08-28' });
    expect(addDays(prev.end, 1)).toBe(cur.start);
  });

  it('90d is today plus the 89 days before it, about three months', () => {
    expect(currentWindow('90d', TODAY)).toEqual({ start: '2026-06-30', end: TODAY });
  });

  it('the previous 90d window is the 90 days before that, with no gap or overlap', () => {
    const cur = currentWindow('90d', TODAY)!;
    const prev = previousWindow('90d', TODAY)!;
    expect(prev).toEqual({ start: '2026-04-01', end: '2026-06-29' });
    expect(addDays(prev.end, 1)).toBe(cur.start);
  });

  it('all time has no window and nothing to compare against', () => {
    expect(currentWindow('all', TODAY)).toBeNull();
    expect(previousWindow('all', TODAY)).toBeNull();
    expect(previousPeriodLabel('all')).toBeNull();
    expect(inWindow('1999-01-01', null)).toBe(true);
    expect(previousPeriodLabel('7d')).toBe('previous 7 days');
    expect(previousPeriodLabel('30d')).toBe('previous 30 days');
    expect(previousPeriodLabel('90d')).toBe('previous 90 days');
  });

  it('month arithmetic survives a short month', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('chart buckets tile the range exactly', () => {
  it('7d: one bar per day, contiguous, ends today', () => {
    const buckets = chartBuckets('7d', TODAY);
    const window = currentWindow('7d', TODAY)!;
    expect(buckets).toHaveLength(7);
    expect(buckets[0]!.start).toBe(window.start);
    expect(buckets[buckets.length - 1]!.end).toBe(TODAY);
    for (let i = 1; i < buckets.length; i++) {
      expect(addDays(buckets[i - 1]!.end, 1)).toBe(buckets[i]!.start);
    }
  });

  it('30d: one bar per day, contiguous, ends today', () => {
    const buckets = chartBuckets('30d', TODAY);
    expect(buckets).toHaveLength(30);
    expect(buckets[0]).toEqual({ label: '29 Aug', start: '2026-08-29', end: '2026-08-29' });
    expect(buckets[29]!.end).toBe(TODAY);
    for (let i = 1; i < buckets.length; i++) {
      expect(addDays(buckets[i - 1]!.end, 1)).toBe(buckets[i]!.start);
    }
  });

  it('90d: weekly bars back from today, the oldest the 6 days left over, covering exactly 90 days', () => {
    const buckets = chartBuckets('90d', TODAY);
    const window = currentWindow('90d', TODAY)!;
    expect(buckets).toHaveLength(13);
    expect(buckets[0]).toEqual({ label: '30 Jun', start: '2026-06-30', end: '2026-07-05' });
    expect(buckets[1]).toMatchObject({ start: '2026-07-06', end: '2026-07-12' });
    expect(buckets[12]).toMatchObject({ start: '2026-09-21', end: TODAY });
    expect(buckets[0]!.start).toBe(window.start);
    for (let i = 1; i < buckets.length; i++) {
      expect(addDays(buckets[i - 1]!.end, 1)).toBe(buckets[i]!.start);
    }
  });

  it('all time is calendar months: at least 6, at most 12, ending this month uncapped', () => {
    const fresh = chartBuckets('all', TODAY, '2026-09-01');
    expect(fresh).toHaveLength(6);
    expect(fresh[5]).toMatchObject({ start: '2026-09-01', end: '2026-09-30' });
    expect(fresh[0]!.start).toBe('2026-04-01');

    expect(chartBuckets('all', TODAY, '2026-01-15')).toHaveLength(9);
    expect(chartBuckets('all', TODAY, '2020-01-01')).toHaveLength(12);
    expect(chartBuckets('all', TODAY, null)).toHaveLength(6);
  });
});
