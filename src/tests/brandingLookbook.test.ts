import { getPageStyle } from '../constants/pageStyles';
import { PROVIDER_FONTS, DEFAULT_PROVIDER_FONT } from '../constants/providerFonts';
import { DEFAULT_HERO_MOTION, decodeCustomTheme, parseThemeKey } from '../constants/providerThemes';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import { LOOKBOOK_SAMPLES, LOOKBOOK_TRADES, sampleFor, samplePreviewContent, tradeFromKicker } from '../features/providers/lookbook/lookbookSamples';
import {
  LOOKBOOK_TEMPLATES,
  lookColourPick,
  lookThemeKey,
  madeOwnColours,
  styleVariations,
} from '../features/providers/lookbook/lookbookVariations';

describe('Get ideas: each template shown several ways', () => {
  it('covers every style but Make your own', () => {
    expect(LOOKBOOK_TEMPLATES.length).toBeGreaterThan(50);
    expect(LOOKBOOK_TEMPLATES.some(s => s.key === 'custom')).toBe(false);
  });

  it('gives every template at least four ways, each with its own id and label', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const ways = styleVariations(style);
      expect(ways.length).toBeGreaterThanOrEqual(5);
      expect(ways[0]!.change).toBe('asItComes');
      expect(new Set(ways.map(w => w.id)).size).toBe(ways.length);
      for (const w of ways) {
        expect(w.label.length).toBeGreaterThan(0);
        expect(w.look.pageStyle).toBe(style.key);
      }
    }
  });

  it('changes only one thing in each way', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const [base, ...rest] = styleVariations(style);
      for (const w of rest) {
        const changed = [
          w.look.colours !== base!.look.colours,
          w.look.brandFont !== base!.look.brandFont,
          JSON.stringify(w.look.sectionOrder) !== JSON.stringify(base!.look.sectionOrder),
          w.look.motion !== base!.look.motion,
          w.look.background !== base!.look.background,
        ].filter(Boolean).length;
        expect(changed).toBe(1);
      }
    }
  });

  it('comes in the style’s own colours, font and order first', () => {
    const glaze = styleVariations(getPageStyle('glaze'))[0]!;
    expect(glaze.look.colours).toEqual(getPageStyle('glaze').ownColours);
    expect(glaze.look.brandFont).toBe(DEFAULT_PROVIDER_FONT);
    expect(glaze.look.sectionOrder).toBeNull();
    expect(glaze.look.motion).toBe(DEFAULT_HERO_MOTION);
    expect(glaze.look.background).toBeNull();
  });

  it('shows every style over one of the background photos', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const photo = styleVariations(style).find(w => w.change === 'background');
      expect(photo?.look.background).toBeTruthy();
      expect(photo?.label).toMatch(/photo behind$/);
    }
  });

  it('uses real fonts and a reordering of the style’s own sections', () => {
    const fontKeys = new Set(PROVIDER_FONTS.map(f => f.key));
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        expect(fontKeys.has(w.look.brandFont)).toBe(true);
        if (w.change === 'sections') {
          const own = styleBlockOrder(style);
          expect([...w.look.sectionOrder!].sort()).toEqual([...own].sort());
          expect(w.look.sectionOrder![0]).not.toBe(own[0]);
        }
      }
    }
  });

  it('draws each way in its own style, colours and motion', () => {
    for (const w of styleVariations(getPageStyle('afterDark'))) {
      const parsed = parseThemeKey(lookThemeKey(w.look));
      expect(parsed.pageStyle).toBe('afterDark');
      expect(parsed.motion).toBe(w.look.motion);
      expect(decodeCustomTheme(parsed.base)).toEqual({ backdrop: w.look.colours.backdrop, card: w.look.colours.card, accent: w.look.colours.accent });
    }
  });
});

describe('the made-up artist on the pages', () => {
  it('has one per trade, each with a menu', () => {
    for (const trade of LOOKBOOK_TRADES) {
      const content = samplePreviewContent(LOOKBOOK_SAMPLES[trade]);
      expect(content.services.length).toBeGreaterThan(0);
      for (const c of content.categories) expect(content.servicesByCategory?.[c]?.length).toBeGreaterThan(0);
    }
  });

  it('follows the provider’s own trade, or lashes when it can’t tell', () => {
    expect(tradeFromKicker('LASHES · BROWS')).toBe('lashes');
    expect(tradeFromKicker('Braids · Locs')).toBe('hair');
    expect(tradeFromKicker('AESTHETICS')).toBe('skin');
    expect(tradeFromKicker('MUA')).toBe('makeup');
    expect(tradeFromKicker('Massage')).toBeNull();
    expect(sampleFor('NAILS').trade).toBe('nails');
    expect(sampleFor('').trade).toBe('lashes');
  });
});

describe('madeOwnColours', () => {
  const afterDark = getPageStyle('afterDark');
  const classic = getPageStyle('classic');

  it('is false on a colour set, or a style’s own colours left as they were', () => {
    expect(madeOwnColours({ themeChoice: 'blush', customBackdrop: '#000', customCard: '#000', customAccent: '#000', sheetColor: '#000' }, classic)).toBe(false);
    const own = afterDark.ownColours!;
    expect(madeOwnColours({ themeChoice: 'custom', customBackdrop: own.backdrop, customCard: own.card, customAccent: own.accent, sheetColor: own.sheet }, afterDark)).toBe(false);
  });

  it('is true for colours they made themselves', () => {
    expect(madeOwnColours({ themeChoice: 'custom', customBackdrop: '#123456', customCard: '#FFFFFF', customAccent: '#FF00AA', sheetColor: '#FFFFFF' }, classic)).toBe(true);
  });

  it('takes a way’s colours as a Make your own pick', () => {
    const look = styleVariations(afterDark)[1]!.look;
    expect(lookColourPick(look)).toEqual({
      themeChoice: 'custom',
      customBackdrop: look.colours.backdrop,
      customCard: look.colours.card,
      customAccent: look.colours.accent,
      sheetColor: look.colours.sheet,
    });
  });
});

describe('the list of styles', () => {
  // Owner, 2026-12-30: "when i go on a template it goes back to the beginning
  // when i leave the template". Swapping the list out for the opened style
  // threw its scroll place away; the style now opens over the list instead.
  it('stays mounted under an opened style, so Back returns to the same place', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const source = fs.readFileSync(path.join(__dirname, '../features/providers/lookbook/Lookbook.tsx'), 'utf8');
    expect(source).not.toMatch(/if \(open\) \{\s*return <TemplateWays/);
    expect(source).toMatch(/\{open && \(\s*<View style=\{StyleSheet\.absoluteFill\}>\s*<TemplateWays/);
  });
});
