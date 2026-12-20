import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PAGE_STYLES, heroPhotoSlotAspect } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { customPageStyle, DEFAULT_CUSTOM_CHOICES, withPart } from '../constants/customPageStyle';
import { policiesBringOwnSurface } from '../features/providers/ProfilePageStyle';
import { APP_FONTS } from '../constants/appFonts';
import { STICKER_BODY, STICKER_MEDIUM, STICKER_THIN, DieCut, StickerHero, StickerPolicies, stickerColours } from '../features/providers/heroes/StickerHero';
import { zineSecond } from '../features/providers/heroes/ZineHero';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

const hero = (props: Partial<React.ComponentProps<typeof StickerHero>> = {}) => (
  <StickerHero
    name="Lashes by Temi"
    phrase="Lashes & brows"
    location="Peckham, London"
    accent="#5FE1E8"
    page="#E9E8EC"
    tick={null}
    details={null}
    {...props}
  />
);

describe('Sticker, Custom only (owner, 2026-12-19, round five, after the "steal my fonts" sticker collage)', () => {
  it('keeps its colours readable on a light page and a dark one', () => {
    for (const page of ['#E9E8EC', '#FFFFFF', '#1C1B1F', '#29292B']) {
      const colours = stickerColours('#5FE1E8', page);
      expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colours.soft, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onAccent, colours.accent)).toBeGreaterThanOrEqual(4.5);
    }
    // The second colour is Zine's, so the two read as one family.
    expect(stickerColours('#5FE1E8', '#E9E8EC').second).toBe(zineSecond('#5FE1E8'));
  });

  it('writes the name in lowercase, as the poster does', () => {
    const { getAllByText, queryAllByText, getByLabelText } = render(hero());
    expect(getAllByText(/temi$/).length).toBeGreaterThan(0);
    expect(queryAllByText(/Lashes|Temi/)).toHaveLength(0);
    expect(getByLabelText('Lashes by Temi')).toBeTruthy();
  });

  it('cuts the white edge round the words, not above them', () => {
    const { getAllByText } = render(<DieCut text="temi" type={{ fontSize: 40 }} colour="#EE8AD8" edge={9} />);
    const copies = getAllByText('temi', { includeHiddenElements: true }).map(node => StyleSheet.flatten(node.props['style']));
    const words = copies.filter(style => style.color === '#EE8AD8');
    const edge = copies.filter(style => style.color === '#FFFFFF');
    expect(words).toHaveLength(1);
    // The words sit inside 9pt of padding; every copy must start there too.
    for (const style of edge) expect(style).toMatchObject({ position: 'absolute', left: 9, right: 9, top: 9 });
    // Rings all the way in from the edge, so thin letters leave no gap.
    const reach = edge.map(style => Math.hypot(style.transform[0].translateX, style.transform[1].translateY));
    for (const distance of [9, 6.5, 4, 1.5]) expect(reach.some(r => Math.abs(r - distance) < 0.15)).toBe(true);
  });

  it('only shows the @handle sticker when they have an Instagram handle', () => {
    expect(render(hero()).queryAllByText(/xoxo/)).toHaveLength(0);
    expect(render(hero({ handle: 'lashesbytemi' })).getAllByText('@lashesbytemi xoxo').length).toBeGreaterThan(0);
  });

  it('books from book now, and leaves it out where nothing can be booked', () => {
    const onBookNow = jest.fn();
    fireEvent.press(render(hero({ onBookNow })).getByText('book now'));
    expect(onBookNow).toHaveBeenCalledTimes(1);
    expect(render(hero()).queryByText('book now')).toBeNull();
  });

  it('opens the photo a wall tile shows, cycling their photos across the wall', () => {
    const onOpenPhoto = jest.fn();
    const { getAllByRole } = render(hero({ photoUris: ['a.jpg', 'b.jpg'], onOpenPhoto }));
    const tiles = getAllByRole('imagebutton');
    expect(tiles).toHaveLength(12);
    fireEvent.press(tiles[3]!);
    expect(onOpenPhoto).toHaveBeenCalledWith(1);
  });

  it('puts their cut-out in the corner, else their photo of them, else nothing', () => {
    const images = (el: ReturnType<typeof render>) => el.UNSAFE_root.findAll(node => typeof node.props['source']?.uri === 'string').map(node => node.props['source'].uri as string);
    expect(images(render(hero({ cutoutUri: 'https://x/me.png', portraitUri: 'https://x/face.jpg' })))).toContain('https://x/me.png');
    expect(images(render(hero({ cutoutUri: 'https://x/me.png', portraitUri: 'https://x/face.jpg' })))).not.toContain('https://x/face.jpg');
    expect(images(render(hero({ portraitUri: 'https://x/face.jpg' })))).toContain('https://x/face.jpg');
    expect(images(render(hero()))).toHaveLength(0);
  });

  it('numbers the policies in order on their own stickers', () => {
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
    const title = StyleSheet.flatten(getByText('Deposit').props['style']);
    expect(title.fontFamily).toBe('Jost-Medium');
  });

  it('draws the stickers on their own, without a card behind them', () => {
    expect(policiesBringOwnSurface(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'dieCut')))).toBe(true);
  });

  it('crops picked photos to a wall tile', () => {
    const style = customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'sticker'));
    expect(heroPhotoSlotAspect(style.hero, 0, 6)).toBeCloseTo(130 / 186);
    expect(PAGE_STYLES.some(s => s.hero === 'dieCutTop')).toBe(false);
  });

  it('is drawn on the page, passed their handle, and starts below the buttons', () => {
    expect(read('features/providers/ProfileHero.tsx')).toMatch(/case "dieCutTop":/);
    expect(read('features/providers/page/ProviderPageHero.tsx')).toMatch(/instagramHandle=\{instagramHandle\(provider\.instagram/);
    expect(read('features/providers/page/heroTopPadding.ts')).toMatch(/"dieCutTop"/);
    expect(read('screens/provider/BrandingScreen.tsx')).toMatch(/liveStyle\.hero === 'dieCutTop'/);
  });

  it('uses no font the app does not load', () => {
    for (const font of [STICKER_THIN, STICKER_BODY, STICKER_MEDIUM]) expect(Object.keys(APP_FONTS)).toContain(font);
  });
});
