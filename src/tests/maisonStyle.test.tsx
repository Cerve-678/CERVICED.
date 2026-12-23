import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, brandFontOnStyleSwitch, getPageStyle, heroPhotoPickLimit, withTitleFont } from '../constants/pageStyles';
import { resolveProviderFontFamily } from '../constants/providerFonts';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderPortfolioSection } from '../features/providers/ProviderProfileSections';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import {
  MAISON_SERIF,
  MaisonHero,
  MaisonLooks,
  maisonFace,
  maisonBandWords,
  maisonColours,
  maisonFacts,
  maisonKicker,
  maisonOpenDays,
} from '../features/providers/heroes/MaisonHero';
import type { WeeklyOpeningHoursDay } from '../services/AvailabilityService';
import type { DbPortfolioItem } from '../types/database';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8E5D66',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('maison'),
});

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const week = (open: number[]): WeeklyOpeningHoursDay[] =>
  DAY_NAMES.map((label, dayOfWeek) => ({ dayOfWeek, label, isOpen: open.includes(dayOfWeek), hours: open.includes(dayOfWeek) ? '10:00am - 7:00pm' : null }));

const portfolioItem = (id: string, serviceId: string | null, caption: string | null): DbPortfolioItem => ({
  id, provider_id: 'p1', service_id: serviceId, image_url: `https://example.com/${id}.jpg`, caption,
  category: null, tags: null, price: null, aspect_ratio: 0.8, is_featured: false, hero_frame: null,
  created_at: '2026-12-11T00:00:00Z', vibe_tags: null, occasion_tags: null, trend_names: null,
  hair_type_shown: null, skin_tone_shown: null,
});

