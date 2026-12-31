import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface } from '../features/providers/ProfilePageStyle';
import {
  AfterDarkAbout, AfterDarkBackdrop, AfterDarkGrid, AfterDarkHero, AfterDarkTagMe, AfterDarkTitle,
  afterDarkColours, afterDarkLeadSize, afterDarkName, afterDarkScriptSize, afterDarkScriptWidth, AFTER_DARK_LINE_LETTERS, afterDarkTitleParts, AFTER_DARK_TITLES, afterDarkTrade,
} from '../features/providers/heroes/AfterDarkHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { heroTopPadding, HERO_GAP_UNDER_BUTTONS } from '../features/providers/page/heroTopPadding';

const DARK = afterDarkColours('#FFF4E8', '#0A0909');

describe('After Dark (owner, 2026-12-17, after the dark "LASHED by …" Acuity page with a glowing script name)', () => {
  it('has its own top, titles, policies, arches and Book, used by no other fixed style', () => {
    const style = getPageStyle('afterDark');
    expect(style.name).toBe('After Dark');
    const own = { hero: 'afterDarkTop', heading: 'afterDarkPair', policies: 'afterDarkGrid', serviceLayout: 'afterDarkArches', buttonShape: 'afterDarkLine' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'afterDark')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(style.aboutInHero).toBe(false);
    expect(style.photoLayout).toBe('taped');
    expect(PAGE_STYLES.filter(s => s.afterDarkPage).map(s => s.key)).toEqual(['afterDark']);
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
  });

  it('opens near-black with a warm white glow, as the page it is after', () => {
    expect(getPageStyle('afterDark').ownColours).toEqual({ backdrop: '#0A0909', card: '#0A0909', accent: '#FFF4E8', sheet: '#0A0909' });
  });

  it('runs About, hours and contact, policies, then services, as the mockup', () => {
    expect(resolveBlockOrder(null, getPageStyle('afterDark')).slice(0, 4)).toEqual(['about', 'hoursContact', 'policies', 'services']);
  });

  it('starts its photo a gap under the back and share buttons', () => {
    expect(heroTopPadding('afterDarkTop', false, 103)).toBe(103 + HERO_GAP_UNDER_BUTTONS);
  });

  it('sets the name up to "by" in serif capitals and the rest in the script', () => {
    expect(afterDarkName('Lashed by Nia Grace')).toEqual({ lead: 'Lashed by', script: 'Nia Grace' });
    expect(afterDarkName('Nails and lashes by Ama')).toEqual({ lead: 'Nails and lashes by', script: 'Ama' });
    expect(afterDarkName('Nia Grace Lashes')).toEqual({ lead: '', script: 'Nia Grace Lashes' });
    // "by" inside a word isn't the split.
    expect(afterDarkName('Abby Brows')).toEqual({ lead: '', script: 'Abby Brows' });
  });

  it('sizes the script and the serif to their row, within limits', () => {
    expect(afterDarkScriptSize('Nia Grace', 0)).toBe(80);
    expect(afterDarkScriptSize('Nia Grace', 390)).toBe(80);
    expect(afterDarkScriptSize('Faiesha Mohammed Beauty Studio', 390)).toBe(40);
  });

  it('keeps a name of up to 11 letters on one line, measured letter by letter', () => {
    expect(AFTER_DARK_LINE_LETTERS).toBe(11);
    // Mea Culpa's capitals are about three times its small letters, so an
    // average under-measured "Mwamba Wairimu" and it ran onto two lines.
    expect(afterDarkScriptWidth('Mwamba')).toBeGreaterThan('Mwamba'.length * 0.45);
    // The room: the words' 14pt either side and the script's own 8pt.
    for (const name of ['Mwamba Wair', 'MW Lash Bar', 'Tiana', 'hairbyfifi']) {
      expect(afterDarkScriptSize(name, 390) * afterDarkScriptWidth(name)).toBeLessThanOrEqual(390 - 28 - 16);
    }
    // With the blue tick beside it, the name leaves the tick its room.
    expect(afterDarkScriptSize('Mwamba Wair', 390, { tick: true })).toBeLessThan(afterDarkScriptSize('Mwamba Wair', 390));
    // Over 11 letters it still takes one line when that's 40 or more…
    expect(afterDarkScriptSize('Mwamba Wairimu', 390) * afterDarkScriptWidth('Mwamba Wairimu')).toBeLessThanOrEqual(390 - 28 - 16);
    // …but doesn't drop below 40 to stay there: a longer one wraps.
    expect(afterDarkScriptSize('Faiesha Mohammed Beauty Studio', 390)).toBe(40);
    expect(afterDarkLeadSize('LASHED BY', 390)).toBe(42);
    expect(afterDarkLeadSize('NAILS AND LASHES BY', 390)).toBeLessThan(42);
  });

  it('names what they do in the About from the first thing they do', () => {
    expect(afterDarkTrade('Lashes · Brows')).toBe('Lash Artist');
    expect(afterDarkTrade('Brows')).toBe('Brow Artist');
    expect(afterDarkTrade('Hair styling · Braids')).toBe('Artist');
    expect(afterDarkTrade('')).toBe('Artist');
  });

  it('glows white on a dark page, and on a pale page writes the script in their colour, readable, with no glow', () => {
    expect(DARK.script).toBe('#FFFFFF');
    expect(DARK.glow).toBe('#FFF4E8');
    const pale = afterDarkColours('#B9D4FF', '#EFEAE5');
    expect(pale.glow).toBe('transparent');
    expect(contrastRatio(pale.script, '#EFEAE5')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(pale.ink, '#EFEAE5')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DARK.soft, '#0A0909')).toBeGreaterThanOrEqual(4.5);
  });

  it('sets the top over their photo: welcome, the serif lead, the script, and reads the whole name', () => {
    const onOpen = jest.fn();
    const hero = render(
      <AfterDarkHero name="Lashed by Nia Grace" accent="#FFF4E8" page="#0A0909" photoUri="eyes" onOpenPhoto={onOpen} tick={null} details={null} pickedNameStyle={null} />,
    );
    expect(hero.getByText('WELCOME TO MY PAGE')).toBeTruthy();
    expect(hero.getByText('LASHED BY')).toBeTruthy();
    expect(hero.getAllByText('Nia Grace').length).toBeGreaterThan(0);
    expect(hero.getByLabelText('Lashed by Nia Grace')).toBeTruthy();
    fireEvent.press(hero.getByLabelText('Lashed by Nia Grace featured work'));
    expect(onOpen).toHaveBeenCalled();
  });

  it('keeps the top on the page, in its own ink, with no photo', () => {
    const hero = render(
      <AfterDarkHero name="Nia Grace" accent="#B9D4FF" page="#EFEAE5" tick={null} details={null} pickedNameStyle={null} />,
    );
    expect(hero.queryByLabelText('Nia Grace featured work')).toBeNull();
    expect(hero.getByText('WELCOME TO MY PAGE')).toHaveStyle({ color: afterDarkColours('#B9D4FF', '#EFEAE5').ink });
    // No glow on a pale page, so the script is drawn once.
    expect(hero.getAllByText('Nia Grace')).toHaveLength(1);
  });

  // Owner, 2026-12-31: a logo place on After Dark's top.
  it('puts their logo above the welcome line, and nothing there without one', () => {
    const withLogo = render(
      <AfterDarkHero name="Nia Grace" accent="#FFF4E8" page="#0A0909" photoUri="eyes" tick={null} details={null} pickedNameStyle={null} logo={<Text>LOGO</Text>} />,
    );
    expect(withLogo.getByText('LOGO')).toBeTruthy();
    expect(withLogo.getByLabelText('Nia Grace')).toBeTruthy();
    const without = render(
      <AfterDarkHero name="Nia Grace" accent="#FFF4E8" page="#0A0909" photoUri="eyes" tick={null} details={null} pickedNameStyle={null} />,
    );
    expect(without.queryByText('LOGO')).toBeNull();
    // The top draws it only for a logo of their own, never their initials.
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const hero = fs.readFileSync(path.join(__dirname, '../features/providers/ProfileHero.tsx'), 'utf8');
    expect(hero).toMatch(/logo=\{hasLogo \? renderLogo\(AFTER_DARK_LOGO_SIZE\) : null\}/);
  });

  it('titles a serif word beside a script one, a renamed section with its last word in the script', () => {
    const title = render(<AfterDarkTitle section="policies" custom={null} title="Policies" colours={DARK} />);
    expect(title.getByText('BOOKING')).toBeTruthy();
    expect(title.getByText('Policy')).toBeTruthy();
    expect(title.getByLabelText('Policies')).toBeTruthy();
    expect(afterDarkTitleParts('services', 'My little menu')).toEqual(['My little', 'menu']);
    expect(afterDarkTitleParts('services', 'Menu')).toEqual(['', 'Menu']);
    const small = render(<AfterDarkTitle section="hours" custom={null} title="Hours" colours={DARK} small />);
    expect(small.getByText('Working')).toBeTruthy();
    expect(small.getByText('Hours')).toBeTruthy();
  });

  it('starts every script word with a capital, and leaves a little space before Find Me (owner, 2026-12-20)', () => {
    for (const [, script] of Object.values(AFTER_DARK_TITLES)) {
      if (script) expect(script[0]).toBe(script[0]!.toUpperCase());
    }
    const find = render(<AfterDarkTitle section="contact" custom={null} title="Contact" colours={DARK} small />);
    expect(StyleSheet.flatten(find.getByText('Find').props['style']).marginRight).toBeGreaterThan(0);
  });

  it('runs the script slightly over the last letter of the word before it (owner, 2026-12-20)', () => {
    const pullOf = (root: ReturnType<typeof render>, word: string) => StyleSheet.flatten(root.getByText(word).props['style']).marginRight as number;
    // Past the gap between the two (6, or 4 in the columns) and the script's own edge.
    expect(pullOf(render(<AfterDarkTitle section="services" custom={null} title="Services" colours={DARK} />), 'SIGNATURE')).toBeLessThan(-10);
    expect(pullOf(render(<AfterDarkTitle section="hours" custom={null} title="Hours" colours={DARK} small />), 'Working')).toBeLessThan(-7);
  });

  it('introduces what they do beside two taped photos, and takes the row with none', () => {
    const about = render(<AfterDarkAbout kicker="Lashes" photos={['a', 'b']} colours={DARK}><Text>Soft, wispy sets.</Text></AfterDarkAbout>);
    expect(about.getByText('INTRODUCING YOUR')).toBeTruthy();
    expect(about.getByText('Lash Artist')).toBeTruthy();
    expect(about.getByText('Soft, wispy sets.')).toBeTruthy();
    const alone = render(<AfterDarkAbout kicker="" photos={[]} colours={DARK}><></></AfterDarkAbout>);
    expect(alone.getByText('Artist')).toBeTruthy();
  });

  it('keeps every policy, two across', () => {
    const grid = render(
      <AfterDarkGrid
        rows={[
          { label: 'Deposit', value: '£20 when you book', icon: 'card-outline' },
          { label: 'Late', value: '10 minutes grace', icon: 'time-outline' },
          { label: 'Cancelling', value: '24 hours notice', icon: 'close-outline' },
          { label: 'Refunds', value: 'Deposits kept', icon: 'refresh-outline', notes: ['Unless I cancel'] },
          { label: 'No-shows', value: 'Full price', icon: 'close-circle-outline' },
        ]}
        colours={DARK}
      />,
    );
    for (const label of ['DEPOSIT', 'LATE', 'CANCELLING', 'REFUNDS', 'NO-SHOWS']) expect(grid.getByText(label)).toBeTruthy();
    expect(grid.getByText('Unless I cancel')).toBeTruthy();
  });

  it('puts the policies over their photo only when they have one', () => {
    const withPhoto = render(<AfterDarkBackdrop uri="work" colours={DARK}><Text>Rules</Text></AfterDarkBackdrop>);
    expect(withPhoto.getByText('Rules')).toBeTruthy();
    expect(withPhoto.UNSAFE_root.findAll(node => node.props['source']?.uri === 'work').length).toBeGreaterThan(0);
    const without = render(<AfterDarkBackdrop uri={null} colours={DARK}><Text>Rules</Text></AfterDarkBackdrop>);
    expect(without.UNSAFE_root.findAll(node => node.props['source']?.uri === 'work')).toHaveLength(0);
  });

  it('ends on Tag me with their Instagram', () => {
    const onInstagram = jest.fn();
    const tag = render(<AfterDarkTagMe photoUri="a" handle="lashedbynia" colours={DARK} onInstagram={onInstagram} />);
    expect(tag.getByText('Tag me')).toBeTruthy();
    expect(tag.getByText('IN YOUR SELFIES')).toBeTruthy();
    expect(tag.getByText('@LASHEDBYNIA')).toBeTruthy();
    fireEvent.press(tag.getByLabelText('Instagram: @lashedbynia'));
    expect(onInstagram).toHaveBeenCalled();
  });
});
