jest.mock('../utils/logger', () => ({
  reportError: jest.fn(),
  logger: { error: jest.fn(), warn: jest.fn(), log: jest.fn() },
}));
jest.mock('../lib/supabase', () => ({ supabase: {} }));

import { logger, reportError } from '../utils/logger';
import { toUserMessageAllowingDbGuard } from '../utils/userFacingError';
import { BookingRefusedError } from '../services/database/services';

const ALREADY_ON =
  'That email is already on CERVICED. Send them your booking link so they can book you themselves.';

beforeEach(() => jest.clearAllMocks());

// A guard we raised ourselves, worded for the person, is the app saying no on
// purpose: an email that already has an account, a second stamp the same day.
// The person is shown it; the log gets a warning, never a red error box or a
// Sentry event.
describe('a refusal the database raised on purpose', () => {
  it('reaches the provider word for word from the add-booking function', () => {
    const err = new BookingRefusedError(ALREADY_ON, 'P0001');
    expect(toUserMessageAllowingDbGuard(err, 'Could not add this booking.', 'AddBookingScreen.submit'))
      .toBe(ALREADY_ON);
    expect(reportError).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith('[AddBookingScreen.submit] refused:', ALREADY_ON);
  });

  it('reaches the provider word for word from an RPC', () => {
    const guard = { code: 'P0001', message: 'They already have a stamp for today', details: null, hint: null };
    expect(toUserMessageAllowingDbGuard(guard, 'The stamp didn’t save.', 'ClientLoyaltySection.addStamp'))
      .toBe(guard.message);
    expect(reportError).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith('[ClientLoyaltySection.addStamp] refused:', guard.message);
  });
});

describe('a failure that points at a real problem is still reported', () => {
  it('reports a guard worded for a developer, and shows the translation', () => {
    const guard = { code: 'P0001', message: 'Invalid status transition: completed -> confirmed' };
    const shown = toUserMessageAllowingDbGuard(guard, 'fallback', 'ctx');
    expect(shown).not.toBe(guard.message);
    expect(reportError).toHaveBeenCalledWith(guard, 'ctx');
  });

  it('reports anything that is not one of our guards', () => {
    const err = new BookingRefusedError('Missing booking details.');
    expect(toUserMessageAllowingDbGuard(err, 'Could not add this booking.', 'ctx'))
      .toBe('Could not add this booking.');
    expect(reportError).toHaveBeenCalledWith(err, 'ctx');
  });
});
