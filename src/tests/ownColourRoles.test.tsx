// With make-your-own colours, a page style that has no content card spreads
// them the same way on every style (owner, 2026-12-20): Backdrop is the page,
// Card is every box (service rows, policy boxes, panels), Accent is Book, the
// titles and the lines. The preset colour sets keep each style's own look.
//
// Each style is drawn, one colour changed at a time, and every place that
// changes is named by the words inside it.
import React from 'react';
import { render } from '@testing-library/react-native';

import { getPageStyle, PAGE_STYLES, type PageStyleKey } from '../constants/pageStyles';
import { contrastRatio, encodeCustomTheme, encodeThemeKey } from '../constants/providerThemes';
import { spreadsColoursByRole } from '../features/providers/colourParts';
import { bookByRole, inRoleBoxes } from '../features/providers/ProfilePageStyle';
import { ProfileStylePreview } from '../features/providers/ProfileStylePreview';


// The page's own contact, hours and About parts read the display settings.
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons', Feather: 'Feather' }));
jest.mock('../components/FramedLogo', () => ({ LogoCircle: () => null }));

type Part = 'backdrop' | 'card' | 'accent';
const FIRST: Record<Part, string> = { backdrop: '#E6CDD3', card: '#FBF3E6', accent: '#8A3355' };
const SECOND: Record<Part, string> = { backdrop: '#CDD8E6', card: '#E8F3FB', accent: '#33558A' };
const COLOUR = /#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/;

type Place = { at: string; prop: string; words: string; value: string; heading: string | null };

function wordsIn(node: unknown, depth = 0): string {
  if (node == null || depth > 6) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(child => wordsIn(child, depth)).join(' ');
  return wordsIn((node as { children?: unknown }).children, depth + 1);
}

function flatStyle(style: unknown): Record<string, unknown> {
  return Array.isArray(style) ? Object.assign({}, ...style.map(flatStyle)) : ((style as Record<string, unknown>) ?? {});
}

function places(node: unknown, at: string, out: Place[], heading: string | null = null) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach((child, i) => places(child, `${at}.${i}`, out, heading)); return; }
  const n = node as { type: string; props?: Record<string, unknown>; children?: unknown };
  const words = wordsIn(n).replace(/\s+/g, ' ').trim();
  // Everything inside a section's title belongs to that title.
  const label = n.props?.['accessibilityLabel'];
  const inHeading = n.props?.['accessibilityRole'] === 'header' && typeof label === 'string' ? label : heading;
  for (const [prop, value] of Object.entries(flatStyle(n.props?.['style']))) {
    if (typeof value === 'string' && COLOUR.test(value)) out.push({ at, prop, words, value, heading: inHeading });
  }
  if (n.props?.['colors']) out.push({ at, prop: 'colors', words, value: JSON.stringify(n.props['colors']), heading: inHeading });
  places(n.children, `${at}/${n.type}`, out, inHeading);
}

function draw(key: PageStyleKey, c: Record<Part, string>): Place[] {
  const page = render(
    <ProfileStylePreview
      themeKey={encodeThemeKey(encodeCustomTheme(c.backdrop, c.card, c.accent), c.backdrop, 'blend', 'rounded', key)}
      gradient={[c.backdrop, c.backdrop]}
      accent={c.accent}
      backgroundImage={null}
      brandFont="default"
      name="Amara Lashes"
      logoUri={null}
      logoFraming={null}
      metaLabels={['LASHES']}
      pillLabels={['LASHES']}
      kicker="LASHES"
      location="Peckham"
      rating="5.0"
      content={{
        about: 'Soft sets from a quiet studio.',
        categories: ['Lashes', 'Brows'],
        services: [{ name: 'Classic set', minutes: 90, price: 45 }, { name: 'Infill', minutes: 45, price: 30 }],
      }}
    />,
  );
  const out: Place[] = [];
  places(page.toJSON(), '', out);
  page.unmount();
  return out;
}

function changedBy(key: PageStyleKey, part: Part, before: Place[]): Place[] {
  const was = new Map(before.map(p => [`${p.at}|${p.prop}`, p.value]));
  return draw(key, { ...FIRST, [part]: SECOND[part] }).filter(p => {
    const old = was.get(`${p.at}|${p.prop}`);
    return old !== undefined && old !== p.value;
  });
}

const POLICY = /deposit|cancellation|late arrival|reschedule/i;
/** A service row or a policy box: what Card paints. */
const isBox = (p: Place) => /£\d/.test(p.words) || (POLICY.test(p.words) && p.words.length < 60);
const fills = (p: Place) => p.prop === 'backgroundColor' || p.prop === 'colors';
const describe_ = (ps: Place[]) => ps.map(p => `${p.prop} on "${p.words.slice(0, 40)}"`);

