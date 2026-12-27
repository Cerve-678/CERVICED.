import { lastVisitServiceIds } from '../features/bookings/previouslyBooked';
import { BookingStatus, type ConfirmedBooking } from '../types/booking';

function booking(over: Partial<ConfirmedBooking>): ConfirmedBooking {
  return {
    id: Math.random().toString(36).slice(2),
    providerId: 'prov-1',
    serviceId: 'svc-a',
    bookingDate: '2026-11-12',
    bookingTime: '14:00',
    status: BookingStatus.COMPLETED,
    ...over,
  } as ConfirmedBooking;
}

describe('lastVisitServiceIds', () => {
  it('returns every service from the latest completed visit, and none from earlier ones', () => {
    const ids = lastVisitServiceIds([
      booking({ serviceId: 'svc-old', bookingDate: '2026-09-01' }),
      booking({ serviceId: 'svc-a', bookingDate: '2026-11-12', bookingTime: '14:00' }),
      booking({ serviceId: 'svc-b', bookingDate: '2026-11-12', bookingTime: '15:00' }),
    ], 'prov-1');
    expect([...ids].sort()).toEqual(['svc-a', 'svc-b']);
  });

  it('skips a cancelled or no-show booking that is newer than the last visit', () => {
    const ids = lastVisitServiceIds([
      booking({ serviceId: 'svc-a', bookingDate: '2026-11-12' }),
      booking({ serviceId: 'svc-x', bookingDate: '2026-12-01', status: BookingStatus.CANCELLED }),
      booking({ serviceId: 'svc-y', bookingDate: '2026-12-05', status: BookingStatus.NO_SHOW }),
    ], 'prov-1');
    expect([...ids]).toEqual(['svc-a']);
  });

  it('ignores visits to other providers', () => {
    const ids = lastVisitServiceIds([
      booking({ serviceId: 'svc-a', bookingDate: '2026-11-12' }),
      booking({ providerId: 'prov-2', serviceId: 'svc-z', bookingDate: '2026-12-20' }),
    ], 'prov-1');
    expect([...ids]).toEqual(['svc-a']);
  });

  it('is empty when the client has never finished a visit with them', () => {
    expect(lastVisitServiceIds([
      booking({ status: BookingStatus.UPCOMING, bookingDate: '2027-01-03' }),
    ], 'prov-1').size).toBe(0);
    expect(lastVisitServiceIds([], 'prov-1').size).toBe(0);
  });
});
