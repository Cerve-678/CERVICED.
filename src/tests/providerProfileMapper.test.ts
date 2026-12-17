import { mapProviderProfileData } from '../features/providers/profileMapper';

describe('mapProviderProfileData', () => {
  it('builds a profile view model without mutating the database image order', () => {
    const images = [
      { url: 'second.jpg', sort_order: 2 },
      { url: 'first.jpg', sort_order: 1 },
    ];
    const provider = {
      slug: 'studio-a',
      display_name: 'Studio A',
      service_category: 'Hair',
      rating: '4.8',
      services: [{
        id: 'service-1',
        category_name: 'Cuts',
        category_description: 'Precision cuts',
        name: 'Cut and finish',
        price: '45',
        duration_minutes: 60,
        description: null,
        images,
        add_ons: [{ id: 'addon-1', name: 'Treatment', price: '10', description: null, is_active: true }],
      }],
    } as any;

    const result = mapProviderProfileData(provider);
    const cutServices = result.categories['Cuts']!;

    expect(cutServices[0]!.images).toEqual([{ uri: 'first.jpg' }, { uri: 'second.jpg' }]);
    expect(images.map(image => image.url)).toEqual(['second.jpg', 'first.jpg']);
    expect(cutServices[0]!.addOns).toEqual([{ id: 'addon-1', name: 'Treatment', price: 10, description: '', extraMinutes: 0 }]);
  });

  it('carries the stated payment methods and accessibility tags through for the profile', () => {
    const result = mapProviderProfileData({
      slug: 'studio-b',
      display_name: 'Studio B',
      service_category: 'Hair',
      services: [],
      preferred_payment_methods: ['cash', 'bank_transfer'],
      accessibility_notes: 'Wheelchair accessible|Parking available',
    } as any);
    expect(result.paymentMethods).toEqual(['cash', 'bank_transfer']);
    expect(result.accessibilityTags).toEqual(['Wheelchair accessible', 'Parking available']);

    const none = mapProviderProfileData({ slug: 's', display_name: 'S', service_category: 'Hair', services: [] } as any);
    expect(none.paymentMethods).toEqual([]);
  });

  it('carries the public How to get there through, trimmed, and empty when unset', () => {
    const result = mapProviderProfileData({
      slug: 'studio-c',
      display_name: 'Studio C',
      service_category: 'Hair',
      services: [],
      public_directions: '  2 minutes from Hackney Central.  ',
    } as any);
    expect(result.publicDirections).toBe('2 minutes from Hackney Central.');

    const none = mapProviderProfileData({ slug: 's', display_name: 'S', service_category: 'Hair', services: [] } as any);
    expect(none.publicDirections).toBe('');
  });

  it('takes online payment only once Stripe payouts are switched on', () => {
    const base = { slug: 'studio-c', display_name: 'Studio C', service_category: 'Nails', services: [] };
    expect(mapProviderProfileData({ ...base, stripe_payouts_enabled: true } as any).takesOnlinePayment).toBe(true);
    expect(mapProviderProfileData({ ...base, stripe_payouts_enabled: false } as any).takesOnlinePayment).toBe(false);
    // An older cached row without the field is treated as not set up yet.
    expect(mapProviderProfileData(base as any).takesOnlinePayment).toBe(false);
  });

  it('reads the provider\'s own section order, and no usable order as none', () => {
    const base = { slug: 'studio-c', display_name: 'Studio C', service_category: 'Hair', services: [] };
    expect(mapProviderProfileData({ ...base, section_order: ['reviews', 'photos'] } as any).sectionOrder).toEqual(['reviews', 'photos']);
    expect(mapProviderProfileData({ ...base, section_order: null } as any).sectionOrder).toBeNull();
    expect(mapProviderProfileData({ ...base, section_order: ['junk'] } as any).sectionOrder).toBeNull();
    expect(mapProviderProfileData(base as any).sectionOrder).toBeNull();
  });

  it('reads the provider\'s own section names, and drops anything that isn\'t one', () => {
    const base = { slug: 'studio-c', display_name: 'Studio C', service_category: 'Hair', services: [] };
    expect(mapProviderProfileData({ ...base, section_titles: { services: ' The Menu ', faq: 'Questions', reviews: '' } } as any).sectionTitles)
      .toEqual({ services: 'The Menu' });
    expect(mapProviderProfileData({ ...base, section_titles: null } as any).sectionTitles).toBeNull();
    expect(mapProviderProfileData({ ...base, section_titles: ['The Menu'] } as any).sectionTitles).toBeNull();
    expect(mapProviderProfileData(base as any).sectionTitles).toBeNull();
  });
});
