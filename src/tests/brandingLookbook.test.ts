import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { PROVIDER_FONTS } from '../constants/providerFonts';
import { parseThemeKey, decodeCustomTheme } from '../constants/providerThemes';
import {
  LOOKBOOK_EXAMPLES,
  LOOKBOOK_TRADES,
  examplePreviewContent,
  examplesFor,
  lookColourPick,
  madeOwnColours,
  tradeFromKicker,
} from '../features/providers/lookbook/lookbookExamples';
import { exampleThemeKey } from '../features/providers/lookbook/Lookbook';

describe('Get ideas lookbook examples', () => {
  it('uses real page styles, real fonts and unique ids', () => {
    const styleKeys = new Set(PAGE_STYLES.map(s => s.key));
    const fontKeys = new Set(PROVIDER_FONTS.map(f => f.key));
    const ids = new Set<string>();
    for (const e of LOOKBOOK_EXAMPLES) {
      expect(styleKeys.has(e.look.pageStyle)).toBe(true);
      expect(fontKeys.has(e.look.brandFont)).toBe(true);
      expect(ids.has(e.id)).toBe(false);
      ids.add(e.id);
    }
  });

  it('has at least one example for every trade chip', () => {
    for (const trade of LOOKBOOK_TRADES) expect(examplesFor(trade).length).toBeGreaterThan(0);
    expect(examplesFor(null)).toHaveLength(LOOKBOOK_EXAMPLES.length);
  });

  it('gives every example a menu with services to show', () => {
    for (const e of LOOKBOOK_EXAMPLES) {
      const content = examplePreviewContent(e);
      expect(content.about.length).toBeGreaterThan(0);
      expect(content.services.length).toBeGreaterThan(0);
      for (const c of content.categories) expect(content.servicesByCategory?.[c]?.length).toBeGreaterThan(0);
    }
  });

  it('draws each example in its own style and colours', () => {
    for (const e of LOOKBOOK_EXAMPLES) {
      const parsed = parseThemeKey(exampleThemeKey(e));
      expect(parsed.pageStyle).toBe(e.look.pageStyle);
      expect(parsed.sheet.toLowerCase()).toBe(e.look.colours.sheet.toLowerCase());
      expect(decodeCustomTheme(parsed.base)).toEqual({
        backdrop: e.look.colours.backdrop,
        card: e.look.colours.card,
        accent: e.look.colours.accent,
      });
    }
  });
});

describe('tradeFromKicker', () => {
  it('opens on the trade their own line names first', () => {
    expect(tradeFromKicker('LASHES · BROWS')).toBe('lashes');
    expect(tradeFromKicker('NAILS')).toBe('nails');
    expect(tradeFromKicker('Braids · Locs')).toBe('hair');
    expect(tradeFromKicker('AESTHETICS')).toBe('skin');
    expect(tradeFromKicker('MUA')).toBe('makeup');
  });

  it('opens on All when it can’t tell', () => {
    expect(tradeFromKicker('')).toBeNull();
    expect(tradeFromKicker(null)).toBeNull();
    expect(tradeFromKicker('Massage')).toBeNull();
  });
});

describe('madeOwnColours', () => {
  const afterDark = getPageStyle('afterDark');
  const classic = getPageStyle('classic');

  it('is false on a colour set', () => {
    expect(madeOwnColours({ themeChoice: 'blush', customBackdrop: '#000', customCard: '#000', customAccent: '#000', sheetColor: '#000' }, classic)).toBe(false);
  });

  it("is false when they're on a style's own colours, left as they were", () => {
    const own = afterDark.ownColours!;
    expect(madeOwnColours({ themeChoice: 'custom', customBackdrop: own.backdrop, customCard: own.card, customAccent: own.accent, sheetColor: own.sheet }, afterDark)).toBe(false);
  });

  it('is true for colours they made themselves', () => {
    expect(madeOwnColours({ themeChoice: 'custom', customBackdrop: '#123456', customCard: '#FFFFFF', customAccent: '#FF00AA', sheetColor: '#FFFFFF' }, classic)).toBe(true);
  });

  it("takes an example's colours as a Make your own pick", () => {
    const e = LOOKBOOK_EXAMPLES[0]!;
    expect(lookColourPick(e)).toEqual({
      themeChoice: 'custom',
      customBackdrop: e.look.colours.backdrop,
      customCard: e.look.colours.card,
      customAccent: e.look.colours.accent,
      sheetColor: e.look.colours.sheet,
    });
  });
});
