import React from 'react';
import { render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import {
  BLUR_TILE_LIMIT,
  BlurHero,
  BlurPolicies,
  BlurTiles,
  blurAboutParts,
  blurGhostSize,
  blurNavOrder,
  blurTileWord,
  blurWords,
} from '../features/providers/heroes/BlurHero';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#C8141E',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('blur'),
});

describe('Blur (owner, 2026-12-09, after the Gills café page)', () => {
  it('has its own top, titles, policies, rows, tiles, circled Book and marble, used by no other fixed style', () => {
    const blur = getPageStyle('blur');
    const own = { hero: 'blurTop', heading: 'blurCaps', policies: 'blurLines', serviceLayout: 'blurRows', buttonShape: 'blurCircle', photoLayout: 'blurTiles', pagePattern: 'marble' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(blur[part as keyof typeof blur]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'blur')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(blur.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.blurPage).map(s => s.key)).toEqual(['blur']);
    expect(heroPhotoPickLimit(blur)).toBe(1);
    expect(wantsSectionLinks(blur)).toBe(true);
    expect(policiesBringOwnSurface(blur)).toBe(true);
    expect(serviceCardSurface(blur, { card: '#FFFFFF', accent: '#C8141E', sheet: '#F5F4F2' })).toMatchObject({ backgroundColor: 'transparent', borderBottomWidth: 1, borderRadius: 0 });
  });

  it('places the rest of the name big and what they do and where small, all from their own details', () => {
    expect(blurWords('halo', 'lash', 'Lashes · Brows', 'Hackney, London')).toEqual({
      big: 'lash',
      small: ['lashes', 'brows', 'hackney, london'],
      feature: 'LASHES',
    });
    // A one-word name: the first thing they do takes the big place, and isn't said twice.
    expect(blurWords('halo', '', 'Lashes · Brows', '')).toEqual({ big: 'lashes', small: ['brows'], feature: 'LASHES' });
    expect(blurWords('halo', '', '', '')).toEqual({ big: '', small: [], feature: '' });
  });

  it('blurs the first word as big as the mockup, smaller when it would not fit', () => {
    expect(blurGhostSize('HALO', 324)).toBe(128);
    expect(blurGhostSize('MCKENZIE', 324)).toBeLessThan(128);
    expect(blurGhostSize('MCKENZIE', 324) * 8 * 0.5).toBeLessThanOrEqual(324);
    expect(blurGhostSize('HALO', 0)).toBe(0);
  });

  it('links Services and Policies, then circles "book", then About', () => {
    const { before, after } = blurNavOrder([{ key: 'about' }, { key: 'services' }, { key: 'policies' }, { key: 'reviews' }] as const);
    expect(before.map(t => t.key)).toEqual(['services', 'policies']);
    expect(after.map(t => t.key)).toEqual(['about']);
    const top = render(
      <BlurHero name="Halo Lash" kicker="Lashes · Brows" location="Hackney" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null} onBookNow={() => {}} />,
    );
    expect(top.getByText('book')).toBeTruthy();
    expect(top.getByText('services')).toBeTruthy();
    expect(top.getByLabelText('Halo Lash')).toBeTruthy();
  });

  it('has no "book" on a link-only page, where there is nothing to book', () => {
    const top = render(
      <BlurHero name="Halo" kicker="" location="" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null} tabs={[{ key: 'about', onPress: () => {} }]} />,
    );
    expect(top.queryByText('book')).toBeNull();
  });

  it('splits the About into its first sentence and the rest', () => {
    expect(blurAboutParts('A small lash studio. Classic and volume sets. Brows too.')).toEqual({ lead: 'A small lash studio.', rest: 'Classic and volume sets. Brows too.' });
    expect(blurAboutParts('Just one sentence')).toEqual({ lead: 'Just one sentence', rest: '' });
    expect(blurAboutParts(null)).toEqual({ lead: '', rest: '' });
  });

  it('puts a short word from each caption on its tile, three at most', () => {
    expect(blurTileWord('Brow lamination and tint')).toBe('BROW LAMINATION');
    expect(blurTileWord(null)).toBe('');
    const tiles = render(
      <BlurTiles
        items={['Sets', 'Brows', 'Studio', 'More'].map((caption, i) => ({ id: `p${i}`, uri: `https://x/${i}.jpg`, caption }))}
        accent="#C8141E"
      />,
    );
    expect(tiles.getAllByRole('imagebutton')).toHaveLength(BLUR_TILE_LIMIT);
    expect(tiles.getByText('BROWS')).toBeTruthy();
    expect(tiles.queryByText('MORE')).toBeNull();
  });

  it('shows every policy with its words, none folded away', () => {
    const root = render(
      <BlurPolicies rows={[{ label: 'Deposit', value: '£15 when you book' }, { label: 'Cancellation', value: '48 hours notice' }]} ink="#111111" sub="#555555" />,
    );
    expect(root.getByText('DEPOSIT')).toBeTruthy();
    expect(root.getByText('£15 when you book')).toBeTruthy();
    expect(root.getByText('48 hours notice')).toBeTruthy();
  });

  it('titles a section in spaced capitals, readers hearing the plain title', () => {
    const services = render(<PageSectionHeading section="services" palette={palette('#F5F4F2')} />);
    expect(services.getByText('SERVICES')).toBeTruthy();
    expect(services.getByLabelText('Services')).toBeTruthy();
  });
});
