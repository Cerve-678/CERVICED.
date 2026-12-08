jest.mock('../lib/supabase', () => ({
  supabase: {},
  clearCachedReads: jest.fn(),
}));

import { mapExternalBookingRow } from '../services/database/bookings';

const entry = {
  id: 'e1',
  client_id: 'c1',
  provider_id: 'p1',
  booking_date: '2026-12-20',
  start_time: '14:00:00',
  service_label: 'Lashes',
  created_at: '2026-12-08T10:00:00Z',
};

const provider = {
  id: 'p1',
  slug: 'p1-slug',
  display_name: 'Lash Studio',
  logo_url: null,
  logo_framing: null,
  location_text: 'Leeds',
  business_type: null,
  external_booking_url: null as string | null,
  website: null as string | null,
  has_gone_live: false,
  is_active: true,
  is_claimed: false,
  source: 'scraped',
};

describe('mapExternalBookingRow', () => {
  it('live link-only provider keeps its booking url and is not a listing', () => {
    const row = mapExternalBookingRow({
      ...entry,
      provider: {
        ...provider,
        has_gone_live: true,
        is_claimed: true,
        source: 'manual',
        external_booking_url: 'https://fresha.com/a/lash-studio',
        website: 'https://lashstudio.co.uk',
      },
    });
    expect(row.provider?.is_listing).toBe(false);
    expect(row.provider?.external_booking_url).toBe('https://fresha.com/a/lash-studio');
  });

  it('active unclaimed listing is shown with its website as the link', () => {
    const row = mapExternalBookingRow({
      ...entry,
      provider: { ...provider, website: 'https://example.as.me/' },
    });
    expect(row.provider?.is_listing).toBe(true);
    expect(row.provider?.display_name).toBe('Lash Studio');
    expect(row.provider?.external_booking_url).toBe('https://example.as.me/');
  });

  it('inactive listing has no provider', () => {
    const row = mapExternalBookingRow({
      ...entry,
      provider: { ...provider, is_active: false, website: 'https://example.as.me/' },
    });
    expect(row.provider).toBeNull();
  });

  it('claimed listing not live yet has no provider', () => {
    const row = mapExternalBookingRow({
      ...entry,
      provider: { ...provider, is_claimed: true, website: 'https://example.as.me/' },
    });
    expect(row.provider).toBeNull();
  });
});