describe('Maison (owner, 2026-12-11, after the kabelluxehair.co shop pages)', () => {
  it('has its own top, titles, rows, menu, looks and Book box, used by no other fixed style', () => {
    const maison = getPageStyle('maison');
    const own = { hero: 'maisonTop', heading: 'maisonSerif', policies: 'maisonRows', serviceLayout: 'maisonMenu', buttonShape: 'maisonBox', photoLayout: 'maisonLooks' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(maison[part as keyof typeof maison]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'maison')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(maison.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.maisonPage).map(s => s.key)).toEqual(['maison']);
    expect(heroPhotoPickLimit(maison)).toBe(1);
    expect(policiesBringOwnSurface(maison)).toBe(true);
    expect(serviceCardSurface(maison, { card: '#FFFFFF', accent: '#8E5D66', sheet: '#F2F0EC' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 0, borderBottomWidth: 1 });
  });

  it('runs as the mockup: the looks, the menu, About, the policies, and the foot last', () => {
    const order = styleBlockOrder(getPageStyle('maison'));
    expect(order.slice(0, 4)).toEqual(['photos', 'services', 'about', 'policies']);
    expect(order[order.length - 1]).toBe('hoursContact');
    expect(new Set(order).size).toBe(order.length);
  });

  it('keeps its buttons, band and foot readable on a pale page and a dark one, the buttons in their colour as picked', () => {
    for (const [accent, page] of [['#8E5D66', '#F2F0EC'], ['#8E5D66', '#141210'], ['#9E9E9E', '#FFFFFF'], ['#F1E7DA', '#F5F0EA']]) {
      const colours = maisonColours(accent!, page!);
      expect(colours.button).toBe(accent);
      expect(contrastRatio(colours.buttonInk, colours.button)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.footInk.text, colours.foot)).toBeGreaterThanOrEqual(4.5);
      expect(colours.box).not.toBe(page);
    }
  });

  it('writes what they do softly, and runs each service once with the area last', () => {
    expect(maisonKicker('SILK PRESS · WIG INSTALLS')).toBe('Silk press · Wig installs');
    expect(maisonKicker('')).toBe('');
    expect(maisonBandWords(['Silk press', 'silk press ', 'Wig install', ''], 'Peckham')).toEqual(['Silk press', 'Wig install', 'Peckham']);
    expect(maisonBandWords([], '')).toEqual([]);
  });

  it('says the days they open as a run when it is one', () => {
    expect(maisonOpenDays(week([2, 3, 4, 5, 6]))).toBe('Tuesday to Saturday');
    expect(maisonOpenDays(week([1, 3, 5]))).toBe('Mon, Wed, Fri');
    expect(maisonOpenDays(week([0, 1, 2, 3, 4, 5, 6]))).toBe('Every day');
    expect(maisonOpenDays(week([4]))).toBe('Thursday');
    expect(maisonOpenDays(week([]))).toBe('');
  });

  it('shows only the facts they have set', () => {
    const all = maisonFacts({ location: 'Peckham, SE15', openingHours: week([2, 3, 4, 5, 6]), deposit: '£20', patchTests: { needed: 1, of: 4 } });
    expect(all.map(f => [f.title, f.line])).toEqual([
      ['Based in', 'Peckham, SE15'],
      ['Open', 'Tuesday to Saturday'],
      ['£20 deposit', 'Taken when you book'],
      ['Patch test', 'Needed for some treatments'],
    ]);
    expect(maisonFacts({ location: '', openingHours: null, deposit: null, patchTests: { needed: 0, of: 3 } })).toEqual([]);
    expect(maisonFacts({ location: '', openingHours: null, deposit: null, patchTests: { needed: 2, of: 2 } })[0]!.line).toBe('Needed before your treatment');
  });

  it('puts Book now on the top only where there is a menu to go to', () => {
    const onBookNow = jest.fn();
    const withBook = render(<MaisonHero name="Kemi Rose" kicker="SILK PRESS" location="Peckham" accent="#8E5D66" page="#F2F0EC" onBookNow={onBookNow} bandWords={['Silk press', 'Peckham']} tick={null} details={null} />);
    fireEvent.press(withBook.getByText('BOOK NOW'));
    expect(onBookNow).toHaveBeenCalled();
    expect(withBook.getByLabelText('Silk press, Peckham')).toBeTruthy();
    const linkOnly = render(<MaisonHero name="Kemi Rose" kicker="" location="" accent="#8E5D66" page="#F2F0EC" bandWords={[]} tick={null} details={null} />);
    expect(linkOnly.queryByText('BOOK NOW')).toBeNull();
  });

  it('letters the name and every title in a picked Business Name Font, keeping its own until one is picked (owner, 2026-12-11)', () => {
    const maison = getPageStyle('maison');
    expect(maison.nameFontPickable).toBe(true);
    expect(withTitleFont(maison, null).titleFontKey).toBeUndefined();
    expect(withTitleFont(maison, 'default').titleFontKey).toBeUndefined();
    expect(withTitleFont(maison, 'playfair-display').titleFontKey).toBe('playfair-display');
    // Only a style that takes it on its titles.
    expect(withTitleFont(getPageStyle('signpost'), 'playfair-display').titleFontKey).toBeUndefined();
    const family = resolveProviderFontFamily('playfair-display');
    expect(maisonFace(null, 30)).toBeUndefined();
    expect(maisonFace('playfair-display', 30)?.fontFamily).toBe(family);
    const hero = render(<MaisonHero name="Kemi Rose" kicker="" location="" accent="#8E5D66" page="#F2F0EC" bandWords={[]} tick={null} details={null} fontKey="playfair-display" />);
    expect(StyleSheet.flatten(hero.getByText('KEMI ROSE').props['style']).fontFamily).toBe(family);
    const titles = render(<PageSectionHeading section="services" palette={{ ...palette('#F2F0EC'), pageStyle: withTitleFont(maison, 'playfair-display') }} />);
    expect(StyleSheet.flatten(titles.getByText('The menu').props['style']).fontFamily).toBe(family);
    const own = render(<PageSectionHeading section="services" palette={palette('#F2F0EC')} />);
    expect(StyleSheet.flatten(own.getByText('The menu').props['style']).fontFamily).toBe(MAISON_SERIF);
  });

  it('opens in its own lettering when picked, and gives back the font they had if they leave without picking one (owner, 2026-12-11)', () => {
    const maison = getPageStyle('maison');
    const noir = getPageStyle('noir');
    const into = brandFontOnStyleSwitch(noir, maison, 'great-vibes', null);
    expect(into).toEqual({ font: 'default', kept: 'great-vibes' });
    expect(withTitleFont(maison, into.font).titleFontKey).toBeUndefined();
    // Left again without picking: their font comes back.
    expect(brandFontOnStyleSwitch(maison, noir, into.font, into.kept)).toEqual({ font: 'great-vibes', kept: null });
    // Picked one on Maison: that one stays.
    expect(brandFontOnStyleSwitch(maison, noir, 'syne', into.kept)).toEqual({ font: 'syne', kept: null });
    // Moving between styles that don't letter their titles leaves the font alone.
    expect(brandFontOnStyleSwitch(noir, getPageStyle('signpost'), 'great-vibes', null)).toEqual({ font: 'great-vibes', kept: null });
  });

  it('shows the name once, on the photo, with no wordmark over it (owner, 2026-12-11)', () => {
    const { getAllByText, getByRole } = render(<MaisonHero name="Kemi Rose" kicker="SILK PRESS" location="Peckham" accent="#8E5D66" page="#F2F0EC" bandWords={[]} tick={null} details={null} />);
    expect(getAllByText('KEMI ROSE')).toHaveLength(1);
    expect(getByRole('header', { name: 'Kemi Rose' })).toBeTruthy();
  });

  it('titles its sections in its own words, read out as the plain title', () => {
    const { getByText, getByLabelText } = render(<PageSectionHeading section="portfolio" palette={palette('#F2F0EC')} />);
    expect(getByText('The looks')).toBeTruthy();
    expect(getByLabelText('Portfolio')).toBeTruthy();
    expect(render(<PageSectionHeading section="services" palette={palette('#F2F0EC')} />).getByText('The menu')).toBeTruthy();
    expect(render(<PageSectionHeading section="policies" palette={palette('#F2F0EC')} />).getByText('Before you book')).toBeTruthy();
  });

  it('books a look only when the photo is tagged with one of their services', () => {
    const onBook = jest.fn();
    const looks = render(
      <MaisonLooks
        looks={[{ id: 'a', uri: 'https://example.com/a.jpg', title: 'Silk press', onBook }, { id: 'b', uri: 'https://example.com/b.jpg', title: 'Fresh install' }]}
        colours={maisonColours('#8E5D66', '#F2F0EC')}
        ink="#1E1B19"
      />,
    );
    expect(looks.getAllByText('BOOK THIS LOOK')).toHaveLength(1);
    fireEvent.press(looks.getByText('BOOK THIS LOOK'));
    expect(onBook).toHaveBeenCalled();
    expect(looks.getByText('Fresh install')).toBeTruthy();
  });

  it("names a tagged photo after its service in the portfolio, and books that service", () => {
    const onBook = jest.fn();
    const section = render(
      <ProviderPortfolioSection
        items={[portfolioItem('1', 'svc-1', 'my caption'), portfolioItem('2', 'svc-gone', 'second caption'), portfolioItem('3', null, null)]}
        palette={palette('#F2F0EC')}
        onOpenImage={jest.fn()}
        bookLook={{ names: { 'svc-1': 'Silk press & trim' }, onBook }}
      />,
    );
    expect(section.getByText('Silk press & trim')).toBeTruthy();
    // A service that's gone or hidden: the photo keeps its caption and books nothing.
    expect(section.getByText('second caption')).toBeTruthy();
    expect(section.getAllByText('BOOK THIS LOOK')).toHaveLength(1);
    fireEvent.press(section.getByText('BOOK THIS LOOK'));
    expect(onBook).toHaveBeenCalledWith('svc-1');
  });
});
