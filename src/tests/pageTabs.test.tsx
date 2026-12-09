import React from 'react';
import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';
import { getPageStyle } from '../constants/pageStyles';
import { encodeThemeKey, parseThemeKey, SHEET_BG } from '../constants/providerThemes';
import { mapProviderProfileData } from '../features/providers/profileMapper';
import type { ProviderProfileData } from '../features/providers/profileTypes';
import { ProviderPageSheet } from '../features/providers/page/ProviderPageSheet';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { splitTabbedOrder, usePageTabs, usesPageTabs } from '../features/providers/page/pageTabs';
import { PAGE_BLOCK_KEYS } from '../features/providers/page/sectionOrder';

jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));

const tabsOn = (style: Parameters<typeof encodeThemeKey>[4], selfies = false, nameCase: 'lower' | null = null) =>
  encodeThemeKey('app', undefined, undefined, undefined, style, undefined, undefined, undefined, false, undefined, nameCase, selfies, true);

describe('Work and Services tabs: the saved choice', () => {
  it('saves the tabs on any style as an eleventh part and reads them back', () => {
    for (const style of ['classic', 'latte', 'cover', 'arc'] as const) {
      expect(tabsOn(style).split('|')[10]).toBe('tabs');
      expect(parseThemeKey(tabsOn(style)).pageTabs).toBe(true);
      expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, style)).pageTabs).toBe(false);
    }
  });

  it('keeps the lettering and the selfie sign-off in their own parts beside it', () => {
    expect(parseThemeKey(tabsOn('classic', true, 'lower'))).toEqual(
      expect.objectContaining({ nameCase: 'lower', selfies: true, pageTabs: true }),
    );
    const tabsOnly = parseThemeKey(tabsOn('classic'));
    expect(tabsOnly).toEqual(expect.objectContaining({ nameCase: null, selfies: false, pageTabs: true }));
  });

  it('leaves a key without the tabs exactly as it was before they existed', () => {
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'classic', undefined, undefined, undefined, false, undefined, null, true))
      .toBe(`app|${SHEET_BG}|blend|rounded|classic|melt||none||selfies`);
  });

  it('marks the style only when it is switched on', () => {
    expect(getPageStyle('cover', undefined, undefined, false, null, false, true).pageTabs).toBe(true);
    expect(getPageStyle('cover').pageTabs).toBeFalsy();
  });

  it('is never drawn on a link-only page, which has no price list for Services', () => {
    const style = getPageStyle('cover', undefined, undefined, false, null, false, true);
    expect(usesPageTabs(style, false)).toBe(true);
    expect(usesPageTabs(style, true)).toBe(false);
  });
});

describe('Work and Services tabs: what goes where', () => {
  it('puts photos, reviews and hours and contact under Work, the price list under Services, notes as cards', () => {
    expect(splitTabbedOrder(PAGE_BLOCK_KEYS, false)).toEqual({
      top: ['about'],
      notes: ['policies', 'policyPictures', 'additionalInfo', 'ownSections'],
      // Their photos first: Work opens on the grid.
      work: ['photos', 'reviews', 'hoursContact'],
      services: ['services'],
    });
  });

  it('keeps the provider\'s own order inside each part', () => {
    const split = splitTabbedOrder(['ownSections', 'hoursContact', 'about', 'reviews', 'photos', 'policies', 'services'], true);
    expect(split.work).toEqual(['hoursContact', 'reviews', 'photos']);
    expect(split.notes).toEqual(['ownSections', 'policies']);
  });
});

function provider(linkOnly = false): ProviderProfileData {
  const mapped = mapProviderProfileData({
    slug: 'studio-o',
    display_name: 'Studio O',
    service_category: 'Lashes',
    about_text: 'Lashes in Hackney.',
    profile_theme: tabsOn('cover'),
    profile_sections: { faq: [{ question: 'Can I wear mascara?', answer: 'Not on extensions.' }], aftercare: 'Keep them dry for a day.' },
    services: [{
      id: 'service-1', category_name: 'Lashes', category_description: null, name: 'Classic set',
      price: '40', duration_minutes: 90, description: null, images: [], add_ons: [],
    }],
  } as any);
  return { ...mapped, isLinkOnly: linkOnly };
}

function renderSheet(p: ProviderProfileData) {
  const ref = { current: null };
  return render(
    <ProviderPageSheet
      provider={p}
      palette={buildProviderPagePalette(p)}
      isLinkOnly={p.isLinkOnly}
      takingBookings
      closureReason={null}
      minHeight={0}
      renderServices={() => <View testID="price-list" />}
      additionalInfo={{ groups: [], goodToKnow: '', directions: '' } as any}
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

const hidden = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never)?.display === 'none';

describe('Work and Services tabs on the page', () => {
  it('opens on Work, with Services drawn but hidden until its tab is tapped', () => {
    const root = renderSheet(provider());
    const all = { includeHiddenElements: true };
    expect(hidden(root.getByTestId('page-pane-work', all))).toBe(false);
    expect(hidden(root.getByTestId('page-pane-services', all))).toBe(true);
    // Drawn, so Book can still find it, but not shown.
    expect(root.getByTestId('price-list', all)).toBeTruthy();
    expect(root.queryByTestId('price-list')).toBeNull();
    fireEvent.press(root.getByTestId('page-tab-services'));
    expect(hidden(root.getByTestId('page-pane-services', all))).toBe(false);
    expect(hidden(root.getByTestId('page-pane-work', all))).toBe(true);
    expect(root.getByTestId('price-list')).toBeTruthy();
  });

  it('shows each of their own sections as a card that opens in place', () => {
    const root = renderSheet(provider());
    // The card shows their first question; the section itself waits until it's opened.
    expect(root.getByText('Can I wear mascara?')).toBeTruthy();
    expect(root.queryByText('Not on extensions.')).toBeNull();
    const faqBody = () => root.getByTestId('page-note-faq');
    expect(faqBody()).toBeTruthy();
    expect(root.getByTestId('page-note-aftercare')).toBeTruthy();
    fireEvent.press(faqBody());
    expect(root.getByTestId('page-note-faq').props['accessibilityState']).toEqual({ expanded: true });
    expect(root.getByText('Not on extensions.')).toBeTruthy();
  });

  it('draws a link-only page in one, as before', () => {
    const root = renderSheet(provider(true));
    expect(root.queryByTestId('page-tab-services')).toBeNull();
    expect(root.queryByTestId('page-block-about')).toBeTruthy();
  });
});

describe('Work and Services tabs: going to a section', () => {
  it('shows the tab a section is in before scrolling to it, and only when it has to', () => {
    const services = { current: {} as never };
    const reviews = { current: {} as never };
    const policies = { current: {} as never };
    const policyPages = { current: null };
    const { result } = renderHook(() => usePageTabs(true, { services, reviews, policies, policyPages }));
    let moved = false;
    act(() => { moved = result.current.reveal(services.current); });
    expect(moved).toBe(true);
    expect(result.current.tab).toBe('services');
    act(() => { moved = result.current.reveal(services.current); });
    expect(moved).toBe(false);
    act(() => { moved = result.current.reveal(reviews.current); });
    expect(moved).toBe(true);
    expect(result.current.tab).toBe('work');
    act(() => { moved = result.current.reveal(policies.current); });
    expect(moved).toBe(true);
    expect(result.current.note).toBe('policies');
  });

  it('does nothing on a page without the tabs', () => {
    const services = { current: {} as never };
    const none = { current: null };
    const { result } = renderHook(() => usePageTabs(false, { services, reviews: none, policies: none, policyPages: none }));
    expect(result.current.reveal(services.current)).toBe(false);
  });
});
