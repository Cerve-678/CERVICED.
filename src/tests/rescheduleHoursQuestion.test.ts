// Moving a booking to a time that overlaps its own (4pm to 5pm, on a day that
// ends at 5) was offered without a word, because the database doesn't hold
// that time and so never checks it. The owner, 2026-12-20: they should still
// be told it's outside their working hours.
import { readFileSync } from 'fs';
import { join } from 'path';

jest.mock('../services/databaseService', () => ({
  __esModule: true,
  getAvailabilityDateBundle: jest.fn(),
}));

const PROVIDER = '11111111-1111-4111-8111-111111111111';
const SERVICE = '22222222-2222-4222-8222-222222222222';
const DATE = '2027-01-12';
const DOW = new Date(`${DATE}T12:00:00`).getDay();

function load(extra: Record<string, unknown> = {}) {
  const db = require('../services/databaseService');
  db.getAvailabilityDateBundle.mockReset();
  db.getAvailabilityDateBundle.mockResolvedValue({
    settings: null, isBlocked: false, overrides: [], legacyRows: [],
    windowRows: [{ day_of_week: DOW, start_time: '09:00:00', end_time: '17:00:00' }],
    serviceBuffer: null,
    ...extra,
  });
  const { AvailabilityService } = require('../services/AvailabilityService');
  return (times: string[], length = 60): Promise<boolean> =>
    AvailabilityService.offersTimeOutsideHours(PROVIDER, [{ date: DATE, times }], length, SERVICE);
}

describe('whether a time a provider offers runs outside their hours', () => {
  it('is yes when it ends after they close or starts before they open', async () => {
    const outside = load();
    expect(await outside(['16:30'])).toBe(true);
    expect(await outside(['08:30'])).toBe(true);
    expect(await outside(['10:00', '20:00'])).toBe(true);
  });

  it('is no inside the hours, up to the minute they close', async () => {
    const outside = load();
    expect(await outside(['09:00', '16:00'])).toBe(false);
    expect(await outside(['16:30'], 30)).toBe(false);
  });

  it('is yes on a weekday they never work, and past the service\'s latest start', async () => {
    expect(await load({ windowRows: [] })(['10:00'])).toBe(true);
    expect(await load({ serviceBuffer: { id: SERVICE, buffer_before_mins: null, buffer_after_mins: null, latest_start_time: '14:00:00' } })(['15:00'])).toBe(true);
  });

  it('goes by hours set for that one day', async () => {
    const late = load({ overrides: [{ is_closed: false, start_time: '12:00:00', end_time: '21:00:00' }] });
    expect(await late(['19:00'])).toBe(false);
    expect(await late(['10:00'])).toBe(true);
  });

  it('leaves a blocked or closed day to the offer itself, which refuses it', async () => {
    expect(await load({ isBlocked: true })(['10:00'])).toBe(false);
    expect(await load({ overrides: [{ is_closed: true, start_time: null, end_time: null }] })(['10:00'])).toBe(false);
  });

  it('is asked before the offer is sent, not only when the database refuses', () => {
    const screen = readFileSync(join(__dirname, '../screens/provider/ProviderBookingDetailScreen.tsx'), 'utf8');
    const check = screen.indexOf('if (!outsideHours && await runsOutsideHours())');
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(screen.indexOf('await respondToRescheduleRequest('));
    expect(check).toBeLessThan(screen.indexOf('await upsertProviderRescheduleRequest('));
  });
});
