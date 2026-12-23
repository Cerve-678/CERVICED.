import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { APP_FONTS } from '../constants/appFonts';
import { contrastRatio, toHsl } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  ZINE_MARKER, ZineAbout, ZineHero, ZineNotes, ZineTagMe, ZineTitle,
  halftoneDots, tornPoints, zineColours, zineHeavyLines, zineSecond, zineTitleParts,
} from '../features/providers/heroes/ZineHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const CHALK = zineColours('#5FE1E8', '#29292B');

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

describe('Zine (owner, 2026-12-19, round five, after the birthday-sale collage poster)', () => {
  it('has its own top, titles, policies, strips, Book and pattern, used by no other fixed style', () => {
    const style = getPageStyle('zine');
    const own = { hero: 'zineTop', heading: 'zineCaps', policies: 'zineNotes', serviceLayout: 'zineStrips', buttonShape: 'zineSticker', pagePattern: 'chalk' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'zine')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.zinePage).map(s => s.key)).toEqual(['zine']);
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
    // The strip is drawn inside the card, so the card itself has no box.
    expect(serviceCardSurface(style, { card: '#323234', accent: '#5FE1E8', sheet: '#29292B' })).toMatchObject({ backgroundColor: 'transparent', borderWidth: 0 });
  });

  it('opens charcoal with a cyan, as the poster it is after', () => {
    expect(getPageStyle('zine').ownColours).toEqual({ backdrop: '#29292B', card: '#323234', accent: '#5FE1E8', sheet: '#29292B' });
  });

  it('runs their words, the menu, the rules, what is good to know, their lists, hours and contact, then the work', () => {
    expect(resolveBlockOrder(null, getPageStyle('zine')).slice(0, 7)).toEqual(['about', 'services', 'policies', 'additionalInfo', 'ownSections', 'hoursContact', 'photos']);
  });

  it('loads the felt-tip at start-up', () => {
    expect(ZINE_MARKER).toBe('PermanentMarker-Regular');
    expect(Object.keys(APP_FONTS)).toContain(ZINE_MARKER);
  });

  it('turns their colour round the wheel for the second colour: a cyan gives a pink', () => {
    const [cyan] = toHsl('#5FE1E8');
    const [second, s] = toHsl(zineSecond('#5FE1E8'));
    expect(Math.abs(((second - cyan + 1) % 1) - 130 / 360)).toBeLessThan(0.01);
    expect(s).toBeGreaterThan(0.5);
    // A colour with no hue to turn gets the poster's own pink.
    for (const grey of ['#888888', '#000000', '#FFFFFF']) expect(zineSecond(grey)).toBe('#EE8AD8');
  });

  it('reads on the charcoal and on a pale page, Book and the sticker included', () => {
    for (const page of ['#29292B', '#E6E4E0', '#FFFFFF']) {
      const colours = zineColours('#5FE1E8', page);
      expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colours.accent, colours.ground)).toBeGreaterThanOrEqual(3);
    }
    for (const accent of ['#5FE1E8', '#F3E35A', '#3B1F6B', '#FF8A5B', '#111111']) {
      const colours = zineColours(accent, '#29292B');
      expect(contrastRatio(colours.onAccent, accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.onSecond, colours.second)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('fits the heavy capitals to the room without breaking a word, three lines at most', () => {
    expect(zineHeavyLines('WELCOME TO', 350, 62)).toEqual({ lines: ['WELCOME TO'], size: 62 });
    const name = zineHeavyLines('LASHES BY NIA', 350, 78);
    expect(name.size).toBe(78);
    expect(name.lines.join(' ')).toBe('LASHES BY NIA');
    const long = zineHeavyLines('THE BEAUTY ROOM OF PECKHAM AND BRIXTON', 350, 78);
    expect(long.lines.length).toBeLessThanOrEqual(3);
    for (const line of long.lines) expect(line.length * long.size * 0.5).toBeLessThanOrEqual(350 + long.size * 0.5 * 12);
    const oneWord = zineHeavyLines('MINKSBYFIFIILASHES', 350, 78);
    expect(oneWord.lines).toEqual(['MINKSBYFIFIILASHES']);
    expect(oneWord.size * 0.5 * 18).toBeLessThanOrEqual(350);
  });

  it('tears paper within its box, and fades the halftone out from its middle', () => {
    for (const shape of ['torn', 'strip'] as const) {
      for (const point of tornPoints(shape, 320, 64).split(' ')) {
        const [x, y] = point.split(',').map(Number);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(320);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(64);
      }
    }
    const dots = halftoneDots(300, 330, 186, 125, 11);
    expect(dots.length).toBeGreaterThan(50);
    const near = dots.reduce((a, b) => (Math.hypot(a.x - 186, a.y - 125) < Math.hypot(b.x - 186, b.y - 125) ? a : b));
    const far = dots.reduce((a, b) => (Math.hypot(a.x - 186, a.y - 125) > Math.hypot(b.x - 186, b.y - 125) ? a : b));
    expect(near.r).toBeGreaterThan(far.r);
  });

  it('draws the top: WELCOME TO, the whole name, where they are, and Book now', () => {
    const onBook = jest.fn();
    const { getByText, getByLabelText, queryByText } = render(
      <ZineHero name="Lashes by Nia" phrase="Lashes & brows" location="Peckham" accent="#5FE1E8" page="#29292B" onBookNow={onBook} tick={null} details={null} />,
    );
    expect(getByText('WELCOME TO')).toBeTruthy();
    expect(getByLabelText('Lashes by Nia')).toBeTruthy();
    expect(getByText('peckham.')).toBeTruthy();
    // What they do, in felt-tip on the collage (the plum copy, over its white edge).
    expect(getByText('lashes & brows', { includeHiddenElements: false })).toBeTruthy();
    // No cut-out and no photo: nothing to point "the artist" at.
    expect(queryByText('the artist')).toBeNull();
    fireEvent.press(getByText('BOOK NOW'));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('keeps the name whole, never split at its "by"', () => {
    const { getByText } = render(<ZineHero name="Nails" phrase="" location="" accent="#5FE1E8" page="#29292B" tick={null} details={null} />);
    expect(getByText('NAILS')).toBeTruthy();
  });

  it('sticks their cut-out on with a white edge, or else frames a photo, with "the artist" pointing at it', () => {
    const cut = render(<ZineHero name="Nia" phrase="Lashes" location="Peckham" accent="#5FE1E8" page="#29292B" cutoutUri="https://x.co/cutout-1.png" photoUri="https://x.co/p.jpg" tick={null} details={null} />);
    expect(cut.getByText('the artist', { includeHiddenElements: false })).toBeTruthy();
    expect(cut.queryByLabelText(/Featured work/)).toBeNull();
    const photo = render(<ZineHero name="Nia" phrase="Lashes" location="Peckham" accent="#5FE1E8" page="#29292B" photoUri="https://x.co/p.jpg" onOpenPhoto={jest.fn()} tick={null} details={null} />);
    expect(photo.getByText('the artist', { includeHiddenElements: false })).toBeTruthy();
    // A photo that isn't a PNG cut-out is never drawn as one.
    const notCut = render(<ZineHero name="Nia" phrase="" location="" accent="#5FE1E8" page="#29292B" cutoutUri="https://x.co/me.jpg" tick={null} details={null} />);
    expect(notCut.queryByText('the artist')).toBeNull();
  });

  it('leaves Book off a page nothing can be booked on', () => {
    const { queryByText } = render(<ZineHero name="Glow" phrase="" location="" accent="#5FE1E8" page="#29292B" tick={null} details={null} />);
    expect(queryByText('BOOK NOW')).toBeNull();
  });

  it('titles its sections as the poster, the last word in their colour', () => {
    expect(zineTitleParts('services', null)).toEqual(['The', 'Menu']);
    expect(zineTitleParts('policies', null)).toEqual(['The', 'Rules']);
    expect(zineTitleParts('keyInfo', null)).toEqual(['Before you', 'come']);
    expect(zineTitleParts('custom', 'Hair prep')).toEqual(['Hair', 'prep']);
    expect(zineTitleParts('custom', 'Prep')).toEqual(['', 'Prep']);
    const { getByText } = render(<ZineTitle section="services" custom={null} title="Services" colours={CHALK} />);
    expect(StyleSheet.flatten(getByText('MENU').props['style']).color).toBe(CHALK.accent);
  });

  it('pins each policy as a taped note with its name in felt-tip', () => {
    const rows = [{ label: 'Deposit', value: '£20 to book.' }, { label: 'Running late', value: '15 minutes grace.', tag: 'Fee £10' }];
    const { getByText } = render(<ZineNotes rows={rows} colours={CHALK} />);
    expect(getByText('Deposit', { includeHiddenElements: false })).toBeTruthy();
    expect(getByText('15 minutes grace.')).toBeTruthy();
    expect(getByText('Fee £10')).toBeTruthy();
  });

  it('puts their About in an outlined round box', () => {
    const { getByText } = render(<ZineAbout colours={CHALK}><Text>hi, i'm nia.</Text></ZineAbout>);
    const box = StyleSheet.flatten(getByText("hi, i'm nia.").parent?.parent?.props['style']);
    expect(box).toMatchObject({ borderWidth: 2, borderRadius: 30, borderColor: CHALK.line });
  });

  it('ends "TAG ME in your selfies" with their handle', () => {
    const onInstagram = jest.fn();
    const { getByText, getByLabelText } = render(<ZineTagMe handle="lashesbynia" colours={CHALK} onInstagram={onInstagram} />);
    expect(getByText('TAG ME')).toBeTruthy();
    expect(getByText('in your selfies', { includeHiddenElements: false })).toBeTruthy();
    fireEvent.press(getByLabelText('Instagram: @lashesbynia'));
    expect(onInstagram).toHaveBeenCalledTimes(1);
  });

  it('shows the foot only to a page with an Instagram, and offers the cut-out in Branding', () => {
    // The foot the page and Branding's Preview share (page/ProviderPageFoot).
    expect(read('features/providers/page/ProviderPageFoot.tsx')).toMatch(/pageStyle\.zinePage && instagramHandle\(instagram\) \?/);
    expect(read('screens/provider/BrandingScreen.tsx')).toMatch(/liveStyle\.hero === 'glazeTop' \|\| liveStyle\.hero === 'zineTop' \|\| liveStyle\.hero === 'billboardTop'/);
  });
});
