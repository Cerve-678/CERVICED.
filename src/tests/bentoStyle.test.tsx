import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { View } from 'react-native';
import { PAGE_STYLES, getPageStyle, isPageStyleKey } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import {
  BentoBox,
  bentoColours,
  bentoNameLines,
  bentoPolicyCells,
  bentoTagLines,
} from '../features/providers/heroes/BentoHero';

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
    // Its pill over the photo links to the sections.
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
    expect(long.size).toBeGreaterThanOrEqual(34);
    expect(long.size).toBeLessThanOrEqual(72);
  });

  it('colours the tiles with theirs and keeps the titles readable on the page', () => {
    const light = bentoColours('#F7C9D4', '#F6EDEF');
    expect(light.tile).toBe('#F7C9D4');
    expect(contrastRatio(light.title, '#F6EDEF')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.buttonInk, light.button)).toBeGreaterThanOrEqual(4.5);
    const dark = bentoColours('#F7C9D4', '#1A1617');
    expect(contrastRatio(dark.line, '#1A1617')).toBeGreaterThanOrEqual(3);
  });

  it('mixes a glow and a heart in after the first policy', () => {
    expect(bentoPolicyCells(['a', 'b', 'c']).map(cell => cell.kind)).toEqual(['policy', 'glow', 'heart', 'policy', 'policy']);
    expect(bentoPolicyCells([]).length).toBe(0);
  });

  it('shows each service as a numbered tile and opens the one picked', () => {
    const picked: number[] = [];
    let menu = false;
    const root = render(
      <BentoBox
        services={[{ id: 1, name: 'Classic Sets', price: '55' }, { id: 2, name: 'Volume Sets', price: '75' }]}
        pickedId={1}
        onPick={id => picked.push(id)}
        menuLabel="See the full menu"
        onMenu={() => { menu = true; }}
        accent="#F7C9D4"
        page="#F6EDEF"
      />,
    );
    fireEvent(root.UNSAFE_getAllByType(View)[0]!, 'layout', { nativeEvent: { layout: { width: 354, height: 300 } } });
    expect(root.getByText('classic sets')).toBeTruthy();
    expect(root.getByText('2/')).toBeTruthy();
    fireEvent.press(root.getByLabelText('Volume Sets, £75'));
    expect(picked).toEqual([2]);
    fireEvent.press(root.getByText('SEE THE FULL MENU'));
    expect(menu).toBe(true);
  });

  it('titles a section in big capitals, read out as the plain title', () => {
    const root = render(<PageSectionHeading section="services" palette={palette('#F6EDEF')} />);
    expect(root.getByText('SERVICES')).toBeTruthy();
    expect(root.getByLabelText('Services')).toBeTruthy();
  });
});
