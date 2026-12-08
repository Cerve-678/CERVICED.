import React from 'react';
import { render } from '@testing-library/react-native';
import { View } from 'react-native';
import type { PageStyleKey } from '../constants/pageStyles';
import { encodeThemeKey } from '../constants/providerThemes';
import { mapProviderProfileData } from '../features/providers/profileMapper';
import type { ProviderProfileData } from '../features/providers/profileTypes';
import { ProviderPageSheet } from '../features/providers/page/ProviderPageSheet';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import type { PageBlockKey } from '../features/providers/page/sectionOrder';

jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));

function providerOn(style: PageStyleKey, sectionOrder: PageBlockKey[] | null, linkOnly = false): ProviderProfileData {
  const mapped = mapProviderProfileData({
    slug: 'studio-o',
    display_name: 'Studio O',
    service_category: 'Lashes',
    about_text: 'Lashes in Hackney.',
    profile_theme: encodeThemeKey('app', undefined, undefined, undefined, style),
    section_order: sectionOrder,
    services: [{
      id: 'service-1', category_name: 'Lashes', category_description: null, name: 'Classic set',
      price: '40', duration_minutes: 90, description: null, images: [], add_ons: [],
    }],
  } as any);
  return { ...mapped, isLinkOnly: linkOnly };
}

function renderSheet(provider: ProviderProfileData) {
  const ref = { current: null };
  return render(
    <ProviderPageSheet
      provider={provider}
      palette={buildProviderPagePalette(provider)}
      isLinkOnly={provider.isLinkOnly}
      takingBookings
      closureReason={null}
      minHeight={0}
      renderServices={() => <View testID="price-list" />}
      additionalInfo={{ groups: [], goodToKnow: [], directions: '' } as any}
      contactDetails={{} as any}
      reviews={[]}
      reviewsLoading={false}
      openingHours={null}
      openingHoursLoading={false}
      workPortfolio={[{ id: 'p1', image_url: 'https://x/p1.jpg' } as any]}
      venuePortfolio={[]}
      portfolioLoading={false}
      policyPages={[]}
      policyEdges={{}}
      jumpTargets={[]}
      aboutCardRef={ref}
      policiesSectionRef={ref}
      servicesSectionRef={ref}
      reviewsSectionRef={ref}
      policyPagesRef={ref}
      onScrollToSection={() => {}}
      onAboutCollapse={() => {}}
      onOpenPolicyStory={() => {}}
      onOpenPolicyImage={() => {}}
      onOpenReviews={() => {}}
      onContactLink={() => {}}
      onPublicContactLink={() => {}}
      onGetInTouch={() => {}}
      onOpenImage={() => {}}
    />,
  );
}

const blockOrder = (root: ReturnType<typeof renderSheet>) =>
  root.queryAllByTestId(/^page-block-/).map(node => String(node.props['testID']).replace('page-block-', ''));

describe('the page in the provider\'s order', () => {
  it('is the style\'s own order with nothing saved', () => {
    const order = blockOrder(renderSheet(providerOn('velvet', null)));
    expect(order.indexOf('about')).toBeLessThan(order.indexOf('services'));
    expect(order.indexOf('services')).toBeLessThan(order.indexOf('reviews'));
    expect(order.indexOf('hoursContact')).toBeLessThan(order.indexOf('photos'));
    expect(order[order.length - 1]).toBe('ownSections');
  });

  it('puts Photos first on a work-first style', () => {
    expect(blockOrder(renderSheet(providerOn('posy', null)))[0]).toBe('photos');
  });

  it('draws Reviews then Photos first when the provider put them there', () => {
    expect(blockOrder(renderSheet(providerOn('velvet', ['reviews', 'photos']))).slice(0, 2)).toEqual(['reviews', 'photos']);
  });

  it('has no Reviews and shows the specialities on a link-only page, whatever the order', () => {
    const root = renderSheet(providerOn('velvet', ['reviews', 'services'], true));
    const order = blockOrder(root);
    expect(order).not.toContain('reviews');
    expect(order[0]).toBe('services');
    expect(root.queryByTestId('price-list')).toBeNull();
  });

  it('draws Classic\'s About and Policies card once, at About\'s place', () => {
    const order = blockOrder(renderSheet(providerOn('classic', ['services', 'policies', 'reviews', 'about'])));
    expect(order.filter(key => key === 'about')).toHaveLength(1);
    expect(order).not.toContain('policies');
    expect(order.indexOf('services')).toBeLessThan(order.indexOf('about'));
  });

  it('keeps Latte\'s Book bar at the very foot', () => {
    const root = renderSheet(providerOn('latte', ['ownSections', 'photos']));
    const seen: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === 'string') { seen.push(node); return; }
      if (!node || typeof node !== 'object') return;
      const el = node as { props?: Record<string, unknown>; children?: unknown[] | null };
      const id = el.props?.['testID'];
      if (typeof id === 'string' && id.startsWith('page-block-')) seen.push(id);
      for (const child of el.children ?? []) walk(child);
    };
    walk(root.toJSON());
    const lastBlock = seen.map((item, i) => (item.startsWith('page-block-') ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    const price = seen.findIndex(item => item.includes('£40'));
    expect(lastBlock).toBeGreaterThan(-1);
    expect(price).toBeGreaterThan(lastBlock);
  });
});
