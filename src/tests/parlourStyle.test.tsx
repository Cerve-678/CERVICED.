import { readFileSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { AboutWithPortrait } from '../features/providers/page/AboutPortrait';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, type PageSectionKey } from '../constants/pageStyles';
import { contrastRatio, resolveProviderTheme } from '../constants/providerThemes';
import { policiesBringOwnSurface, showsDividerAbove, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  PARLOUR_CAPS, ParlourHero, ParlourPolicies, ParlourThankYou, ParlourTitle,
  parlourCapsType, parlourColours, parlourSheetStyle, parlourWidth,
} from '../features/providers/heroes/ParlourHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { HERO_TOP_PADDING, heroTopPadding } from '../features/providers/page/heroTopPadding';

const PLUM = parlourColours('#E8C6D2', '#3A2433');

describe('Parlour (owner, 2026-12-20, round six, after the cocoa serif intake form; "go with 11")', () => {
  it('has its own top, titles, policies, rows, Book and photos, used by no other fixed style', () => {
    const style = getPageStyle('parlour');
    const own = { hero: 'parlourTop', heading: 'parlourCaps', policies: 'parlourRadios', serviceLayout: 'parlourRadios', buttonShape: 'parlourLink', photoLayout: 'squares' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'parlour')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.parlourPage).map(s => s.key)).toEqual(['parlour']);
    expect(heroPhotoPickLimit(style)).toBe(0);
    expect(policiesBringOwnSurface(style)).toBe(true);
  });

  it('opens in Cloud\'s colours, its grey with the slate accent (owner, 2026-12-24)', () => {
    const cloud = resolveProviderTheme('cloud');
    expect(getPageStyle('parlour').ownColours).toEqual({ backdrop: cloud.gradient[0], card: '#F4F4F5', accent: cloud.accent, sheet: cloud.gradient[0] });
    expect(getPageStyle('parlour').ownColours).toEqual({ backdrop: '#E8E9EB', card: '#F4F4F5', accent: '#3E4859', sheet: '#E8E9EB' });
  });

  it('runs About, the services, the policies, their own lists, hours and contact, then the work', () => {
    expect(resolveBlockOrder(null, getPageStyle('parlour')).slice(0, 6)).toEqual(['about', 'services', 'policies', 'ownSections', 'hoursContact', 'photos']);
  });

  it('has a hairline above every section, as its top runs into them on one panel', () => {
    const palette = { accent: '#E8C6D2', background: '#45362F', pageStyle: getPageStyle('parlour') } as unknown as PageStylePalette;
    for (const section of ['about', 'services', 'policies', 'portfolio'] as PageSectionKey[]) expect(showsDividerAbove(palette, section)).toBe(true);
  });

  it('starts its panel clear of the back and share buttons', () => {
    expect(heroTopPadding('parlourTop', false, 110)).toBeGreaterThan(Math.max(110, HERO_TOP_PADDING));
  });

  it('draws the panel as one: the top has the head, the sheet the sides and foot, in the same fill', () => {
    const { getByLabelText } = render(
      <ParlourHero name="Lashes by Nia" phrase="" location="" accent="#E8C6D2" page="#3A2433" logo={null} tick={null} details={null} />,
    );
    const head = StyleSheet.flatten(getByLabelText('Lashes by Nia').parent?.parent?.props['style']);
    const sheet = parlourSheetStyle(PLUM);
    expect(head).toMatchObject({ backgroundColor: PLUM.panelFill, borderColor: PLUM.edge, borderWidth: 1, borderBottomWidth: 0 });
    expect(sheet).toMatchObject({ backgroundColor: PLUM.panelFill, borderColor: PLUM.edge, borderWidth: 1, borderTopWidth: 0 });
    expect(sheet.marginHorizontal).toBe(head.marginHorizontal);
    expect(sheet.paddingHorizontal).toBe(head.paddingHorizontal);
  });

  it('sets the name on as few lines as keep it big, never breaking a word', () => {
    expect(parlourCapsType('Lashes by Nia', 320, 62, 50)).toEqual({ lines: ['Lashes', 'by Nia'], size: 62 });
    expect(parlourCapsType('Glow', 320, 62, 50)).toEqual({ lines: ['Glow'], size: 62 });
    for (const name of ['The Beauty Room of Peckham', 'minksbyfifii', 'Extraordinarybeautystudio', 'A B C D E F', '  ']) {
      const { lines, size } = parlourCapsType(name, 320, 62, 50);
      expect(lines.length).toBeLessThanOrEqual(3);
      expect(lines.join(' ')).toBe(name.trim().replace(/\s+/g, ' '));
      expect(size).toBeLessThanOrEqual(62);
      expect(Math.max(...lines.map(parlourWidth)) * size).toBeLessThanOrEqual(320);
    }
  });

  it('draws the top: the name, what they do and where, and Book now', () => {
    const onBook = jest.fn();
    const { getByText, getByLabelText } = render(
      <ParlourHero name="Lashes by Nia" phrase="Lash extensions" location="Hackney" accent="#E8C6D2" page="#3A2433" logo={<Text>logo</Text>} onBookNow={onBook} tick={null} details={null} />,
    );
    expect(getByLabelText('Lashes by Nia')).toBeTruthy();
    expect(StyleSheet.flatten(getByText('LASHES').props['style']).fontFamily).toBe(PARLOUR_CAPS);
    expect(getByText('Lash extensions · Hackney')).toBeTruthy();
    fireEvent.press(getByText('BOOK NOW'));
    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('opens on their logo, never their photo (it is beside the About), and no Book where nothing can be booked', () => {
    const { queryByText } = render(
      <ParlourHero name="Glow" phrase="" location="" accent="#E8C6D2" page="#3A2433" logo={<Text>logo</Text>} tick={null} details={null} />,
    );
    expect(queryByText('logo')).toBeTruthy();
    expect(queryByText('BOOK NOW')).toBeNull();
    // ProfileHero never hands Parlour's top their photo (owner, 2026-12-23).
    const hero = readFileSync(join(__dirname, '../features/providers/ProfileHero.tsx'), 'utf8');
    const parlour = hero.slice(hero.indexOf('<ParlourHero'), hero.indexOf('/>', hero.indexOf('<ParlourHero')));
    expect(parlour).not.toContain('portraitUri');
  });

  it('puts A photo of you on the right of the About instead, on the page and in the preview (owner, 2026-12-23)', () => {
    // The page's plain About is the part it shares with the Preview (page/ProviderPageStyleAbout).
    for (const file of ['../features/providers/page/ProviderPageStyleAbout.tsx', '../features/providers/ProfileStylePreview.tsx']) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source).not.toMatch(/AboutWithPortrait uri=\{pageStyle\.parlourPage \? null/);
      expect(source).toContain('right={!!pageStyle.parlourPage}');
    }
    const { toJSON } = render(
      <AboutWithPortrait uri="https://example.com/nia.jpg" name="Glow" ringColor="#000" right><Text>Hello</Text></AboutWithPortrait>,
    );
    const row = toJSON();
    expect(row && !Array.isArray(row) ? StyleSheet.flatten(row.props['style']) : null).toMatchObject({ flexDirection: 'row-reverse' });
  });

  it('titles its sections as the mockup, and uses the name they gave one', () => {
    const title = (section: PageSectionKey, usual: string, custom: string | null = null) => {
      const { getByRole } = render(<ParlourTitle section={section} custom={custom} title={usual} colours={PLUM} />);
      return getByRole('header').props['children'];
    };
    expect(title('policies', 'Policies')).toBe('BOOKING POLICIES');
    expect(title('keyInfo', 'Key Information')).toBe('BEFORE YOUR APPOINTMENT');
    expect(title('faq', 'FAQs')).toBe('QUESTIONS');
    expect(title('reviews', 'Reviews')).toBe('REVIEWS');
    expect(title('policies', 'House Rules', 'House Rules')).toBe('HOUSE RULES');
  });

  it('puts every policy beside a filled round button', () => {
    const rows = ['Deposit', 'Running late'].map(label => ({ label, value: `${label} words.` }));
    const { getByText, getAllByTestId } = render(<ParlourPolicies rows={rows} colours={PLUM} />);
    expect(getByText('Deposit words.')).toBeTruthy();
    expect(getAllByTestId('parlour-radio-filled', { includeHiddenElements: true })).toHaveLength(2);
  });

  it('reads in any colours they pick', () => {
    for (const page of ['#E8E9EB', '#3A2433', '#45362F', '#EFE7DD', '#FFFFFF', '#141313', '#7A2B3A']) {
      for (const accent of ['#E8C6D2', '#45362F', '#F2A7C3', '#FFFFFF', '#000000']) {
        const colours = parlourColours(accent, page);
        expect(contrastRatio(colours.ink, colours.panel)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.soft, colours.panel)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.accent, colours.panel)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colours.title, colours.panel)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colours.onButton, colours.button)).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('ends with a thank-you, and their Instagram when they have one', () => {
    const onInstagram = jest.fn();
    const { getByText, getByLabelText, queryByLabelText, rerender } = render(<ParlourThankYou handle="lashesbynia" colours={PLUM} onInstagram={onInstagram} />);
    expect(getByText('Thank you for choosing me')).toBeTruthy();
    fireEvent.press(getByLabelText('Instagram: @lashesbynia'));
    expect(onInstagram).toHaveBeenCalledTimes(1);
    rerender(<ParlourThankYou handle="" colours={PLUM} onInstagram={onInstagram} />);
    expect(queryByLabelText(/Instagram/)).toBeNull();
  });
});
