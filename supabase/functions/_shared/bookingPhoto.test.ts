import { pickBookingPhoto, type PortfolioPhoto } from './bookingPhoto.ts';

const photo = (over: Partial<PortfolioPhoto>): PortfolioPhoto => ({
  image_url: 'https://x.supabase.co/storage/v1/object/public/portfolio/a.jpg',
  service_id: null,
  hero_order: null,
  is_featured: false,
  ...over,
});

describe('pickBookingPhoto', () => {
  it('prefers a photo of the booked service', () => {
    const photos = [
      photo({ image_url: 'https://h/1.jpg', hero_order: 1 }),
      photo({ image_url: 'https://s/lashes.jpg', service_id: 'svc-1' }),
    ];
    expect(pickBookingPhoto(photos, 'svc-1')).toBe('https://s/lashes.jpg');
  });

  it('falls back to the hero picks in order, then featured, then newest', () => {
    expect(pickBookingPhoto([photo({ image_url: 'https://h/2.jpg', hero_order: 2 }), photo({ image_url: 'https://h/1.jpg', hero_order: 1 })], null)).toBe('https://h/1.jpg');
    expect(pickBookingPhoto([photo({ image_url: 'https://n.jpg' }), photo({ image_url: 'https://f.jpg', is_featured: true })], null)).toBe('https://f.jpg');
    expect(pickBookingPhoto([photo({ image_url: 'https://newest.jpg' }), photo({ image_url: 'https://older.jpg' })], 'svc-9')).toBe('https://newest.jpg');
  });

  it('shows nothing rather than a link an email cannot load', () => {
    expect(pickBookingPhoto([], 'svc-1')).toBeNull();
    expect(pickBookingPhoto([photo({ image_url: 'file:///x.jpg' }), photo({ image_url: null })], null)).toBeNull();
  });
});
