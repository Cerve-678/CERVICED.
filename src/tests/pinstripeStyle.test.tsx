import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import {
  PINSTRIPE_BOXED, PinstripeBand, PinstripeHero, PinstripePolicies, PinstripeReadFirst, PinstripeThankYou, PinstripeTitle,
  pinstripeCapsType, pinstripeColours, pinstripeName, pinstripeOneLine, pinstripeTitleParts,
} from '../features/providers/heroes/PinstripeHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const GREIGE = pinstripeColours('#4A4644', '#ECEAE6');

const policy = (label: string) => ({ label, value: `${label} words.` });

describe('Pinstripe (owner, 2026-12-19, round five, after the "please read all info before booking" Acuity page)', () => {
  it('has its own top, titles, policies, rows, Book and pattern, used by no other fixed style', () => {
    const style = getPageStyle('pinstripe');
    const own = { hero: 'pinstripeTop', heading: 'pinstripePair', policies: 'pinstripeBoxes', serviceLayout: 'pinstripeRows', buttonShape: 'pinstripeDashed', pagePattern: 'pinstripes' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'pinstripe')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.pinstripePage).map(s => s.key)).toEqual(['pinstripe']);
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
    expect(serviceCardSurface(style, { card: '#F7F6F3', accent: '#4A4644', sheet: '#ECEAE6' })).toMatchObject({ borderWidth: 1, backgroundColor: GREIGE.card, borderColor: GREIGE.line });
  });

  it('opens greige with a warm grey, as the page it is after', () => {
    expect(getPageStyle('pinstripe').ownColours).toEqual({ backdrop: '#ECEAE6', card: '#F7F6F3', accent: '#4A4644', sheet: '#ECEAE6' });
  });

  it('runs the policies first, then what is good to know, their lists, the services, About, work, hours and contact', () => {
    expect(resolveBlockOrder(null, getPageStyle('pinstripe')).slice(0, 7)).toEqual(['policies', 'additionalInfo', 'ownSections', 'services', 'about', 'photos', 'hoursContact']);
  });

  it.each([
    ['Braids by Temi', 'Braids by', 'Temi'],
    ['minksbyfifii', 'minks by', 'fifii'],
    ['Aestheticsby N', 'Aesthetics by', 'N'],
    ['CuratedByCilva', 'Curated by', 'Cilva'],
    ['BEATBYLIZ', 'BEAT by', 'Liz'],
    ['By Elissa Grace', 'by', 'Elissa Grace'],
  ])('puts who it is by in the script under the capitals: "%s"', (name, caps, script) => {
    expect(pinstripeName(name)).toEqual({ caps, script });
  });

  it.each(['Amara Okafor', 'The Nail Room', 'Ruby Nails', 'Whitby Lashes', 'Glow'])('keeps a name with no "by" whole in the capitals: "%s"', (name) => {
    expect(pinstripeName(name)).toEqual({ caps: name, script: '' });
  });

  it('fits the capitals to the room, wrapping a long name onto two lines at its middle', () => {
    expect(pinstripeCapsType('Braids by', 400, 64)).toEqual({ lines: ['BRAIDS BY'], size: 58 });
    const long = pinstripeCapsType('The Beauty Room of Peckham', 400, 64);
    expect(long.lines).toEqual(['THE BEAUTY ROOM', 'OF PECKHAM']);
    expect(long.size).toBeGreaterThanOrEqual(18);
  });

  it('sets the script beside the capitals on the same line, never across them (owner: "in same line")', () => {
    const { getByText } = render(<PinstripeTitle section="policies" custom={null} title="Policies" colours={GREIGE} />);
    // The nearest box round the capitals that lays things out (the name's
    // lines are drawn through NameText, one wrapper more than a plain Text).
    let row = getByText('BOOKING').parent;
    while (row && StyleSheet.flatten(row.props['style'])?.flexDirection === undefined) row = row.parent;
    expect(StyleSheet.flatten(row?.props['style'])).toMatchObject({ flexDirection: 'row' });
    const script = StyleSheet.flatten(getByText('Policies').props['style']);
    // withScriptRoom takes back the room it adds round the loops; what's left
    // is the script's own 6pt, less a tuck of a twentieth of its size that
    // brings its first loop almost onto the capitals ("almost overlap").
    const left = (script.marginLeft as number) + ((script.paddingLeft as number | undefined) ?? 0);
    expect(left).toBe(6 - Math.round((script.fontSize as number) * 0.05));
    expect(pinstripeOneLine('Braids by', 'Temi', 350, 64, 30)).toEqual({ caps: 46, script: 62 });
    expect(pinstripeOneLine('Booking', 'Policies', 330, 50, 24)).not.toBeNull();
    expect(pinstripeOneLine('Thank you', 'for Reading', 330, 56, 24)).not.toBeNull();
  });

  it('puts a name too long for one line on its lines, the script centred under them', () => {
    expect(pinstripeOneLine('The Beauty Room of Peckham by', 'Alexandria', 350, 64, 30)).toBeNull();
    const { getByText } = render(
      <PinstripeHero name="The Beauty Room of Peckham by Alexandria" phrase="" location="" accent="#4A4644" page="#ECEAE6" tick={null} details={null} />,
    );
    const script = StyleSheet.flatten(getByText('Alexandria').props['style']);
    expect(script.marginLeft ?? 0).toBeLessThanOrEqual(0);
    expect(script.fontSize as number * 0.34 * 'Alexandria'.length).toBeLessThanOrEqual(350);
  });

  it('titles its sections as the mockup, a section of their own with its last word in the script', () => {
    expect(pinstripeTitleParts('policies', null)).toEqual(['Booking', 'Policies']);
    expect(pinstripeTitleParts('services', null)).toEqual(['Services', 'Menu']);
    expect(pinstripeTitleParts('keyInfo', null)).toEqual(['Important', 'Info']);
    expect(pinstripeTitleParts('custom', 'Hair prep')).toEqual(['Hair', 'prep']);
    expect(pinstripeTitleParts('custom', 'Prep')).toEqual(['Prep', '']);
  });

  it('puts the first three policies in boxes and the rest under "Final Policies"', () => {
    const rows = ['Deposit', 'Running late', 'Cancelling', 'Plus ones', 'Children'].map(policy);
    const { getByText, queryByText } = render(<PinstripePolicies rows={rows} colours={GREIGE} />);
    expect(PINSTRIPE_BOXED).toBe(3);
    for (const label of ['DEPOSIT', 'RUNNING LATE', 'CANCELLING']) expect(getByText(label)).toBeTruthy();
    expect(getByText('FINAL')).toBeTruthy();
    expect(getByText('• Plus ones: Plus ones words.')).toBeTruthy();
    expect(getByText('• Children: Children words.')).toBeTruthy();
    const three = render(<PinstripePolicies rows={rows.slice(0, 3)} colours={GREIGE} />);
    expect(three.queryByText('FINAL')).toBeNull();
    expect(queryByText('PLUS ONES')).toBeNull();
  });

  it('says to read everything first on a strip of their colour, its words readable', () => {
    const { getByText } = render(<PinstripeReadFirst colours={GREIGE} />);
    expect(getByText('PLEASE READ ALL INFO BEFORE BOOKING')).toBeTruthy();
    for (const accent of ['#4A4644', '#F2A7C3', '#FFFFFF', '#E8D9B0', '#5FE1E8']) {
      const colours = pinstripeColours(accent, '#ECEAE6');
      expect(contrastRatio(colours.onBand, colours.band)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reads on a pale page and a dark one', () => {
    for (const page of ['#ECEAE6', '#1B1A19', '#FFFFFF']) {
      const colours = pinstripeColours('#4A4644', page);
      expect(contrastRatio(colours.ink, colours.ground)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colours.soft, colours.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.script, colours.ground)).toBeGreaterThanOrEqual(7);
    }
  });

  it('draws the top: WELCOME TO, the capitals, the script, what they do and where, and Book', () => {
    const onBook = jest.fn();
    const { getByText, getByLabelText } = render(
      <PinstripeHero name="Braids by Temi" phrase="Knotless braids" location="Peckham" accent="#4A4644" page="#ECEAE6" onBookNow={onBook} tick={null} details={null} />,
    );
    expect(getByText('WELCOME TO')).toBeTruthy();
    expect(getByText('BRAIDS BY')).toBeTruthy();
    expect(getByText('Temi')).toBeTruthy();
    expect(getByText('Knotless braids · Peckham')).toBeTruthy();
    expect(getByLabelText('Braids by Temi')).toBeTruthy();
    fireEvent.press(getByText('BOOK'));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('leaves Book off a page nothing can be booked on', () => {
    const { queryByText } = render(<PinstripeHero name="Glow" phrase="" location="" accent="#4A4644" page="#ECEAE6" tick={null} details={null} />);
    expect(queryByText('BOOK')).toBeNull();
    expect(queryByText('GLOW')).toBeTruthy();
  });

  it('puts what is good to know on the band, line by line', () => {
    const { getByText } = render(<PinstripeBand title={<Text>Good to know</Text>} colours={GREIGE} lines={['Out of hours: £20 extra']} />);
    expect(getByText('• Out of hours: £20 extra')).toBeTruthy();
  });

  it('ends "THANK YOU for Reading", with their Instagram when they have one', () => {
    const onInstagram = jest.fn();
    const { getByText, getByLabelText, rerender, queryByLabelText } = render(<PinstripeThankYou photoUri={null} handle="braidsbytemi" colours={GREIGE} onInstagram={onInstagram} />);
    expect(getByText('THANK YOU')).toBeTruthy();
    expect(getByText('for Reading')).toBeTruthy();
    fireEvent.press(getByLabelText('Instagram: @braidsbytemi'));
    expect(onInstagram).toHaveBeenCalledTimes(1);
    rerender(<PinstripeThankYou photoUri={null} handle="" colours={GREIGE} onInstagram={onInstagram} />);
    expect(queryByLabelText(/Instagram/)).toBeNull();
  });
});
