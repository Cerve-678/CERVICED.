import {
  contrastRatio,
  resolveProviderTheme,
  SHEET_OPTIONS,
} from '../constants/providerThemes';
import {
  APP_DEFAULT_CHROME_THEME,
  resolveChromeTheme,
} from '../features/provider-registration/infoRegChromeTheme';

// Owner, 2026-12-09: Info & Reg went "black on black" once a provider picked
// the Black content area. The editor draws its header, section titles and
// labels straight on the content area, and its fields and cards on the card
// colour, so both have to read with the one ink the chrome hands out.

const sheet = (key: string) => SHEET_OPTIONS.find(o => o.key === key)!.color;

describe('Info & Reg chrome on the provider\'s content area', () => {
  it('stays the app default while a provider is filling it out for the first time', () => {
    expect(resolveChromeTheme(false, `black|${sheet('black')}`)).toBe(APP_DEFAULT_CHROME_THEME);
  });

  it('keeps a light content area exactly as the theme gives it', () => {
    const pt = resolveProviderTheme('app');
    const chrome = resolveChromeTheme(true, 'app');
    expect(chrome).toMatchObject({ bg: pt.bg, card: pt.card, text: pt.text, sub: pt.sub, isDark: false });
  });

  it.each(['black', 'brown', 'wine'])('reads on the %s content area, on the page and on its cards', key => {
    for (const theme of ['app', 'black', 'blush', 'charcoal']) {
      const chrome = resolveChromeTheme(true, `${theme}|${sheet(key)}`);
      for (const ground of [chrome.bg, chrome.card, chrome.surface]) {
        expect(contrastRatio(chrome.text, ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(chrome.sub, ground)).toBeGreaterThanOrEqual(4.5);
      }
      // Buttons and picked pills are filled with the accent: they have to
      // show against the page, not sink into it (Black's accent is #000000).
      expect(contrastRatio(chrome.accent, chrome.bg)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(chrome.onAccent, chrome.accent)).toBeGreaterThanOrEqual(4.5);
      expect(chrome.isDark).toBe(true);
    }
  });

  // Owner, 2026-12-09: "the triple black isn't nicely displayed… can't see
  // text, Save and bluish button". Black backdrop, cards, accent and page.
  describe('triple black', () => {
    const TRIPLE = `custom:#000000:#000000:#000000|${sheet('black')}`;

    it('lifts the cards off the page so fields and boxes show', () => {
      const chrome = resolveChromeTheme(true, TRIPLE, '#000000');
      expect(contrastRatio(chrome.card, chrome.bg)).toBeGreaterThanOrEqual(1.2);
      expect(contrastRatio(chrome.text, chrome.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(chrome.sub, chrome.card)).toBeGreaterThanOrEqual(4.5);
    });

    it('lifts the black accent so Save and the picked pills show, with text that reads on them', () => {
      const chrome = resolveChromeTheme(true, TRIPLE, '#000000');
      expect(contrastRatio(chrome.accent, chrome.bg)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(chrome.accent, chrome.card)).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(chrome.onAccent, chrome.accent)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('starts from the provider\'s own saved accent, not the theme\'s', () => {
    expect(resolveChromeTheme(true, 'app', '#C2185B').accent).toBe('#C2185B');
  });

  it('reads on every content area there is', () => {
    for (const { color } of SHEET_OPTIONS) {
      const chrome = resolveChromeTheme(true, `app|${color}`);
      expect(contrastRatio(chrome.text, chrome.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(chrome.text, chrome.card)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
