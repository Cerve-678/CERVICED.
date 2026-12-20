import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  AfterglowAbout, AfterglowHero, AfterglowPolicies, AfterglowThankYou, AfterglowTitle, AfterglowWork, afterglowColours, afterglowTitleParts,
} from '../features/providers/heroes/AfterglowHero';
import {
  afterglowBeside, afterglowHeavyType, afterglowHeavyWidth, afterglowIsPerson, afterglowLower, afterglowName, afterglowPerson, afterglowScriptSize, afterglowScriptWidth, afterglowTitleScript,
} from '../features/providers/heroes/afterglowType';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const COCOA = afterglowColours('#D6C09A', '#463731');
const ROOM = 350;

// The glowing handwriting is drawn in layers, so its words are on screen more
// than once; the ones screen readers skip are still found here.
const all = { includeHiddenElements: true };

describe('Afterglow (owner, 2026-12-19, after the cocoa Acuity page with glowing handwriting)', () => {
  it('has its own top, titles, policies, cards, Book and photo row, used by no other fixed style', () => {
    const style = getPageStyle('afterglow');
    const own = { hero: 'afterglowTop', heading: 'afterglowPair', policies: 'afterglowPlain', serviceLayout: 'afterglowCards', buttonShape: 'afterglowPill', photoLayout: 'tiltCards' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'afterglow')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.afterglowPage).map(s => s.key)).toEqual(['afterglow']);
    expect(heroPhotoPickLimit(style)).toBe(0);
    expect(policiesBringOwnSurface(style)).toBe(true);
    expect(serviceCardSurface(style, { card: '#4E403A', accent: '#D6C09A', sheet: '#463731' })).toMatchObject({ borderWidth: 0, backgroundColor: COCOA.card });
  });

  it('opens cocoa with a tan, as the page it is after', () => {
    expect(getPageStyle('afterglow').ownColours).toEqual({ backdrop: '#463731', card: '#4E403A', accent: '#D6C09A', sheet: '#463731' });
  });

  it('runs About, services, work, policies, then hours and contact, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('afterglow')).slice(0, 5)).toEqual(['about', 'services', 'photos', 'policies', 'hoursContact']);
  });

  // The names are ones providers and listings really use.
  it.each([
    ['Glazed by Nia', 'Glazed', 'by Nia', 'Nia'],
    ['Aesthetics by N', 'Aesthetics', 'by N', 'N'],
    ['Aestheticsby N', 'Aesthetics', 'by N', 'N'],
    ['minksbyfifii', 'minks', 'by fifii', 'Fifii'],
    ['CuratedByCilva', 'Curated', 'by Cilva', 'Cilva'],
    ['FacebyJen', 'Face', 'by Jen', 'Jen'],
    ['styleedbymel', 'styleed', 'by mel', 'Mel'],
    ['BEATBYLIZ', 'BEAT', 'by Liz', 'Liz'],
    ['brows byafnan', 'brows', 'by afnan', 'Afnan'],
    ['Hair_by_resa', 'Hair', 'by resa', 'Resa'],
    ['beautybysj', 'beauty', 'by sj', 'Sj'],
    ['HairbyRuby', 'Hair', 'by Ruby', 'Ruby'],
    ['By Elissa Grace', 'by', 'Elissa Grace', 'Elissa'],
    ['By Issy, nails & beauty', 'by', 'Issy, nails & beauty', 'Issy'],
  ])('puts who it is by in the handwriting: "%s"', (name, heavy, script, person) => {
    expect(afterglowName(name, 'aesthetic artist')).toEqual({ heavy, script, person: false, trade: false });
    expect(afterglowPerson(name)).toBe(person);
  });

  it.each([
    ['The Nail Room', 'The Nail', 'Room'],
    ['Luxe Lashes', 'Luxe', 'Lashes'],
    ['Halo Lash & Brow', 'Halo Lash', '& Brow'],
    ['Rose Haus', 'Rose', 'Haus'],
    ['GLAM SUIT', 'GLAM', 'Suit'],
    ['Ruby Nails', 'Ruby', 'Nails'],
    ['Abby Nails', 'Abby', 'Nails'],
    ['Kristys Beauty Whitby', 'Kristys Beauty', 'Whitby'],
  ])('puts the last word of a business name in the handwriting: "%s"', (name, heavy, script) => {
    expect(afterglowName(name, 'nail artist')).toEqual({ heavy, script, person: false, trade: false });
    expect(afterglowPerson(name)).toBeNull();
  });

  it.each([
    ['Reeslashess', 'Reeslashess', false],
    ['Ruby', 'Ruby', false],
    ['Amara Okafor', 'Amara Okafor', true],
    ['Ruby Okafor', 'Ruby Okafor', true],
    ['  Zoë   O’Neill ', 'Zoë O’Neill', true],
  ])('keeps "%s" whole over what they do', (name, heavy, person) => {
    expect(afterglowName(name, 'nail artist')).toEqual({ heavy, script: 'nail artist', person, trade: true });
  });

  it('knows a person from a business', () => {
    expect(afterglowIsPerson('Amara Okafor')).toBe(true);
    expect(afterglowIsPerson("Nia's Place")).toBe(false);
    expect(afterglowIsPerson('Skin Studio')).toBe(false);
    expect(afterglowIsPerson('24 Looks')).toBe(false);
    expect(afterglowIsPerson('Aestheticsby N')).toBe(false);
    expect(afterglowPerson('Amara Okafor')).toBe('Amara');
    expect(afterglowPerson('Reeslashess')).toBeNull();
  });

  it('fits every name to the screen, over two lines when one would be small', () => {
    expect(afterglowHeavyType('ife', ROOM)).toEqual({ lines: ['ife'], size: 118 });
    expect(afterglowHeavyType('the hair and beauty', ROOM).lines).toHaveLength(2);
    for (const name of ['glazed', 'extraordinarily', 'the hair and beauty', 'amara okafor', 'm', '24looks']) {
      const { lines, size } = afterglowHeavyType(name, ROOM);
      for (const line of lines) expect(afterglowHeavyWidth(line, size)).toBeLessThanOrEqual(ROOM);
      expect(size).toBeGreaterThan(30);
    }
    for (const script of ['by Nia', 'hair & makeup artist', 'lash artist', 'Aesthetics']) {
      expect(afterglowScriptWidth(script, afterglowScriptSize(script, 118, ROOM))).toBeLessThanOrEqual(ROOM);
    }
  });

  it('keeps a name of up to 11 letters on one line, and puts a longer one over two', () => {
    for (const name of ['glow studio', 'nails by me', 'skin clinic', 'hair & nails']) {
      expect(afterglowHeavyType(name, ROOM).lines).toEqual([name]);
    }
    expect(afterglowHeavyType('lashes and brows', ROOM).lines).toHaveLength(2);
  });

  it('lowers their words but keeps a treatment written in capitals', () => {
    expect(afterglowLower('BIAB Infill')).toBe('BIAB infill');
    expect(afterglowLower('LED Facial')).toBe('LED facial');
    expect(afterglowLower('FULL SET')).toBe('full set');
  });

  it('keeps the words readable and the two parts of a name apart, whatever their colour', () => {
    for (const page of ['#463731', '#171615', '#F4ECE1', '#FFFFFF', '#8E2F45', '#F3C6D3']) {
      for (const accent of ['#D6C09A', '#FFFFFF', '#141312', '#8E2F45', '#F3C6D3', '#A05E1C', '#2F5D8A']) {
        const colours = afterglowColours(accent, page);
        expect(contrastRatio(colours.heavy, colours.ground)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colours.script, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.heavy, colours.script)).toBeGreaterThanOrEqual(1.2);
        expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.soft, colours.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.heavy, colours.card)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colours.ink, colours.card)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.onHeavy, colours.heavy)).toBeGreaterThanOrEqual(4.4);
      }
    }
  });

  it('opens with the welcome, the split name, what they do and where, and Book', () => {
    const onBookNow = jest.fn();
    const hero = render(<AfterglowHero name="Glazed by Nia" phrase="Nails" kicker="NAILS" location="Croydon, South London" accent="#D6C09A" page="#463731" onBookNow={onBookNow} tick={null} details={null} />);
    expect(hero.getByText('Welcome to my booking page')).toBeTruthy();
    expect(hero.getByText('glazed')).toHaveStyle({ fontFamily: 'LeagueSpartan-ExtraBold' });
    expect(hero.getAllByText('by Nia', all).length).toBeGreaterThan(0);
    expect(hero.getByLabelText('Glazed by Nia')).toBeTruthy();
    expect(hero.getByText('Nails | Croydon, South London')).toBeTruthy();
    fireEvent.press(hero.getByText('Book'));
    expect(onBookNow).toHaveBeenCalled();
  });

  it('glows with who it is by, never what they do, when the name runs together', () => {
    const hero = render(<AfterglowHero name="Aestheticsby N" phrase="Aesthetics" kicker="AESTHETICS" location="London" accent="#D6C09A" page="#463731" tick={null} details={null} />);
    expect(hero.getByText('aesthetics')).toBeTruthy();
    expect(hero.getAllByText('by N', all).length).toBeGreaterThan(0);
    expect(hero.queryAllByText(/artist/, all)).toHaveLength(0);
  });

  it('has no Book where nothing can be booked, and keeps a person whole over what they do', () => {
    const hero = render(<AfterglowHero name="Amara Okafor" phrase="Nails" kicker="NAILS" location="" accent="#D6C09A" page="#463731" tick={null} details={null} />);
    expect(hero.queryByText('Book')).toBeNull();
    // 11 letters, so on one line.
    expect(hero.getByText('Amara Okafor')).toBeTruthy();
    expect(hero.getAllByText('nail artist', all).length).toBeGreaterThan(0);
  });

  it('sets titles in the pair, and a renamed section in its own words', () => {
    expect(afterglowTitleParts('policies', null)).toEqual(['booking', 'policies']);
    expect(afterglowTitleParts('faq', 'Ask Me Anything')).toEqual(['ask me', 'Anything']);
    expect(afterglowTitleParts('faq', 'FAQ')).toEqual(['FAQ', '']);
    const title = render(<AfterglowTitle section="services" custom={null} title="Services" colours={COCOA} />);
    expect(title.getByText('my')).toBeTruthy();
    expect(title.getByLabelText('Services')).toBeTruthy();
    // The handwriting starts with a capital (owner, 2026-12-20).
    expect(title.getAllByText('Services', all).length).toBeGreaterThan(0);
    expect(title.queryAllByText('services', all)).toHaveLength(0);
  });

  it('puts a title on one line, the handwriting slightly over the chunky word', () => {
    expect(afterglowTitleScript('policies')).toBe('Policies');
    expect(afterglowTitleScript('')).toBe('');
    const beside = afterglowBeside('booking', 'Policies', 320, 60)!;
    // Both fit the room together, the handwriting tucked back a little.
    expect(afterglowHeavyWidth('booking', beside.heavySize) + afterglowScriptWidth('Policies', beside.scriptSize) - beside.tuck).toBeLessThanOrEqual(320);
    expect(beside.tuck).toBeGreaterThan(0);
    expect(beside.tuck).toBeLessThan(beside.scriptSize * 0.1);
    // The columns' smaller titles fit too.
    expect(afterglowBeside('open', 'Hours', 150, 46)).not.toBeNull();
    // A renamed section too long for one line keeps the handwriting across its foot.
    expect(afterglowBeside('everything you need to know before', 'Booking', 150, 46)).toBeNull();
  });

  it('meets the person beside their portrait and signs it, and says "about me" for a business', () => {
    const about = render(<AfterglowAbout uri="me" name="Glazed by Nia" colours={COCOA}><Text>Hi, I'm Nia.</Text></AfterglowAbout>);
    expect(about.getByLabelText('Meet Nia')).toBeTruthy();
    expect(about.getByLabelText('Photo of Glazed by Nia')).toBeTruthy();
    expect(about.getAllByText('love, Nia', all).length).toBeGreaterThan(0);
    const business = render(<AfterglowAbout uri={null} name="The Nail Room" colours={COCOA}><></></AfterglowAbout>);
    expect(business.getByText('about')).toBeTruthy();
    expect(business.queryAllByText(/love,/, all)).toHaveLength(0);
    // The title keeps its place on the right, as if the portrait were there.
    expect(business.getByLabelText('About')).toHaveStyle({ marginLeft: 152 });
    expect(business.queryByLabelText('Photo of The Nail Room')).toBeNull();
  });

  it('lists every policy with its notes', () => {
    const list = render(<AfterglowPolicies rows={[{ label: 'Deposit', value: '£20 when you book' }, { label: 'Running late', value: '15 minutes grace', notes: ['After that we may rebook'] }]} colours={COCOA} />);
    expect(list.getByText('running late')).toBeTruthy();
    expect(list.getByText('£20 when you book')).toBeTruthy();
    expect(list.getByText('After that we may rebook')).toBeTruthy();
  });

  it('opens the photo that was tapped', () => {
    const onOpen = jest.fn();
    const work = render(<AfterglowWork photos={[{ id: 'a', uri: 'a', caption: null }, { id: 'b', uri: 'b', caption: 'Chrome set' }]} colours={COCOA} onOpen={onOpen} />);
    fireEvent.press(work.getByLabelText('Chrome set'));
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('ends on thank you, and asks to be tagged only with an Instagram', () => {
    const onInstagram = jest.fn();
    const thanks = render(<AfterglowThankYou handle="glazedbynia" colours={COCOA} onInstagram={onInstagram} />);
    expect(thanks.getByLabelText('thank you')).toBeTruthy();
    fireEvent.press(thanks.getByText('Tag me in your photos, @glazedbynia'));
    expect(onInstagram).toHaveBeenCalled();
    expect(render(<AfterglowThankYou handle="" colours={COCOA} onInstagram={onInstagram} />).queryByText(/Tag me/)).toBeNull();
  });
});
