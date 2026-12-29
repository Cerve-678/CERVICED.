import { BOOK_AGAIN_ROWS, bookAgainRows, lastVisitLine } from '../features/home/bookAgain';
import { BookingStatus, type ConfirmedBooking } from '../types/booking';

function booking(overrides: Partial<ConfirmedBooking>): ConfirmedBooking {
  return {
    id: 'b',
    providerId: 'p1',
    providerName: 'Lashes by Temi',
    serviceName: 'Classic infill',
    bookingDate: '2026-12-05',
    bookingTime: '11:00',
    status: BookingStatus.COMPLETED,
    ...overrides,
  } as ConfirmedBooking;
}

const temi = { id: 'p1', name: 'Lashes by Temi' };
const kemi = { id: 'p2', name: 'Kemi Studio' };

describe('lastVisitLine', () => {
  it('says what they had and when', () => {
    expect(lastVisitLine(booking({}))).toBe('Classic infill · last on 5 Dec');
  });

  it('says only when, with no service name', () => {
    expect(lastVisitLine(booking({ serviceName: '  ' }))).toBe('Last on 5 Dec');
  });
});

describe('bookAgainRows', () => {
  it('lists each artist once, most recent visit first, with that visit', () => {
    const past = [
      booking({ id: 'a', providerId: 'p2', serviceName: 'Gel extensions', bookingDate: '2026-12-10' }),
      booking({ id: 'b', providerId: 'p1', bookingDate: '2026-12-05' }),
      booking({ id: 'c', providerId: 'p2', serviceName: 'Older visit', bookingDate: '2026-11-01' }),
    ];
    expect(bookAgainRows([temi, kemi], past)).toEqual([
      { provider: kemi, line: 'Gel extensions · last on 10 Dec' },
      { provider: temi, line: 'Classic infill · last on 5 Dec' },
    ]);
  });

  it('never counts a cancelled booking or a no-show as a visit', () => {
    const past = [
      booking({ id: 'a', status: BookingStatus.CANCELLED, bookingDate: '2026-12-20' }),
      booking({ id: 'b', providerId: 'p2', status: BookingStatus.NO_SHOW }),
      booking({ id: 'c', providerId: 'p2', status: BookingStatus.PROVIDER_NO_SHOW }),
      booking({ id: 'd', bookingDate: '2026-12-05' }),
    ];
    expect(bookAgainRows([temi, kemi], past)).toEqual([{ provider: temi, line: 'Classic infill · last on 5 Dec' }]);
  });

  it('leaves out an artist who is no longer live, and stops at the row limit', () => {
    const many = Array.from({ length: BOOK_AGAIN_ROWS + 2 }, (_, i) => ({ id: `p${i}`, name: `A${i}` }));
    const past = many.map((p, i) => booking({ id: `b${i}`, providerId: p.id }));
    expect(bookAgainRows(many, past)).toHaveLength(BOOK_AGAIN_ROWS);
    expect(bookAgainRows([], [booking({})])).toEqual([]);
  });
});
