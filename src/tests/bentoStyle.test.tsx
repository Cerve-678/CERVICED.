import React from 'react';
import { render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, isPageStyleKey } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import {
  bentoColours,
  bentoNameLines,
  bentoPolicyCells,
  bentoTagLines,
} from '../features/providers/heroes/BentoHero';
import { antonWidth } from '../features/providers/heroes/antonFit';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#F7C9D4',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('bentoBox'),
});

describe('Bento (owner, 2026-12-09, after the Madison Glow studio site)', () => {
  it('has its own top, titles, policies, service box and Book block, used by no other fixed style', () => {
    const bento = getPageStyle('bentoBox');
    const own = { hero: 'bentoTop', heading: 'bentoCaps', policies: 'bentoTiles', serviceLayout: 'bentoMenu', buttonShape: 'bentoBlock' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(bento[part as keyof typeof bento]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'bentoBox')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(bento.name).toBe('Bento');
    expect(bento.barePage).toBe(true);
    // Its pill above the photo links to the sections.
    expect(wantsSectionLinks(bento)).toBe(true);
    expect(policiesBringOwnSurface(bento)).toBe(true);
    expect(serviceCardSurface(bento, { card: '#FFFFFF', accent: '#F7C9D4', sheet: '#F6EDEF' })).toMatchObject({ borderWidth: 1.5, borderRadius: 20, backgroundColor: 'transparent' });
  });

  it('keeps the old removed Bento key unknown, so a page saved with it still falls back', () => {
    expect(isPageStyleKey('bento')).toBe(false);
    expect(isPageStyleKey('bentoBox')).toBe(true);
  });

  it('writes what they do and where as short lines, each with a full stop', () => {
    expect(bentoTagLines('LASHES · BROWS', 'Hackney, London')).toEqual(['LASHES.', 'BROWS.', 'HACKNEY, LONDON.']);
    expect(bentoTagLines('NAILS', '')).toEqual(['NAILS.']);
    expect(bentoTagLines('', '')).toEqual([]);
  });

  it('keeps a short name on one line and splits a long one into two even lines', () => {
    expect(bentoNameLines('HALO', 354).lines).toEqual(['HALO']);
    const long = bentoNameLines('THE EXTRAORDINARY LASH COMPANY', 354);
    expect(long.lines).toEqual(['THE EXTRAORDINARY', 'LASH COMPANY']);
    expect(long.size).toBeGreaterThanOrEqual(28);
    expect(long.size).toBeLessThanOrEqual(72);
  });

  it('fits a name with wide letters inside the photo instead of running off it (owner, 2026-12-09)', () => {
    for (const name of ['MWAH MAKEUP', 'WOW BROWS & LASHES MANCHESTER', 'HALO LASH & BROW']) {
      const { lines, size } = bentoNameLines(name, 354);
      for (const line of lines) expect(antonWidth(line, size, -0.6)).toBeLessThanOrEqual(354);
    }
  });

  it('colours the tiles with theirs and keeps the titles readable on the page', () => {
    const light = bentoColours('#F7C9D4', '#F6EDEF');
    expect(light.tile).toBe('#F7C9D4');
    expect(contrastRatio(light.title, '#F6EDEF')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.buttonInk, light.button)).toBeGreaterThanOrEqual(4.5);
    const dark = bentoColours('#F7C9D4', '#1A1617');
    expect(contrastRatio(dark.line, '#1A1617')).toBeGreaterThanOrEqual(3);
    // On a dark page Book is their colour as picked, its word readable on it.
    const black = bentoColours('#000000', '#1A1617');
    expect(black.button).toBe('#000000');
    expect(contrastRatio(black.buttonInk, black.button)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps a glow and a heart among the policies, after the first (owner, 2026-12-09: "keep the heart and the other thing")', () => {
    expect(bentoPolicyCells(['a', 'b', 'c']).map(cell => cell.kind)).toEqual(['policy', 'glow', 'heart', 'policy', 'policy']);
    expect(bentoPolicyCells([]).length).toBe(0);
  });

  it('titles a section in big capitals, read out as the plain title', () => {
    const root = render(<PageSectionHeading section="services" palette={palette('#F6EDEF')} />);
    expect(root.getByText('SERVICES')).toBeTruthy();
    expect(root.getByLabelText('Services')).toBeTruthy();
  });
});
