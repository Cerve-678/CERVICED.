import { clientMix, hoursFromMinutes, minutesWorked, type StatsBooking } from '../utils/providerClientStats';

function b(user_id: string, booking_date: string, booking_time: string, end_time: string | null): StatsBooking {
  return { user_id, booking_date, booking_time, end_time };
}

describe('minutesWorked', () => {
  it('adds up separate appointments', () => {
    expect(
      minutesWorked([
        b('a', '2026-11-01', '10:00:00', '11:00:00'),
        b('b', '2026-11-01', '13:00:00', '13:45:00'),
        b('c', '2026-11-02', '09:00', '10:30'),
      ]),
    ).toBe(60 + 45 + 90);
  });

  it('counts overlapping appointments on the same day once', () => {
    // A group booking: two guests in the same slot, plus one that runs on.
    expect(
      minutesWorked([
        b('a', '2026-11-01', '10:00:00', '11:00:00'),
        b('b', '2026-11-01', '10:00:00', '11:00:00'),
        b('c', '2026-11-01', '10:30:00', '11:30:00'),
      ]),
    ).toBe(90);
  });

  it('treats back-to-back appointments as continuous, not overlapping', () => {
    expect(
      minutesWorked([
        b('a', '2026-11-01', '10:00:00', '11:00:00'),
        b('b', '2026-11-01', '11:00:00', '12:00:00'),
      ]),
    ).toBe(120);
  });

  it('does not merge the same times on different days', () => {
    expect(
      minutesWorked([
        b('a', '2026-11-01', '10:00:00', '11:00:00'),
        b('a', '2026-11-08', '10:00:00', '11:00:00'),
      ]),
    ).toBe(120);
  });

  it('leaves out a booking with no end time or a broken one', () => {
    expect(
      minutesWorked([
        b('a', '2026-11-01', '10:00:00', null),
        b('b', '2026-11-01', '12:00:00', '11:00:00'),
        b('c', '2026-11-01', '14:00:00', '15:00:00'),
      ]),
    ).toBe(60);
  });

  it('is zero with nothing to count', () => {
    expect(minutesWorked([])).toBe(0);
  });
});

describe('hoursFromMinutes', () => {
  it('rounds to one decimal place', () => {
    expect(hoursFromMinutes(90)).toBe(1.5);
    expect(hoursFromMinutes(100)).toBe(1.7);
    expect(hoursFromMinutes(0)).toBe(0);
  });
});

describe('clientMix', () => {
  it('counts each client once', () => {
    const mix = clientMix([{ user_id: 'a' }, { user_id: 'b' }, { user_id: 'c' }], new Set());
    expect(mix).toEqual({ served: 3, newClients: 3, returning: 0 });
  });

  it('a client seen before the period is returning', () => {
    const mix = clientMix([{ user_id: 'a' }, { user_id: 'b' }], new Set(['a']));
    expect(mix).toEqual({ served: 2, newClients: 1, returning: 1 });
  });

  it('a client who came back inside the period is returning', () => {
    const mix = clientMix([{ user_id: 'a' }, { user_id: 'a' }, { user_id: 'b' }], new Set());
    expect(mix).toEqual({ served: 2, newClients: 1, returning: 1 });
  });

  it('ignores earlier clients who were not served in the period', () => {
    const mix = clientMix([{ user_id: 'a' }], new Set(['z']));
    expect(mix).toEqual({ served: 1, newClients: 1, returning: 0 });
  });

  it('new and returning always add up to served', () => {
    const mix = clientMix(
      [{ user_id: 'a' }, { user_id: 'b' }, { user_id: 'b' }, { user_id: 'c' }, { user_id: 'd' }],
      new Set(['c']),
    );
    expect(mix.newClients + mix.returning).toBe(mix.served);
  });
});
