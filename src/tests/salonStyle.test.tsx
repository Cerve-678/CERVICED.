import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, pourBandStyle, pourPalette, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderSalonFoot } from '../features/providers/ProviderProfileSections';
import {
  SALON_CARD_COUNT, SalonFoot, SalonHero, SalonPolicies, SalonServices, salonColours, salonScriptName, salonTradeSize, salonTradeWord,
  type SalonServiceItem,
} from '../features/providers/heroes/SalonHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { heroTopPadding } from '../features/providers/page/heroTopPadding';
import { en } from '../i18n/catalogs/en';
import { de } from '../i18n/catalogs/de';
import { es } from '../i18n/catalogs/es';
import { fr } from '../i18n/catalogs/fr';
import { pl } from '../i18n/catalogs/pl';

jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));

const WHITE = salonColours('#A8332B', '#FFFFFF');
const palette = (background = '#FFFFFF', roleCard: string | null = null): PageStylePalette => ({
  text: '#2B2421', sub: '#6B5A4E', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#A8332B',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('salon'),
  roleCard,
}) as PageStylePalette;

const item = (name: string, extra: Partial<SalonServiceItem> = {}): SalonServiceItem => ({
  key: name, name, tag: 'Hair', meta: '2h · £85', price: '£85', photo: null,
  bookLabel: `Book ${name}, £85`, ...extra,
});

describe('Salon (owner, 2026-12-30, round eight, the second version)', () => {
  it('has its own top, titles, policies and services, used by no other fixed style', () => {
    const style = getPageStyle('salon');
    const own = { hero: 'salonTop', heading: 'salonLabel', policies: 'salonLines', serviceLayout: 'salonCards' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'salon')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.name).toBe('Salon');
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.salonPage).map(s => s.key)).toEqual(['salon']);
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
  });

  it('opens on white with its red script', () => {
    expect(getPageStyle('salon').ownColours).toEqual({ backdrop: '#FFFFFF', card: '#F6ECE5', accent: '#A8332B', sheet: '#FFFFFF' });
  });

  it('runs About, the services, the work and the policies, with the dark foot of hours and Find me last', () => {
    const order = resolveBlockOrder(null, getPageStyle('salon'));
    expect(order.slice(0, 4)).toEqual(['about', 'services', 'photos', 'policies']);
    expect(order[order.length - 1]).toBe('hoursContact');
  });

  it('starts its top clear of the buttons, as its name and Book reach the edges', () => {
    expect(heroTopPadding('salonTop', true, 120)).toBeGreaterThan(heroTopPadding('linenTop', true, 120));
  });

  it('puts the services on a nude band the page\'s width, and nothing else', () => {
    const page = palette();
    const services = pourPalette(page, 'services');
    expect(services.background).toBe(WHITE.band);
    expect(services.background).not.toBe('#FFFFFF');
    expect(pourBandStyle(services)).toMatchObject({ backgroundColor: WHITE.band, marginHorizontal: -20 });
    expect(pourPalette(page, 'policies')).toBe(page);
    expect(pourBandStyle(pourPalette(page, 'portfolio'))).toBeNull();
  });

  it('draws the band in their Card colour when they make their own colours, its title still their accent', () => {
    const own = pourPalette(palette('#FFFFFF', '#E8DCCB'), 'services');
    expect(own.background).toBe('#E8DCCB');
    expect(own.roleCard).toBe('#E8DCCB');
    expect(salonColours('#A8332B', '#FFFFFF', '#E8DCCB').band).toBe('#E8DCCB');
  });

  it('uses the reference\'s colours as real surfaces: three different tags and photo sides, a blush wash, a nude band, a dark foot', () => {
    const tags = new Set(WHITE.tones.map(tone => tone.tag));
    const tints = new Set(WHITE.tones.map(tone => tone.tint.join()));
    expect(tags.size).toBe(3);
    expect(tints.size).toBe(3);
    expect(WHITE.wash).not.toBe(WHITE.ground);
    expect(WHITE.band).not.toBe(WHITE.ground);
    expect(WHITE.foot).toBe('#1E1B1A');
  });

  it('keeps every word readable on white, on a dark page and on a mid-tone', () => {
    for (const colours of [WHITE, salonColours('#D8C3AE', '#1C1715'), salonColours('#F0E6DA', '#B89A84'), salonColours('#A8332B', '#FFFFFF', '#3E2A1F')]) {
      expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.soft, colours.ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.bandInk, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.bandSoft, colours.band)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.script, colours.ground)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.bandScript, colours.band)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(colours.arrow, colours.card)).toBeGreaterThanOrEqual(3);
      for (const tone of colours.tones) expect(contrastRatio(tone.tagInk, tone.tag)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.footInk, colours.foot)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.footSoft, colours.foot)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.footLabel, colours.foot)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#FFFFFF', colours.foot)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.footButtonInk, colours.footButton)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('has the new words in all five languages', () => {
    for (const catalog of [en, de, es, fr, pl] as Record<string, string>[]) {
      expect(catalog['discover.page.salonRestOfMenu']).toBeTruthy();
      expect(catalog['discover.page.salonSeeYouSoon']).toBeTruthy();
    }
    expect((en as Record<string, string>)['discover.page.salonRestOfMenu']).toBe('The rest of the menu');
    expect((en as Record<string, string>)['discover.page.salonSeeYouSoon']).toBe('See you soon');
  });
});

