import React from 'react';
import { render } from '@testing-library/react-native';
import { getPageStyle } from '../constants/pageStyles';
import type { PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderLinenHoursContact, ProviderParlourHoursContact, ProviderPinstripeHoursContact } from '../features/providers/ProviderProfileSections';

const palette = (style: string): PageStylePalette => ({
  text: '#1F1A1C', sub: '#5A5156', border: '#CCCCCC', separator: '#EEEEEE',
  background: '#F6F4F5', cardBackground: '#F6F4F5', accent: '#6B2D4A',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle(style),
});
const contact = { instagram: 'halo.lash', tiktok: 'halo.tok' } as never;
const props = { contact, openingHours: null, onOpenLink: jest.fn(), onOpenPublicLink: jest.fn(), onGetInTouch: jest.fn() };

// These styles write contact as bare words, no icon or label, so a bare
// @handle would read the same for Instagram and TikTok (owner, 2026-12-23).
it('Parlour names the app before each handle', () => {
  const page = render(<ProviderParlourHoursContact {...props} palette={palette('parlour')} />);
  expect(page.getByText('Instagram @halo.lash')).toBeTruthy();
  expect(page.getByText('TikTok @halo.tok')).toBeTruthy();
});

it('Pinstripe names the app before each handle', () => {
  const page = render(<ProviderPinstripeHoursContact {...props} palette={palette('pinstripe')} />);
  expect(page.getByText('Instagram @halo.lash')).toBeTruthy();
  expect(page.getByText('TikTok @halo.tok')).toBeTruthy();
});

it('Linen names the app before each handle', () => {
  const page = render(<ProviderLinenHoursContact {...props} palette={palette('linen')} />);
  expect(page.getByText('Instagram @halo.lash')).toBeTruthy();
  expect(page.getByText('TikTok @halo.tok')).toBeTruthy();
});
