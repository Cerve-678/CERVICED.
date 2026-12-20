import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { contrastRatio } from '../constants/providerThemes';
import { customPageStyle, DEFAULT_CUSTOM_CHOICES, withPart } from '../constants/customPageStyle';
import { policiesBringOwnSurface } from '../features/providers/ProfilePageStyle';
import { APP_FONTS } from '../constants/appFonts';
import { STICKER_BODY, STICKER_MEDIUM, StickerPolicies, stickerColours } from '../features/providers/heroes/StickerPolicies';

describe('Numbered Stickers, Custom only (owner, 2026-12-19, round five, after the "steal my fonts" sticker collage)', () => {
  it('keep their colours readable on a light page and a dark one', () => {
    for (const page of ['#E9E8EC', '#FFFFFF', '#1C1B1F', '#29292B']) {
      const colours = stickerColours('#5FE1E8', page);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colours.soft, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onAccent, colours.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('number the policies in order on their own stickers', () => {
    const { getByText } = render(
      <StickerPolicies
        rows={[{ label: 'Deposit', value: '£20 to book' }, { label: 'Late', value: '15 minutes' }, { label: 'Cancelling', value: '48 hours' }]}
        colours={stickerColours('#5FE1E8', '#E9E8EC')}
      />,
    );
    for (const [n, label] of [['1', 'Deposit'], ['2', 'Late'], ['3', 'Cancelling']] as const) {
      expect(getByText(n)).toBeTruthy();
      expect(getByText(label)).toBeTruthy();
    }
    expect(StyleSheet.flatten(getByText('Deposit').props['style']).fontFamily).toBe(STICKER_MEDIUM);
  });

  it('are drawn on their own, without a card behind them', () => {
    expect(policiesBringOwnSurface(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'dieCut')))).toBe(true);
  });

  it('use no font the app does not load', () => {
    for (const font of [STICKER_BODY, STICKER_MEDIUM]) expect(Object.keys(APP_FONTS)).toContain(font);
  });
});
