import React from 'react';
import { Modal, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { CUSTOM_PHOTO_LAYOUTS, DEFAULT_CUSTOM_CHOICES, customPageStyle } from '../constants/customPageStyle';
import { ProviderPortfolioSection } from '../features/providers/ProviderProfileSections';
import type { PageStyle } from '../constants/pageStyles';
import type { PageStylePalette } from '../features/providers/ProfilePageStyle';

const palette = (pageStyle: PageStyle): PageStylePalette => ({
  background: '#F5EEE9', cardBackground: '#FFFFFF', text: '#1E1B19', sub: '#6B625C',
  border: '#DDD5CE', separator: '#E6DED7', accent: '#8E5D66', pageStyle,
} as PageStylePalette);

const photos = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `p${i}`, image_url: `https://x.test/${i}.jpg`, caption: null, service_id: null })) as never;

const section = (pageStyle: PageStyle, count: number) =>
  render(
    <ProviderPortfolioSection items={photos(count)} palette={palette(pageStyle)} onOpenImage={jest.fn()} tonal={{ name: 'Amara' }} glaze={{ name: 'Amara' }} />,
  );

describe('See all on the portfolio (owner, 2026-12-19: some page styles had none)', () => {
  it.each(PAGE_STYLES.map(s => [s.key, s] as const))('%s opens every photo from its portfolio', (_key, style) => {
    const root = section(style, 12);
    expect(root.UNSAFE_getByType(Modal).props['visible']).toBe(false);
    fireEvent.press(root.getByText(/^see all 12$/i));
    expect(root.UNSAFE_getByType(Modal).props['visible']).toBe(true);
  });

  it.each(CUSTOM_PHOTO_LAYOUTS.map(o => o.key))('Custom with the %s photos has it too', photosKey => {
    const root = section(customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, photos: photosKey }), 12);
    expect(root.getByText(/^see all 12$/i)).toBeTruthy();
  });

  it('leaves it out when every photo already shows', () => {
    for (const key of ['slate', 'maison', 'tonal', 'spotlight', 'reel'] as const) {
      expect(section(getPageStyle(key), 2).queryByText(/^see all/i)).toBeNull();
    }
  });

  // Parlour too: beside the link, "Recent Work" broke onto two lines on a phone (owner, 2026-12-20).
  it('keeps the centred titles and Parlour\'s tall capitals alone on their row, the link under the photos', () => {
    for (const key of ['zebra', 'reel', 'afterglow', 'pinstripe', 'parlour'] as const) {
      const root = section(getPageStyle(key), 12);
      const heading = root.getByTestId('portfolio-styled-heading');
      expect(StyleSheet.flatten(heading.props['style'])).toMatchObject({ flexGrow: 1 });
      const row = heading.parent?.parent;
      expect(root.getByText(/^see all 12$/i)).toBeTruthy();
      expect(row?.findAll(n => n.props?.['accessibilityRole'] === 'button') ?? []).toHaveLength(0);
    }
  });
});
