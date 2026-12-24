import { pickBookingPhoto } from './bookingPhoto.ts';

describe('pickBookingPhoto', () => {
  it("shows the booked service's first photo, in the provider's order", () => {
    expect(pickBookingPhoto([
      { url: 'https://s/second.jpg', sort_order: 1 },
      { url: 'https://s/first.jpg', sort_order: 0 },
    ])).toBe('https://s/first.jpg');
  });

  it('puts a photo with no order after the ordered ones', () => {
    expect(pickBookingPhoto([
      { url: 'https://s/unordered.jpg', sort_order: null },
      { url: 'https://s/ordered.jpg', sort_order: 3 },
    ])).toBe('https://s/ordered.jpg');
  });

  it('shows nothing when the service has no photo of its own', () => {
    expect(pickBookingPhoto([])).toBeNull();
  });

  it('shows nothing rather than a link an email cannot load', () => {
    expect(pickBookingPhoto([{ url: 'file:///x.jpg', sort_order: 0 }, { url: null, sort_order: 1 }])).toBeNull();
  });
});
