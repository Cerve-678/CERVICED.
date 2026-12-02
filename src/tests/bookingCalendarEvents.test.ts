import {
  planBookingCalendarSync,
  toBookingCalendarEntries,
  toBookingCalendarEntry,
  type CalendarBookingSource,
} from '../features/providers/bookingCalendarEvents';

function booking(over: Partial<CalendarBookingSource> = {}): CalendarBookingSource {
  return {
    id: 'b1',
    status: 'confirmed',
    booking_date: '2026-12-10',
    booking_time: '10:30:00',
    end_time: '11:45:00',
    service_name_snapshot: 'Lash lift',
    customer_name: 'Sarah Kent',
    ...over,
  };
}

describe('toBookingCalendarEntry', () => {
  it('uses UK time, whatever the phone is set to', () => {
    // December: UK is on GMT.
    const winter = toBookingCalendarEntry(booking())!;
    expect(winter.start.toISOString()).toBe('2026-12-10T10:30:00.000Z');
    expect(winter.end.toISOString()).toBe('2026-12-10T11:45:00.000Z');
    // July: BST, an hour ahead of UTC.
    const summer = toBookingCalendarEntry(booking({ booking_date: '2026-07-10' }))!;
    expect(summer.start.toISOString()).toBe('2026-07-10T09:30:00.000Z');
  });

  it('names the service and the client, short', () => {
    expect(toBookingCalendarEntry(booking())!.title).toBe('Lash lift · Sarah K.');
  });

  it('marks a request as a request', () => {
    const entry = toBookingCalendarEntry(booking({ status: 'pending' }))!;
    expect(entry.title).toBe('Request: Lash lift · Sarah K.');
    expect(entry.notes).toMatch(/accept or decline/);
  });

  it('shows a booking with no end time as an hour', () => {
    const entry = toBookingCalendarEntry(booking({ end_time: null }))!;
    expect(entry.end.getTime() - entry.start.getTime()).toBe(60 * 60_000);
  });

  it('leaves out cancelled, declined and finished bookings', () => {
    for (const status of ['cancelled', 'declined', 'completed', 'no_show', 'on_hold']) {
      expect(toBookingCalendarEntry(booking({ status }))).toBeNull();
    }
  });
});

describe('planBookingCalendarSync', () => {
  const now = new Date('2026-12-05T12:00:00Z');

  it('adds new bookings and leaves unchanged ones alone', () => {
    const [a, b] = toBookingCalendarEntries([booking({ id: 'a' }), booking({ id: 'b', booking_time: '14:00:00', end_time: '15:00:00' })]);
    const plan = planBookingCalendarSync([a!, b!], { a: { eventId: 'e-a', signature: a!.signature, startMs: a!.start.getTime() } }, now);
    expect(plan.create.map(e => e.bookingId)).toEqual(['b']);
    expect(plan.update).toEqual([]);
    expect(plan.remove).toEqual([]);
  });

  it('moves the event when the booking moves', () => {
    const before = toBookingCalendarEntry(booking())!;
    const after = toBookingCalendarEntry(booking({ booking_time: '13:00:00', end_time: '14:00:00' }))!;
    const plan = planBookingCalendarSync([after], { b1: { eventId: 'e1', signature: before.signature, startMs: before.start.getTime() } }, now);
    expect(plan.update).toEqual([{ eventId: 'e1', entry: after }]);
    expect(plan.create).toEqual([]);
  });

  it('removes an upcoming event whose booking was cancelled, and keeps past ones as a record', () => {
    const plan = planBookingCalendarSync([], {
      upcoming: { eventId: 'e-up', signature: 'x', startMs: Date.parse('2026-12-08T10:00:00Z') },
      past: { eventId: 'e-past', signature: 'x', startMs: Date.parse('2026-12-01T10:00:00Z') },
    }, now);
    expect(plan.remove).toEqual([{ bookingId: 'upcoming', eventId: 'e-up' }]);
    expect(plan.forget).toEqual(['past']);
  });

  it('leaves events after the last fetched booking alone when the fetch was capped', () => {
    const [first] = toBookingCalendarEntries([booking({ id: 'first' })]);
    const plan = planBookingCalendarSync([first!], {
      later: { eventId: 'e-later', signature: 'x', startMs: Date.parse('2027-03-01T10:00:00Z') },
      between: { eventId: 'e-between', signature: 'x', startMs: Date.parse('2026-12-07T10:00:00Z') },
    }, now, false);
    expect(plan.remove).toEqual([{ bookingId: 'between', eventId: 'e-between' }]);
  });
});