describe('Salon\'s top', () => {
  it('takes the outlined word from what they do, and sizes it to run off the photo', () => {
    expect(salonTradeWord('HAIR STUDIO · BRAIDS')).toBe('hair studio');
    expect(salonTradeWord('LASHES · BROWS')).toBe('lashes');
    expect(salonTradeWord('SEMI PERMANENT MAKEUP')).toBe('semi');
    expect(salonTradeWord('')).toBe('');
    expect(salonTradeSize('studio', 366)).toBe(136);
    expect(salonTradeSize('extensions', 366)).toBeLessThan(136);
    expect(salonTradeSize('a very long trade word', 330)).toBeGreaterThanOrEqual(56);
  });

  it('fits the script name on one line, or two at the space where the longer is shortest', () => {
    expect(salonScriptName('Amara', 320)).toEqual({ lines: ['Amara'], size: 56 });
    const long = salonScriptName('The Hair and Beauty Lounge by Amara', 320);
    expect(long.lines).toHaveLength(2);
    expect(long.size).toBeGreaterThan(salonScriptName('The Hair and Beauty Lounge by Amara'.replace(/ /g, ''), 320).size);
  });

  it('reads the name once to a screen reader, with Book going to the services', () => {
    const onBookNow = jest.fn();
    const page = render(
      <SalonHero name="Amara" kicker="HAIR STUDIO" phrase="Silk presses, braids and colour" location="Walthamstow" accent="#A8332B" page="#FFFFFF"
        photoUri={undefined} onBookNow={onBookNow} tick={null} details={null} />,
    );
    expect(page.getByLabelText('Amara')).toBeTruthy();
    expect(page.getByText('HAIR STUDIO')).toBeTruthy();
    expect(page.getByText('Silk presses, braids and colour')).toBeTruthy();
    expect(page.getByText('Walthamstow')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Book now. Go to services'));
    expect(onBookNow).toHaveBeenCalled();
  });

  it('has no Book on a link-only page', () => {
    const page = render(
      <SalonHero name="Amara" kicker="" phrase="" location="" accent="#A8332B" page="#FFFFFF" tick={null} details={null} />,
    );
    expect(page.queryByLabelText('Book now. Go to services')).toBeNull();
  });
});

describe('Salon\'s services', () => {
  it('draws the first three as cards and the rest under "The rest of the menu"', () => {
    const items = ['Silk press', 'Knotless braids', 'Copper gloss', 'Wash & blow-dry', 'Cornrows'].map(name => item(name));
    const page = render(<SalonServices items={items} colours={WHITE} />);
    expect(SALON_CARD_COUNT).toBe(3);
    expect(page.getByText('The rest of the menu')).toBeTruthy();
    expect(page.getAllByText('Hair')).toHaveLength(3);
    expect(page.getAllByText('✦')).toHaveLength(2);
    expect(page.getByText('Cornrows')).toBeTruthy();
  });

  it('leaves out the script when there are three or fewer', () => {
    const page = render(<SalonServices items={[item('Silk press')]} colours={WHITE} />);
    expect(page.queryByText('The rest of the menu')).toBeNull();
  });

  it('books a card or a row on a tap, and a waitlist line does its own thing', () => {
    const onBook = jest.fn();
    const onRowBook = jest.fn();
    const onJoin = jest.fn();
    const items = [
      item('Silk press', { onBook }),
      item('Braids', { note: { text: 'Join waitlist', onPress: onJoin } }),
      item('Gloss'),
      item('Cornrows', { onBook: onRowBook }),
    ];
    const page = render(<SalonServices items={items} colours={WHITE} />);
    fireEvent.press(page.getByLabelText('Book Silk press, £85'));
    expect(onBook).toHaveBeenCalled();
    fireEvent.press(page.getByLabelText('Book Cornrows, £85'));
    expect(onRowBook).toHaveBeenCalled();
    fireEvent.press(page.getByText('Join waitlist'));
    expect(onJoin).toHaveBeenCalled();
    // Not bookable from here: read as a service, not a button.
    expect(page.queryByLabelText('Book Gloss, £85')).toBeNull();
    expect(page.getByLabelText('Gloss, 2h · £85')).toBeTruthy();
  });
});

describe('Salon\'s policies and foot', () => {
  it('writes each policy as one line, the label then its words', () => {
    const page = render(<SalonPolicies rows={[{ label: 'Deposit', value: '£20, taken off the total.' }]} colours={WHITE} />);
    expect(page.getByText('Deposit')).toBeTruthy();
    expect(page.getByText(/· £20, taken off the total\./)).toBeTruthy();
  });

  it('ends on "See you soon", the hours, Find me and Book', () => {
    const onBook = jest.fn();
    const page = render(
      <SalonFoot
        hours={[{ label: 'Tuesday – Friday', isOpen: true, hours: '10:00am - 7:00pm' }]}
        ways={[{ key: 'area', text: 'Walthamstow', label: 'Location' }]}
        hoursTitle={null}
        contactTitle={null}
        onBook={onBook}
        colours={WHITE}
      />,
    );
    expect(page.getByText('See you soon')).toBeTruthy();
    expect(page.getByText('Hours')).toBeTruthy();
    expect(page.getByText('Find me')).toBeTruthy();
    expect(page.getByText('Walthamstow')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Book now. Go to services'));
    expect(onBook).toHaveBeenCalled();
  });

  it('shows their area in Find me, never the address, and no Book on a link-only page', () => {
    const page = render(
      <ProviderSalonFoot
        area="Walthamstow"
        contact={{ location: '12 Hoe Street, London E17 4AB', locationMapUrl: null, instagram: 'amara.hair', tiktok: '', phone: '', whatsapp: '', email: '', website: '' } as never}
        openingHours={null}
        palette={palette()}
        onOpenLink={jest.fn()}
        onOpenPublicLink={jest.fn()}
        onGetInTouch={jest.fn()}
      />,
    );
    expect(page.getByText('Walthamstow')).toBeTruthy();
    expect(page.queryByText(/Hoe Street/)).toBeNull();
    expect(page.getByText('Instagram @amara.hair')).toBeTruthy();
    expect(page.queryByLabelText('Book now. Go to services')).toBeNull();
  });
});
