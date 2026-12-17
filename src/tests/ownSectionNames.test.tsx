// Own section names (owner, 2026-12-11): a provider renames the headings on
// their page from Branding → Layout → Order of your page.
// Spec: docs/superpowers/specs/2026-12-11-own-section-names-design.md.

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, type PageStyle } from '../constants/pageStyles';
import { PageSectionHeading, RuledJumpBar, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { SectionOrderCard } from '../features/providers/SectionOrderCard';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import {
  RENAMABLE_SECTIONS,
  SECTION_NAME_LABELS,
  SECTION_NAME_SUGGESTIONS,
  cleanSectionTitle,
  normalizeSectionTitles,
  ownSectionTitle,
  rowSections,
  sectionLabel,
  withSectionTitle,
} from '../features/providers/page/sectionTitles';
import { translate } from '../i18n/translate';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }: { name: string }) => require('react').createElement(require('react-native').Text, null, `icon:${name}`),
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}), impactAsync: jest.fn(async () => {}), ImpactFeedbackStyle: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({
    isDarkMode: false,
    palette: {
      text: '#000000', sub: '#7E6667', border: '#DDDDDD', surface: '#EDE8E2', surfaceRaised: '#FFFFFF',
      accent: '#5C4033', accentText: '#5C4033', accentDim: 'rgba(92,64,51,0.12)', onAccent: '#FFFFFF',
    },
  }),
}));

describe('section names: keeping what was typed', () => {
  it('keeps one line, no spaces at the ends, and at most 30 characters', () => {
    expect(cleanSectionTitle('  The   Menu \n')).toBe('The Menu');
    expect(cleanSectionTitle('x'.repeat(40))).toHaveLength(30);
    // An emoji is one character, not two.
    expect(Array.from(cleanSectionTitle('💅'.repeat(31)))).toHaveLength(30);
    expect(cleanSectionTitle(42)).toBe('');
    // No controls or invisible direction marks, which the database refuses too.
    expect(cleanSectionTitle('The\u0000 Menu\u202E')).toBe('The Menu');
  });

  it('reads only sections that can be renamed, and no names as null', () => {
    expect(normalizeSectionTitles({ about: 'Meet Jade', faq: 'Questions', custom: 'Mine', services: 3 })).toEqual({ about: 'Meet Jade' });
    expect(normalizeSectionTitles({ about: '   ' })).toBeNull();
    expect(normalizeSectionTitles('About')).toBeNull();
    expect(normalizeSectionTitles(null)).toBeNull();
  });

  it('takes a section back to the style\'s heading when its box is emptied', () => {
    const one = withSectionTitle(null, 'services', 'The Menu');
    expect(one).toEqual({ services: 'The Menu' });
    expect(withSectionTitle(one, 'reviews', 'Kind Words')).toEqual({ services: 'The Menu', reviews: 'Kind Words' });
    expect(withSectionTitle(one, 'services', '  ')).toBeNull();
  });

  it('heads Specialities with the Services name on a link-only page, and never names their own sections', () => {
    const titles = { services: 'The Menu' };
    expect(ownSectionTitle(titles, 'specialities')).toBe('The Menu');
    expect(ownSectionTitle(titles, 'faq')).toBeNull();
    expect(sectionLabel(titles, 'reviews')).toBe('Reviews');
    expect(sectionLabel(titles, 'services')).toBe('The Menu');
  });

  it('gives a row that holds two sections a box for each, and their own sections none', () => {
    expect(rowSections('hoursContact')).toEqual(['hours', 'contact']);
    expect(rowSections('aboutPolicies')).toEqual(['about', 'policies']);
    expect(rowSections('photos')).toEqual(['portfolio']);
    expect(rowSections('policyPictures')).toEqual(['policyPages']);
    expect(rowSections('ownSections')).toEqual([]);
  });

  it('has the approved ready-made names in English, and every one in every language', () => {
    expect(SECTION_NAME_SUGGESTIONS.services.map(key => translate('en', key))).toEqual(['The Menu', 'Treatments', 'What I Do']);
    expect(SECTION_NAME_SUGGESTIONS.hours.map(key => translate('en', key))).toEqual(['Studio Hours', 'When I\'m In', 'Hours']);
    expect(SECTION_NAME_SUGGESTIONS.policyPages.map(key => translate('en', key))).toEqual(['The Full Policy', 'Read Before Booking']);
    for (const lang of ['en', 'de', 'es', 'fr', 'pl']) {
      for (const section of RENAMABLE_SECTIONS) {
        for (const key of [SECTION_NAME_LABELS[section], ...SECTION_NAME_SUGGESTIONS[section]]) {
          expect(translate(lang, key)).not.toBe(key);
        }
      }
    }
  });
});

const palette = (style: PageStyle, sectionTitles: PageStylePalette['sectionTitles'] = null): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background: '#F6EDEF', cardBackground: '#FFFFFF', accent: '#9C4A5E',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: style, sectionTitles,
});

function allText(node: ReturnType<typeof render>): string {
  const texts: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') texts.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      const props = (value as { props?: Record<string, unknown>; children?: unknown }).props ?? {};
      for (const key of ['accessibilityLabel', 'text']) if (typeof props[key] === 'string') texts.push(props[key] as string);
      walk((value as { children?: unknown }).children);
    }
  };
  walk(node.toJSON());
  return texts.join(' ').toLowerCase();
}