const BARE = PAGE_STYLES.filter(style => style.barePage && !style.veilPage).map(style => style.key);

describe('make-your-own colours on a page with no content card', () => {
  // Glaze tints every card from the page, its menu card ("The menu …
  // from £30") too, on the page as in the Preview: Glaze has no Card colour
  // of its own yet (glazeColours takes none). Open with the owner, 2026-12-24.
  const glazeMenuCard = (key: PageStyleKey, p: Place) => key === 'glaze' && p.words.startsWith('The menu');
  it.each(BARE)('%s: Backdrop fills only the page', key => {
    const before = draw(key, FIRST);
    expect(describe_(changedBy(key, 'backdrop', before).filter(p => fills(p) && isBox(p) && !glazeMenuCard(key, p)))).toEqual([]);
  });

  // Brand board's tiles take five colours worked out from all of theirs, its
  // policies in turn (owner, 2026-12-30: "these designs were supposed to use
  // multiple colours like the inspos"), so its boxes follow the Accent too.
  it.each(BARE.filter(key => key !== 'brandBoard'))('%s: no box is filled with the Accent', key => {
    const before = draw(key, FIRST);
    // A Book button inside a box is the accent's; the box round it isn't.
    const boxes = changedBy(key, 'accent', before).filter(p => fills(p) && isBox(p) && !/^book( now)?$/i.test(p.words));
    expect(describe_(boxes)).toEqual([]);
  });

  it.each(BARE)('%s: the services title is the Accent', key => {
    const before = draw(key, FIRST);
    // Its words, or the band of the accent they sit on (Glam).
    const title = (p: Place) => p.heading === 'Services';
    // Glaze heads its menu with the name: its Services title is only heard.
    if (!before.some(title)) return;
    expect(changedBy(key, 'accent', before).some(title)).toBe(true);
  });

  it.each(BARE)('%s: Book is the Accent', key => {
    const before = draw(key, FIRST);
    expect(changedBy(key, 'accent', before).some(p => /\bbook\b|→/i.test(p.words))).toBe(true);
  });
});

describe('who spreads colours by role', () => {
  const custom = encodeCustomTheme('#E6CDD3', '#FBF3E6', '#8A3355');

  it('is make-your-own colours on a page with no content card, and nothing else', () => {
    expect(spreadsColoursByRole(getPageStyle('typeset'), encodeThemeKey(custom, '#E6CDD3', 'blend', 'rounded', 'typeset'))).toBe(true);
    // A preset colour set keeps the style's own spread.
    expect(spreadsColoursByRole(getPageStyle('typeset'), encodeThemeKey('app', '#E6CDD3', 'blend', 'rounded', 'typeset'))).toBe(false);
    // A style with a content card already gives each colour one place.
    expect(spreadsColoursByRole(getPageStyle('classic'), encodeThemeKey(custom, '#E6CDD3', 'blend', 'rounded', 'classic'))).toBe(false);
    // Sheer and Artist draw on dark glass, with no card.
    expect(spreadsColoursByRole(getPageStyle('sheer'), encodeThemeKey(custom, '#E6CDD3', 'blend', 'rounded', 'sheer'))).toBe(false);
  });

  it('fills a filled Book with the accent and lines an outlined one with it, readable on the page', () => {
    expect(bookByRole({ backgroundColor: '#26201E' }, '#8A3355', '#E6CDD3')).toEqual({ button: { backgroundColor: '#8A3355' }, ink: '#FFFFFF' });
    const lined = bookByRole({ borderColor: '#26201E', backgroundColor: 'transparent' }, '#F0D0DA', '#F5EEF0');
    expect(lined.button.borderColor).toBe(lined.ink);
    expect(contrastRatio(lined.ink, '#F5EEF0')).toBeGreaterThanOrEqual(3);
  });

  it('writes a box\'s words so they read on the card colour', () => {
    for (const card of ['#FBF3E6', '#1E1A18', '#8A3355', '#C9A27E']) {
      const box = inRoleBoxes({ card: '#FFFFFF', ink: '#1E1C1B', soft: '#4E4A47' }, card);
      expect(box.card).toBe(card);
      expect(contrastRatio(box.ink, card)).toBeGreaterThanOrEqual(4.5);
    }
    // No card colour: as the style drew it.
    expect(inRoleBoxes({ card: '#FFFFFF', ink: '#1E1C1B', soft: '#4E4A47' }, null).card).toBe('#FFFFFF');
  });
});
