// A provider moving a booking can offer a time outside their own hours, past
// their booking window or sooner than their minimum notice, after the app asks
// them. Adding a booking by hand and offering a waitlist slot already worked
// that way.
import { supabase } from '../lib/supabase';
import { providerOfferRescheduleOutsideHours } from '../services/database/reschedule';
import { offerAnywayQuestion } from '../features/bookings/rescheduleOffer';
import { ownRuleRefused } from '../features/bookings/waitlist';
import { setLanguage } from '../i18n/languageStore';

jest.mock('../lib/supabase', () => ({
  supabase: { rpc: jest.fn() },
  clearCachedReads: jest.fn(),
}));

const rpc = supabase.rpc as unknown as jest.Mock;

describe('asking before offering a time outside their hours', () => {
  beforeEach(() => setLanguage('en'));
  const ask = (slots: { date: string; times: string[] }[]) => offerAnywayQuestion('hours', slots, 'Ada');

  it('names the time when it is the only one offered', () => {
    expect(ask([{ date: '2026-12-29', times: ['20:00'] }])).toEqual({
      title: 'Outside your hours',
      message: "29/12/2026 at 8:00pm runs outside your working hours. Offer it to Ada anyway?",
    });
  });

  it('does not blame one time when several are offered', () => {
    const several = 'At least one of these times runs outside your working hours. Offer them to Ada anyway?';
    expect(ask([{ date: '2026-12-29', times: ['14:00', '20:00'] }]).message).toBe(several);
    expect(ask([
      { date: '2026-12-29', times: ['14:00'] },
      { date: '2026-12-30', times: ['20:00'] },
    ]).message).toBe(several);
  });
});

describe('asking before going past their booking window or notice', () => {
  beforeEach(() => setLanguage('en'));

  it('says the date is further ahead than clients can book them', () => {
    expect(offerAnywayQuestion('window', [{ date: '2027-03-01', times: ['14:00'] }], 'Ada')).toEqual({
      title: 'Past your booking window',
      message: '01/03/2027 at 2:00pm is further ahead than clients can book you. Offer it to Ada anyway?',
    });
    expect(offerAnywayQuestion('window', [{ date: '2027-03-01', times: ['14:00', '15:00'] }], 'Ada').message)
      .toBe('At least one of these dates is further ahead than clients can book you. Offer them to Ada anyway?');
  });

  it('says the time is sooner than the notice they ask for', () => {
    expect(offerAnywayQuestion('notice', [{ date: '2026-12-23', times: ['09:00'] }], 'Ada')).toEqual({
      title: 'Sooner than your notice',
      message: '23/12/2026 at 09:00am is sooner than the notice you ask clients for. Offer it to Ada anyway?',
    });
  });

  it('reads which rule the database refused for, and nothing else', () => {
    const refused = (message: string, code = 'P0001') => ownRuleRefused({ code, message });
    expect(refused("This appointment is outside the provider's working hours")).toBe('hours');
    expect(refused('This service has to start by 3:30pm')).toBe('hours');
    expect(refused("Booking is outside this provider's booking window")).toBe('window');
    expect(refused("This appointment does not meet the provider's minimum notice")).toBe('notice');
    expect(refused('Provider is unavailable on this date')).toBeNull();
    expect(refused('That time is no longer available')).toBeNull();
    expect(refused("Booking is outside this provider's booking window", '42501')).toBeNull();
    expect(ownRuleRefused(null)).toBeNull();
  });
});

describe('sending the offer once they have said yes', () => {
  const offer = {
    bookingId: 'b1',
    slots: [{ date: '2026-12-29', times: ['20:00'] }],
    note: 'Sorry!',
    cancelIfDeclined: true,
    answeringRequest: true,
  };

  it('sends the same offer, marked as outside their hours', async () => {
    rpc.mockResolvedValueOnce({ error: null });
    await providerOfferRescheduleOutsideHours(offer);
    expect(rpc).toHaveBeenCalledWith('provider_offer_reschedule_outside_hours', {
      p_booking_id: 'b1',
      p_slots: offer.slots,
      p_note: 'Sorry!',
      p_cancel_if_declined: true,
      p_answering_request: true,
    });
  });

  it('throws what the database refused it for', async () => {
    const refusal = { code: 'P0001', message: 'That time is no longer available' };
    rpc.mockResolvedValueOnce({ error: refusal });
    await expect(providerOfferRescheduleOutsideHours(offer)).rejects.toBe(refusal);
  });
});
