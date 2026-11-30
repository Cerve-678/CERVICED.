import { buildWrapped, wrappedHours } from '../features/wrapped/wrappedSummary';
import type { WrappedBookingRow } from '../services/databaseService';

const row = (over: Partial<WrappedBookingRow>): WrappedBookingRow => ({
  user_id: 'client-a',
  provider_id: 'prov-1',
  booking_date: '2026-03-10',
  booking_time: '10:00:00',
  end_time: '11:30:00',
  provider_name_snapshot: 'Lash Lounge',
  service_name_snapshot: 'Classic infill',
  service_category_snapshot: 'LASHES',
  ...over,
});

describe('buildWrapped', () => {
  it('returns an empty year with nothing to count', () => {
    const s = buildWrapped([], 2026);
    expect(s.appointments).toBe(0);
    expect(s.topService).toBeNull();
    expect(s.busiestMonth).toBeNull();
    expect(s.busiestWeekday).toBeNull();
  });

  it('counts only the asked-for year', () => {
    const s = buildWrapped([row({}), row({ booking_date: '2025-12-31' })], 2026);
    expect(s.appointments).toBe(1);
  });

  it("finds a client's go-to provider, favourite service and busiest month", () => {
    const s = buildWrapped([
      row({ booking_date: '2026-03-10' }),
      row({ booking_date: '2026-03-24' }),
      row({ booking_date: '2026-05-02', provider_id: 'prov-2', provider_name_snapshot: 'Nail Room', service_name_snapshot: 'Gel manicure', service_category_snapshot: 'NAILS' }),
    ], 2026);
    expect(s.appointments).toBe(3);
    expect(s.providers).toBe(2);
    expect(s.topProvider).toEqual({ name: 'Lash Lounge', count: 2 });
    expect(s.topService).toEqual({ name: 'Classic infill', count: 2 });
    expect(s.topCategory).toEqual({ name: 'LASHES', count: 2 });
    expect(s.busiestMonth).toEqual({ month: 2, count: 2 });
    expect(s.minutes).toBe(270);
  });

  it('keeps one provider as one even after a rename', () => {
    const s = buildWrapped([
      row({ provider_name_snapshot: 'Old Name' }),
      row({ provider_name_snapshot: 'New Name', booking_date: '2026-04-01' }),
    ], 2026);
    expect(s.providers).toBe(1);
    expect(s.topProvider).toEqual({ name: 'New Name', count: 2 });
  });

  it("counts a provider's clients and the ones who came back", () => {
    const s = buildWrapped([
      row({ user_id: 'a' }),
      row({ user_id: 'a', booking_date: '2026-06-01' }),
      row({ user_id: 'b' }),
      row({ user_id: 'c', booking_date: '2026-06-02' }),
    ], 2026);
    expect(s.clients).toBe(3);
    expect(s.returningClients).toBe(1);
  });

  it('reads the weekday from the calendar date, not UTC midnight', () => {
    // 2026-03-10 is a Tuesday.
    const s = buildWrapped([row({ booking_date: '2026-03-10' })], 2026);
    expect(s.busiestWeekday).toEqual({ day: 2, count: 1 });
  });

  it('breaks ties the same way whatever order the rows arrive in', () => {
    const a = row({ service_name_snapshot: 'Brow lamination' });
    const b = row({ service_name_snapshot: 'Acrylic full set' });
    expect(buildWrapped([a, b], 2026).topService?.name).toBe('Acrylic full set');
    expect(buildWrapped([b, a], 2026).topService?.name).toBe('Acrylic full set');
  });

  it('skips times it cannot measure instead of guessing', () => {
    const s = buildWrapped([
      row({ end_time: null }),
      row({ booking_time: '23:00:00', end_time: '00:30:00' }),
    ], 2026);
    expect(s.appointments).toBe(2);
    expect(s.minutes).toBe(0);
  });
});

describe('wrappedHours', () => {
  it('rounds to whole hours and never shows 0 for real time', () => {
    expect(wrappedHours(0)).toBe(0);
    expect(wrappedHours(20)).toBe(1);
    expect(wrappedHours(270)).toBe(5);
  });
});