describe('section names on the page', () => {
  it('heads Services with their name in every page style, which screen readers hear too', () => {
    for (const style of PAGE_STYLES) {
      const page = render(<PageSectionHeading section="services" palette={palette(style, { services: 'The Menu' })} />);
      if (page.toJSON() === null) continue; // Classic draws its heading inside the card.
      expect([style.key, allText(page)]).toEqual([style.key, expect.stringContaining('menu')]);
      page.unmount();
    }
  });

  it('keeps the style\'s own heading without a name', () => {
    const hush = getPageStyle('hush');
    render(<PageSectionHeading section="policies" palette={palette(hush)} />);
    expect(screen.getByText('A FEW GENTLE NOTES')).toBeTruthy();
  });

  it('keeps each style\'s lettering: Hush\'s spaced capitals, Tonal\'s lowercase', () => {
    render(<PageSectionHeading section="policies" palette={palette(getPageStyle('hush'), { policies: 'House Rules' })} />);
    expect(screen.getByText('HOUSE RULES')).toBeTruthy();
  });

  it('keeps Blush\'s Policies without a title of its own, as the style draws it', () => {
    const blush = PAGE_STYLES.find(style => style.heading === 'blushCaps')!;
    const page = render(<PageSectionHeading section="policies" palette={palette(blush, { policies: 'House Rules' })} />);
    expect(page.toJSON()).toBeNull();
  });

  it('names the links in the jump bar', () => {
    render(<RuledJumpBar sections={['about', 'services', 'reviews']} sheet="#FFFFFF" titles={{ services: 'The Menu' }} />);
    expect(screen.getByText('THE MENU')).toBeTruthy();
    expect(screen.getByText('ABOUT')).toBeTruthy();
  });

  it('names the links in every top that has a menu of them', () => {
    for (const file of ['BentoHero', 'ArcHero', 'BlurHero', 'PlannerHero']) {
      const source = readFileSync(join(__dirname, '../features/providers/heroes', `${file}.tsx`), 'utf8');
      expect([file, source.includes('PAGE_SECTION_TITLES[key]')]).toEqual([file, false]);
      expect([file, source.includes('sectionLabel(sectionTitles, key)')]).toEqual([file, true]);
    }
  });
});

const colours = { text: '#000000', sub: '#777777', card: '#FFFFFF', border: '#DDDDDD', accent: '#5C4033' };

function renderCard(style: PageStyle, titles: Record<string, string> | null, onChangeTitles = jest.fn()) {
  render(
    <SectionOrderCard
      order={resolveBlockOrder(null, style)}
      hasSavedOrder={false}
      style={style}
      policyPlacement="afterServices"
      isLinkOnly={false}
      styleName={style.name}
      colours={colours}
      onChange={jest.fn()}
      onReset={jest.fn()}
      titles={titles}
      onChangeTitles={onChangeTitles}
    />,
  );
  return onChangeTitles;
}

describe('Branding → Order of your page: the ✎', () => {
  it('puts a ✎ on every row but their own sections, pinned rows included', () => {
    const aboutInHero = PAGE_STYLES.find(style => style.aboutInHero && style.separateAboutAndPolicies)!;
    renderCard(aboutInHero, null);
    expect(screen.getByTestId('section-rename-about')).toBeTruthy();
    expect(screen.getByTestId('section-rename-services')).toBeTruthy();
    expect(screen.queryByTestId('section-rename-ownSections')).toBeNull();
  });

  it('shows a name already given under the row', () => {
    renderCard(getPageStyle('velvet'), { hours: 'Studio Hours', contact: 'Find Me' });
    expect(screen.getByText('Studio Hours · Find Me')).toBeTruthy();
  });

  it('names Opening hours and Contact in two boxes, typed or picked, and saves both', () => {
    const onChangeTitles = renderCard(getPageStyle('velvet'), null);
    fireEvent.press(screen.getByTestId('section-rename-hoursContact'));
    expect(screen.getByText('Name this section')).toBeTruthy();
    expect(screen.getByTestId('section-name-input-hours')).toBeTruthy();
    expect(screen.getByTestId('section-name-input-contact')).toBeTruthy();
    expect(screen.getAllByText('Leave it empty to keep your page style\'s heading.')).toHaveLength(2);
    fireEvent.changeText(screen.getByTestId('section-name-input-hours'), '  When we\'re open ');
    fireEvent.press(screen.getByText('Get in Touch'));
    fireEvent.press(screen.getByTestId('section-name-save'));
    expect(onChangeTitles).toHaveBeenCalledWith({ hours: 'When we\'re open', contact: 'Get in Touch' });
  });

  it('takes a section back to the style\'s heading when its box is emptied', () => {
    const onChangeTitles = renderCard(getPageStyle('velvet'), { services: 'The Menu' });
    fireEvent.press(screen.getByTestId('section-rename-services'));
    expect(screen.getByTestId('section-name-input-services').props['value']).toBe('The Menu');
    fireEvent.changeText(screen.getByTestId('section-name-input-services'), '');
    fireEvent.press(screen.getByTestId('section-name-save'));
    expect(onChangeTitles).toHaveBeenCalledWith(null);
  });
});

describe('section names are saved and read everywhere the page draws', () => {
  const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

  it('saves with Branding and reads with the public page', () => {
    expect(read('screens/provider/BrandingScreen.tsx')).toContain('section_titles: ownSectionNames');
    expect(read('services/database/providers.ts')).toMatch(/section_order,\n\s+section_titles,/);
    expect(read('features/providers/page/providerPagePalette.ts')).toContain('sectionTitles: provider?.sectionTitles ?? null');
  });

  it('keeps the database to the same sections and the same 30 characters', () => {
    const sql = read('../supabase/migrations/20261217130000_providers_section_titles.sql');
    for (const section of RENAMABLE_SECTIONS) expect(sql).toContain(`'${section}'`);
    expect(sql).toContain('BETWEEN 1 AND 30');
  });
});
