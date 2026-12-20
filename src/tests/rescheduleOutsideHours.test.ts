// A provider moving a booking can offer a time outside their own hours, after
// the app asks them. Adding a booking by hand and offering a waitlist slot
// already worked that way.
import { supabase } from '../lib/supabase';
import { providerOfferRescheduleOutsideHours } from '../services/database/reschedule';
import { outsideHoursQuestion } from '../features/bookings/rescheduleOffer';
import { setLanguage } from '../i18n/languageStore';

jest.mock('../lib/supabase', () => ({
  supabase: { rpc: jest.fn() },
  clearCachedReads: jest.fn(),
}));

const rpc = supabase.rpc as unknown as jest.Mock;

describe('asking before offering a time outside their hours', () => {
  beforeEach(() => setLanguage('en'));

  it('names the time when it is the only one offered', () => {
    expect(outsideHoursQuestion([{ date: '2026-12-29', times: ['20:00'] }], 'Ada'))
      .toBe("29/12/2026 at 8:00pm runs outside your working hours. Offer it to Ada anyway?");
  });

  it('does not blame one time when several are offered', () => {
    const several = 'At least one of these times runs outside your working hours. Offer them to Ada anyway?';
    expect(outsideHoursQuestion([{ date: '2026-12-29', times: ['14:00', '20:00'] }], 'Ada')).toBe(several);
    expect(outsideHoursQuestion([
      { date: '2026-12-29', times: ['14:00'] },
      { date: '2026-12-30', times: ['20:00'] },
    ], 'Ada')).toBe(several);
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
