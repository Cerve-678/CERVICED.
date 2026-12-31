import { getPageStyle } from '../constants/pageStyles';
import { PROVIDER_FONTS, DEFAULT_PROVIDER_FONT } from '../constants/providerFonts';
import { DEFAULT_HERO_MOTION, decodeCustomTheme, isDarkColor, parseThemeKey } from '../constants/providerThemes';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import { motionShowsOnStyle } from '../features/providers/ProfileHeroBackdrop';
import { LOOKBOOK_CLOSE_UPS, TRADE_CLOSE_UP_PARTS, closeUpsFor } from '../features/providers/lookbook/lookbookCloseUps';
import { LOOKBOOK_SAMPLES, LOOKBOOK_TRADES, sampleFor, samplePortfolio, samplePreviewContent, tradeFromKicker } from '../features/providers/lookbook/lookbookSamples';
import {
  LOOKBOOK_TEMPLATES,
  lookColourPick,
  lookThemeKey,
  LOOK_RECIPES,
  LOOKS_PER_STYLE,
  madeOwnColours,
  photoShowsOnStyle,
  styleVariations,
} from '../features/providers/lookbook/lookbookVariations';

describe('Get ideas: each template shown several ways', () => {
  it('covers every style but Make your own', () => {
    expect(LOOKBOOK_TEMPLATES.length).toBeGreaterThan(50);
    expect(LOOKBOOK_TEMPLATES.some(s => s.key === 'custom')).toBe(false);
  });

  it('gives every template how it comes then five designed looks, each with its own id, name and parts', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const ways = styleVariations(style);
      expect(ways.length).toBe(1 + LOOKS_PER_STYLE);
      expect(ways[0]!.asItComes).toBe(true);
      expect(ways.slice(1).every(w => !w.asItComes)).toBe(true);
      expect(new Set(ways.map(w => w.id)).size).toBe(ways.length);
      expect(new Set(ways.map(w => w.label)).size).toBe(ways.length);
      expect(new Set(ways.map(w => w.photoSeed)).size).toBe(ways.length);
      for (const w of ways) {
        expect(w.label.length).toBeGreaterThan(0);
        expect(w.detail.length).toBeGreaterThan(0);
        expect(w.look.pageStyle).toBe(style.key);
      }
    }
  });

  // Owner, 2026-12-30: one change per swipe, from the same short lists,
  // was "basic ... reusing the same ideas".
  it('changes several things at once in every look', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const [base, ...rest] = styleVariations(style);
      for (const w of rest) {
        const changed = [
          JSON.stringify(w.look.colours) !== JSON.stringify(base!.look.colours),
          w.look.brandFont !== base!.look.brandFont,
          w.look.nameCase !== base!.look.nameCase,
          JSON.stringify(w.look.sectionOrder) !== JSON.stringify(base!.look.sectionOrder),
          w.look.motion !== base!.look.motion,
          w.look.background !== base!.look.background,
        ].filter(Boolean).length;
        expect(changed).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('gives styles side by side different looks', () => {
    for (let i = 1; i < LOOKBOOK_TEMPLATES.length; i++) {
      const prev = new Set(styleVariations(LOOKBOOK_TEMPLATES[i - 1]!).slice(1).map(w => w.label));
      const here = styleVariations(LOOKBOOK_TEMPLATES[i]!).slice(1).map(w => w.label);
      expect(here.filter(l => prev.has(l)).length).toBeLessThanOrEqual(2);
    }
  });

  it('uses every look somewhere, and no two looks share a name, colours and font', () => {
    const used = new Set(LOOKBOOK_TEMPLATES.flatMap(s => styleVariations(s).slice(1).map(w => w.label)));
    expect(used.size).toBe(LOOK_RECIPES.length);
    expect(new Set(LOOK_RECIPES.map(r => r.name)).size).toBe(LOOK_RECIPES.length);
    const sets = LOOK_RECIPES.flatMap(r => r.sets);
    expect(new Set(sets.map(set => set.colours.backdrop)).size).toBe(sets.length);
    expect(new Set(sets.map(set => set.name)).size).toBe(sets.length);
    expect(new Set(LOOK_RECIPES.map(r => r.fonts[0])).size).toBe(LOOK_RECIPES.length);
  });

  // Owner, 2026-12-30: "sometime the background image chosen doesn't
  // complement or even show that well ... choose ones that add something".
  it('puts a photo behind only where it shows, and only beside colours of its own tone', () => {
    const lightness = (hex: string) => {
      const n = parseInt(hex.slice(1), 16);
      const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v / 255);
      return (Math.max(...c) + Math.min(...c)) / 2;
    };
    let shown = 0;
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style).slice(1)) {
        if (!w.look.background) continue;
        shown++;
        expect(photoShowsOnStyle(style)).toBe(true);
        expect(Math.abs(lightness(w.look.background.tone) - lightness(w.look.colours.backdrop))).toBeLessThanOrEqual(0.35);
      }
    }
    expect(shown).toBeGreaterThan(0);
    expect(photoShowsOnStyle(getPageStyle('haze'))).toBe(false);
    expect(LOOKBOOK_TEMPLATES.filter(s => s.barePage && s.key !== 'serenade').every(s => !photoShowsOnStyle(s))).toBe(true);
  });

  it('never names a moving background over a photo, which the page doesn’t draw', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        if (w.look.background) expect(w.look.motion).toBe('none');
      }
    }
  });

  // Owner, 2026-12-31: "after hours blue is used constantly and the brown as well".
  it('shows no one colour set over and over, and keeps dark pages to about a third', () => {
    const counts = new Map<string, number>();
    let dark = 0;
    let total = 0;
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style).slice(1)) {
        counts.set(w.look.colours.backdrop, (counts.get(w.look.colours.backdrop) ?? 0) + 1);
        if (isDarkColor(w.look.colours.backdrop)) dark++;
        total++;
      }
    }
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(14);
    expect(dark / total).toBeLessThanOrEqual(0.36);
  });

  // Owner, 2026-12-31: "a lot use the same fonts as well for the looks".
  it('spreads the looks over most of the name fonts, never one twice on a style', () => {
    const used = new Set<string>();
    for (let i = 0; i < LOOKBOOK_TEMPLATES.length; i++) {
      const fonts = styleVariations(LOOKBOOK_TEMPLATES[i]!).slice(1).map(w => w.look.brandFont);
      expect(new Set(fonts).size).toBe(fonts.length);
      fonts.forEach(f => used.add(f));
      if (i > 0) {
        const prev = new Set(styleVariations(LOOKBOOK_TEMPLATES[i - 1]!).slice(1).map(w => w.look.brandFont));
        expect(fonts.filter(f => prev.has(f)).length).toBeLessThanOrEqual(2);
      }
    }
    expect(used.size).toBeGreaterThanOrEqual(45);
  });

  it('comes in the style’s own colours, font and order first', () => {
    const glaze = styleVariations(getPageStyle('glaze'))[0]!;
    expect(glaze.look.colours).toEqual(getPageStyle('glaze').ownColours);
    expect(glaze.look.brandFont).toBe(DEFAULT_PROVIDER_FONT);
    expect(glaze.look.sectionOrder).toBeNull();
    expect(glaze.look.motion).toBe(DEFAULT_HERO_MOTION);
    expect(glaze.look.background).toBeNull();
  });

  it('uses real fonts, moving backgrounds the style shows, and a reordering of the style’s own sections', () => {
    const fontKeys = new Set(PROVIDER_FONTS.map(f => f.key));
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        expect(fontKeys.has(w.look.brandFont)).toBe(true);
        expect(motionShowsOnStyle(w.look.motion, style)).toBe(true);
        if (w.look.sectionOrder) {
          const own = styleBlockOrder(style);
          expect([...w.look.sectionOrder].sort()).toEqual([...own].sort());
          expect(w.look.sectionOrder[0]).not.toBe(own[0]);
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

  it('puts the example photos on the menu and in the work, never real photos', () => {
    const uris = ['a.jpg', 'b.jpg'];
    const content = samplePreviewContent(LOOKBOOK_SAMPLES.nails, uris);
    const all = Object.values(content.servicesByCategory ?? {}).flat();
    expect(all.every(s => s.imageUri && uris.includes(s.imageUri))).toBe(true);
    expect(samplePreviewContent(LOOKBOOK_SAMPLES.nails).services.every(s => !s.imageUri)).toBe(true);
    const work = samplePortfolio(uris);
    expect(work.map(w => w.image_url)).toEqual(uris);
    expect(work.every(w => w.provider_id === 'example')).toBe(true);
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

describe('the close-ups on the example pages', () => {
  // Owner, 2026-12-30: "use parts like the eyes etc or lips not the whole photo".
  it('shows each trade its own kind of work first, four different photos a page', () => {
    for (const trade of LOOKBOOK_TRADES) {
      for (let seed = 0; seed < 12; seed++) {
        const photos = closeUpsFor(trade, seed);
        expect(photos).toHaveLength(4);
        expect(new Set(photos.map(p => p.key)).size).toBe(4);
        for (const p of photos) expect(TRADE_CLOSE_UP_PARTS[trade]).toContain(p.part);
      }
      expect(closeUpsFor(trade, 0)[0]!.part).toBe(TRADE_CLOSE_UP_PARTS[trade][0]);
    }
  });

  it('opens two looks side by side on different photos', () => {
    for (const trade of LOOKBOOK_TRADES) {
      expect(closeUpsFor(trade, 1)[0]!.key).not.toBe(closeUpsFor(trade, 2)[0]!.key);
    }
  });

  it('has a close-up of every part a trade asks for', () => {
    for (const parts of Object.values(TRADE_CLOSE_UP_PARTS)) {
      for (const part of parts) expect(LOOKBOOK_CLOSE_UPS.some(c => c.part === part)).toBe(true);
    }
  });
});
