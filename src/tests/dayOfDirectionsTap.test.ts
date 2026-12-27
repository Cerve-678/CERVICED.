// "Today at 1:30pm with Ria Nails. Tap for directions." — the tap must reach
// Maps. A push carries `action` in its data; the in-app list has the row's
// metadata. Each hop that passes it on is checked as source, as
// notificationRouting.test.ts does, since it only means anything against a
// live navigator.
import fs from 'fs';
import path from 'path';
import { opensDirections } from '../features/notifications/dayOfDirections';

const read = (...p: string[]) => fs.readFileSync(path.join(__dirname, '..', '..', ...p), 'utf8');

describe('opensDirections', () => {
  it('is true for the on-the-day reminder whose address is out, from a push or the list', () => {
    expect(opensDirections({ type: 'booking_reminder', action: 'directions' })).toBe(true);
    expect(opensDirections({ type: 'booking_reminder', metadata: { reminder_timing: 'day_of', action: 'directions' } })).toBe(true);
  });

  it('is false when the address is not out yet, for a home visit, and for other reminders', () => {
    expect(opensDirections({ type: 'booking_reminder', action: 'booking' })).toBe(false);
    expect(opensDirections({ type: 'booking_reminder', metadata: { reminder_timing: '24h' } })).toBe(false);
    expect(opensDirections({ type: 'booking_confirmed', action: 'directions' })).toBe(false);
    expect(opensDirections({})).toBe(false);
  });
});

describe('the tap reaches Maps', () => {
  it('the push carries the action', () => {
    expect(read('supabase', 'functions', 'send-push-notification', 'index.ts')).toMatch(/action:\s*\n?\s*typeof payload\.record\.metadata\?\.\['action'\] === 'string'/);
  });

  it('a push tap and a list tap both ask Bookings to open directions', () => {
    expect(read('src', 'services', 'notificationTapHandler.ts')).toContain('openDirections: opensDirections(data)');
    expect(read('src', 'screens', 'shared', 'NotificationsScreen.tsx')).toContain('openDirections: opensDirections(notification)');
  });

  it('Bookings hands it to the booking, which opens Maps once its address has loaded', () => {
    expect(read('src', 'screens', 'client', 'BookingsScreen.tsx')).toContain("navigation.navigate('BookingDetail', { bookingId: booking.id, openDirections: route.params?.openDirections || undefined })");
    const detail = read('src', 'screens', 'client', 'BookingDetailScreen.tsx');
    expect(detail).toContain('route.params?.openDirections');
    expect(detail).toMatch(/openDirectionsDoneRef\.current = true;\s*\n\s*openInMaps\(booking\)/);
  });
});
