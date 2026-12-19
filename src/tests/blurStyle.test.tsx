import React from 'react';
import { act } from '@testing-library/react-native';
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import {
  BLUR_PHOTO_HOLD_MS,
  BLUR_TILE_LIMIT,
  BlurHero,
  BlurPolicies,
  BlurTiles,
  blurAboutParts,
  blurGhostSize,
  blurNameParts,
  blurNavOrder,
  blurTileWord,
  blurWords,
  nextBlurPhoto,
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
    // Up to four photos beside what they do, taking turns (owner, 2026-12-10).
    expect(heroPhotoPickLimit(blur)).toBe(4);
    expect(wantsSectionLinks(blur)).toBe(true);
    expect(policiesBringOwnSurface(blur)).toBe(true);
    expect(serviceCardSurface(blur, { card: '#FFFFFF', accent: '#C8141E', sheet: '#F5F4F2' })).toMatchObject({ backgroundColor: 'transparent', borderBottomWidth: 1, borderRadius: 0 });
  });

  it('cycles the photo beside what they do through their picks, and opens the one showing (owner, 2026-12-10)', () => {
    expect(nextBlurPhoto(0, 3)).toBe(1);
    expect(nextBlurPhoto(2, 3)).toBe(0);
    expect(nextBlurPhoto(0, 0)).toBe(0);
    jest.useFakeTimers();
    try {
      const opened: number[] = [];
      const top = render(
        <BlurHero name="Halo Lash" kicker="Lashes" location="" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null}
          photoUris={['a.jpg', 'b.jpg', 'c.jpg']} onOpenPhoto={index => opened.push(index)} />,
      );
      const photo = () => top.getByLabelText('Halo Lash featured work');
      fireEvent.press(photo());
      act(() => { jest.advanceTimersByTime(BLUR_PHOTO_HOLD_MS); });
      fireEvent.press(photo());
      act(() => { jest.advanceTimersByTime(BLUR_PHOTO_HOLD_MS * 2); });
      fireEvent.press(photo());
      expect(opened).toEqual([0, 1, 0]);
    } finally {
      jest.useRealTimers();
    }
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

  it('keeps a last letter or two beside the first word instead of across the page (owner, 2026-12-19: "Aestheticsby N")', () => {
    expect(blurNameParts('aestheticsby n')).toEqual({ first: 'aestheticsby n', rest: '' });
    expect(blurNameParts('halo lash & brow')).toEqual({ first: 'halo', rest: 'lash & brow' });
    expect(blurNameParts('nails by jo')).toEqual({ first: 'nails', rest: 'by jo' });
    expect(blurNameParts('halo')).toEqual({ first: 'halo', rest: '' });
    expect(blurNameParts('  ')).toEqual({ first: '', rest: '' });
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
      <BlurHero name="Halo Lash" kicker="Lashes · Brows" location="Hackney" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null} photoUris={[]} onBookNow={() => {}} />,
    );
    expect(top.getByText('book')).toBeTruthy();
    expect(top.getByText('services')).toBeTruthy();
    expect(top.getByLabelText('Halo Lash')).toBeTruthy();
  });

  it('gives every Anton line on the top room for a capital, so an all-caps name is not cut off at the top on iPhone', () => {
    // Owner, 2026-12-10: "the all caps blur template cuts off at the top".
    // React Native on iOS puts a line shorter than Anton's natural height
    // (1.5 of the size) with its baseline at the line's foot, less the
    // descent, and draws nothing above the line's top. Anton's capitals stand
    // 1760/2048 of the size and its descent is 674/2048, so a line under
    // 1.19 of the size cuts the tops of capitals off.
    const top = render(
      <BlurHero name="HALO LASH" kicker="Lashes · Brows" location="Hackney" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null} photoUris={[]} onBookNow={() => {}} />,
    );
    const wrap = top.UNSAFE_root.findAll(node => typeof node.props['onLayout'] === 'function')[0]!;
    fireEvent(wrap, 'layout', { nativeEvent: { layout: { width: 390, height: 400, x: 0, y: 0 } } });
    const anton = top.UNSAFE_root.findAllByType(Text)
      .map(node => StyleSheet.flatten(node.props['style'] as StyleProp<TextStyle>) ?? {})
      .filter(style => style.fontFamily === 'Anton-Regular' && typeof style.fontSize === 'number');
    expect(anton.length).toBeGreaterThanOrEqual(3);
    for (const style of anton) {
      expect((style.lineHeight ?? 0) / style.fontSize!).toBeGreaterThanOrEqual((1760 + 674) / 2048);
    }
  });

  it('has no "book" on a link-only page, where there is nothing to book', () => {
    const top = render(
      <BlurHero name="Halo" kicker="" location="" accent="#C8141E" heroText="#0D0D0D" tick={null} details={null} tabs={[{ key: 'about', onPress: () => {} }]} photoUris={[]} />,
    );
    expect(top.queryByText('book')).toBeNull();
  });

  it('splits the About into its first sentence and the rest', () => {
    expect(blurAboutParts('A small lash studio. Classic and volume sets. Brows too.')).toEqual({ lead: 'A small lash studio.', rest: 'Classic and volume sets. Brows too.' });
    expect(blurAboutParts('Just one sentence')).toEqual({ lead: 'Just one sentence', rest: '' });
    expect(blurAboutParts(null)).toEqual({ lead: '', rest: '' });
    // A line break ends the first sentence too.
    expect(blurAboutParts('Welcome \n\nBeauty meets precision. We tailor every treatment.')).toEqual({ lead: 'Welcome', rest: 'Beauty meets precision. We tailor every treatment.' });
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
