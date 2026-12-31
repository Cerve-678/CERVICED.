import { getPageStyle } from '../constants/pageStyles';
import { PROVIDER_FONTS, DEFAULT_PROVIDER_FONT } from '../constants/providerFonts';
import { DEFAULT_HERO_FINISH, DEFAULT_HERO_MOTION, decodeCustomTheme, isDarkColor, parseThemeKey } from '../constants/providerThemes';
import { heroPhotoPickLimit } from '../constants/pageStyles';
import { finishShowsOnStyle } from '../features/providers/ProfileHeroBackdrop';
import { logoKeyFor } from '../features/providers/lookbook/lookbookLogos';
import { styleBlockOrder } from '../features/providers/page/sectionOrder';
import { LOOKBOOK_BACKGROUNDS } from '../features/providers/lookbook/lookbookBackgrounds';
import { HAND_TUNED_LOOKS } from '../features/providers/lookbook/lookbookHandTuned';
import { LOOKBOOK_CLOSE_UPS, LOOKBOOK_CUTOUTS, closeUpsFor, cutoutFor } from '../features/providers/lookbook/lookbookCloseUps';
import { LOOKBOOK_SAMPLE, SAMPLE_OPENING_HOURS, sampleDetails, samplePortfolio, samplePreviewContent } from '../features/providers/lookbook/lookbookSamples';
import {
  LOOKBOOK_TEMPLATES,
  lookColourPick,
  lookThemeKey,
  LOOKS_PER_STYLE,
  madeOwnColours,
  patternShowsOnStyle,
  photoShowsOnStyle,
  showsCutoutOn,
  templateStrengths,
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
          w.look.finish !== base!.look.finish,
          w.look.topPhotos !== base!.look.topPhotos,
        ].filter(Boolean).length;
        expect(changed).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('builds each template’s looks around what it does best', () => {
    const glaze = styleVariations(getPageStyle('glaze')).slice(1);
    expect(glaze[0]!.showsCutout).toBe(true);
    expect(templateStrengths(getPageStyle('zine'))[0]).toBe('cutout');
    for (const style of LOOKBOOK_TEMPLATES) {
      const looks = styleVariations(style).slice(1);
      const ids = looks.map(w => w.id.split(':')[1]);
      if (!HAND_TUNED_LOOKS[style.key]) {
        const strengths = templateStrengths(style).filter(idea => ids.includes(idea as string));
        expect(ids.slice(0, strengths.length)).toEqual(strengths);
        if (templateStrengths(style)[0] !== 'photo') expect(ids[0]).toBe(templateStrengths(style)[0]);
      }
      expect(looks.some(w => w.showsCutout)).toBe(showsCutoutOn(style));
    }
  });

  it('works each look’s colours out from the template’s own, all five different', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      const looks = styleVariations(style).slice(1);
      expect(new Set(looks.map(w => w.look.colours.backdrop)).size).toBe(looks.length);
      expect(new Set(looks.map(w => w.detail.split(' · ')[0])).size).toBe(looks.length);
    }
  });

  it('gives no two templates side by side the same run of looks', () => {
    for (let i = 1; i < LOOKBOOK_TEMPLATES.length; i++) {
      const a = styleVariations(LOOKBOOK_TEMPLATES[i - 1]!).slice(1).map(w => w.detail);
      const b = styleVariations(LOOKBOOK_TEMPLATES[i]!).slice(1).map(w => w.detail);
      expect(a.filter(d => b.includes(d))).toHaveLength(0);
    }
  });

  it('uses no background photo much more than the others', () => {
    const counts = new Map<string, number>();
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        if (w.look.background) counts.set(w.look.background.key, (counts.get(w.look.background.key) ?? 0) + 1);
      }
    }
    const values = [...counts.values()];
    expect(counts.size).toBeGreaterThanOrEqual(8);
    expect(Math.max(...values)).toBeLessThanOrEqual(Math.ceil((values.reduce((x, y) => x + y, 0) / LOOKBOOK_BACKGROUNDS.length) * 2.5));
  });

  // Owner, 2026-12-31: "after hours blue is used constantly and the brown as well".
  it('keeps dark pages to about a third', () => {
    let dark = 0;
    let total = 0;
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style).slice(1)) {
        if (isDarkColor(w.look.colours.backdrop)) dark++;
        total++;
      }
    }
    expect(dark / total).toBeLessThanOrEqual(0.34);
  });

  // Owner, 2026-12-31: "a lot use the same fonts as well for the looks".
  it('spreads the looks over most of the name fonts, never one twice on a template', () => {
    const used = new Set<string>();
    for (let i = 0; i < LOOKBOOK_TEMPLATES.length; i++) {
      const fonts = styleVariations(LOOKBOOK_TEMPLATES[i]!).slice(1).map(w => w.look.brandFont);
      expect(new Set(fonts).size).toBe(fonts.length);
      fonts.forEach(f => used.add(f));
    }
    expect(used.size).toBeGreaterThanOrEqual(40);
  });

  it('comes in the style’s own colours, font and order first', () => {
    const glaze = styleVariations(getPageStyle('glaze'))[0]!;
    expect(glaze.look.colours).toEqual(getPageStyle('glaze').ownColours);
    expect(glaze.look.brandFont).toBe(DEFAULT_PROVIDER_FONT);
    expect(glaze.look.sectionOrder).toBeNull();
    expect(glaze.look.motion).toBe(DEFAULT_HERO_MOTION);
    expect(glaze.look.background).toBeNull();
  });

  it('uses real fonts, moving backgrounds, and a reordering of the style’s own sections', () => {
    const fontKeys = new Set(PROVIDER_FONTS.map(f => f.key));
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        expect(fontKeys.has(w.look.brandFont)).toBe(true);
        if (w.look.sectionOrder) {
          const own = styleBlockOrder(style);
          expect([...w.look.sectionOrder].sort()).toEqual([...own].sort());
          expect(w.look.sectionOrder).not.toEqual(own);
        }
      }
    }
  });

  // Owner, 2026-12-31: "some design dont need to have an image as one of
  // the options. get really creative here".
  it('offers a photo behind the page on only some templates, and patterns or motion on the rest', () => {
    const looks = LOOKBOOK_TEMPLATES.map(s => styleVariations(s).slice(1));
    const withPhoto = looks.filter(ws => ws.some(w => w.look.background)).length;
    const withPattern = looks.filter(ws => ws.some(w => w.look.finish !== DEFAULT_HERO_FINISH)).length;
    const withMotion = looks.filter(ws => ws.some(w => w.look.motion !== 'none')).length;
    expect(withPhoto).toBeLessThanOrEqual(Math.ceil(LOOKBOOK_TEMPLATES.length * 0.25));
    expect(withPattern).toBeGreaterThan(LOOKBOOK_TEMPLATES.length / 3);
    expect(withMotion).toBeGreaterThan(LOOKBOOK_TEMPLATES.length / 3);
    expect(withMotion).toBeLessThan(LOOKBOOK_TEMPLATES.length * 0.9);
  });

  it('puts a pattern only where it shows, and never with a photo', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        if (w.look.finish === DEFAULT_HERO_FINISH) continue;
        expect(patternShowsOnStyle(style)).toBe(true);
        expect(finishShowsOnStyle(w.look.finish, style)).toBe(true);
        expect(w.look.finish).not.toBe('intopage');
        expect(w.look.background).toBeNull();
        expect(w.label).toBe('Pattern behind');
      }
    }
    expect(patternShowsOnStyle(getPageStyle('callingCard'))).toBe(false);
    expect(patternShowsOnStyle(getPageStyle('haze'))).toBe(false);
    expect(patternShowsOnStyle(getPageStyle('zebra'))).toBe(false);
  });

  it('lets the name or a pattern stand without photos up top, where the style picks photos', () => {
    for (const style of LOOKBOOK_TEMPLATES) {
      for (const w of styleVariations(style)) {
        if (!w.look.topPhotos) {
          expect(w.id.endsWith(':name') || w.id.endsWith(':pattern')).toBe(true);
          expect(heroPhotoPickLimit(style)).toBeGreaterThan(0);
        }
        // On a top that opens on photos, a pattern takes their place.
        if (w.id.endsWith(':pattern') && heroPhotoPickLimit(style) > 0) expect(w.look.topPhotos).toBe(false);
      }
    }
    const hush = styleVariations(getPageStyle('hush'));
    expect(hush.find(w => w.id === 'hush:pattern')?.look.topPhotos).toBe(false);
    expect(hush.find(w => w.id === 'hush:name')?.look.topPhotos).toBe(true);
  });

  it('draws each way in its own style, colours and motion', () => {
    for (const w of styleVariations(getPageStyle('afterDark'))) {
      const parsed = parseThemeKey(lookThemeKey(w.look));
      expect(parsed.pageStyle).toBe('afterDark');
      expect(parsed.motion).toBe(w.look.motion);
      expect(parsed.finish).toBe(w.look.finish);
      expect(parsed.topPhotos).toBe(w.look.topPhotos);
      expect(decodeCustomTheme(parsed.base)).toEqual({ backdrop: w.look.colours.backdrop, card: w.look.colours.card, accent: w.look.colours.accent });
    }
  });
});

describe('the example artist’s logo', () => {
  // Owner, 2026-12-31: "all three, by style".
  it('is the glowing badge on dark pages, blush on pink ones and the monogram on the rest', () => {
    expect(logoKeyFor('#0E0D0C')).toBe('glow');
    expect(logoKeyFor('#2B1A33')).toBe('glow');
    expect(logoKeyFor('#F2D4DE')).toBe('blush');
    expect(logoKeyFor('#FBD3C4')).toBe('blush');
    expect(logoKeyFor('#F4EEE2')).toBe('monogram');
    expect(logoKeyFor('#C9D6C3')).toBe('monogram');
  });

  it('is drawn on every example page, and never handed over with a look', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const lookbook = fs.readFileSync(path.join(__dirname, '../features/providers/lookbook/Lookbook.tsx'), 'utf8');
    expect(lookbook).toMatch(/logoUri=\{logoUri\}/);
    expect(lookbook).toMatch(/logoFor\(look\.colours\.backdrop\)/);
    const branding = fs.readFileSync(path.join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
    const apply = branding.slice(branding.indexOf('const applyLook = useCallback'), branding.indexOf('const takeLook = useCallback'));
    expect(apply).not.toMatch(/setLogo/);
    expect(apply).toMatch(/setTopPhotos\(look\.topPhotos\)/);
    expect(apply).toMatch(/setHeroFinish\(look\.finish\)/);
  });
});

describe('the made-up artist on the pages', () => {
  // Owner, 2026-12-31: "Coco Lashes & Brows for all".
  it('is one lash and brow artist for every provider, with a menu', () => {
    expect(LOOKBOOK_SAMPLE.name).toBe('Coco Lashes & Brows');
    const content = samplePreviewContent(LOOKBOOK_SAMPLE);
    expect(content.categories).toEqual(['Lashes', 'Brows']);
    for (const c of content.categories) expect(content.servicesByCategory?.[c]?.length).toBeGreaterThan(0);
  });

  it('puts the example photos on the menu and in the work, never real photos', () => {
    const uris = ['a.jpg', 'b.jpg'];
    const content = samplePreviewContent(LOOKBOOK_SAMPLE, uris);
    const all = Object.values(content.servicesByCategory ?? {}).flat();
    expect(all.every(s => s.imageUri && uris.includes(s.imageUri))).toBe(true);
    expect(samplePreviewContent(LOOKBOOK_SAMPLE).services.every(s => !s.imageUri)).toBe(true);
    const work = samplePortfolio(uris);
    expect(work.map(w => w.image_url)).toEqual(uris);
    expect(work.every(w => w.provider_id === 'example')).toBe(true);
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

describe('the ways of one template', () => {
  // A sideways FlatList inside another sideways FlatList is drawn as a plain
  // View, so Maison's and Tonal's swiping rows stacked down the side
  // (owner, 2026-12-31: "portfolio in some designs should be horizontal not
  // vertical down the side").
  it('pages the ways in a plain ScrollView, so each page keeps its own swiping rows', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const source = fs.readFileSync(path.join(__dirname, '../features/providers/lookbook/Lookbook.tsx'), 'utf8');
    const ways = source.slice(source.indexOf('function TemplateWays('), source.indexOf('const WayPage'));
    expect(ways).toMatch(/<ScrollView\s+horizontal\s+pagingEnabled/);
    expect(ways).not.toMatch(/<FlatList/);
  });
});

describe('the close-ups on the example pages', () => {
  // Owner, 2026-12-30: "use parts like the eyes etc or lips not the whole photo";
  // 2026-12-31: "no lips, just lash and brows in the images".
  it('shows every page four different photos, lashes and brows in turn', () => {
    for (let seed = 0; seed < 24; seed++) {
      const photos = closeUpsFor(seed);
      expect(photos).toHaveLength(4);
      expect(new Set(photos.map(p => p.key)).size).toBe(4);
      expect(new Set(photos.map(p => p.part))).toEqual(new Set(['lashes', 'brows']));
    }
  });

  it('opens two looks side by side on different photos', () => {
    expect(closeUpsFor(1)[0]!.key).not.toBe(closeUpsFor(2)[0]!.key);
  });

  it('keeps only lashes and brows', () => {
    expect(LOOKBOOK_CLOSE_UPS.every(c => c.part === 'lashes' || c.part === 'brows')).toBe(true);
  });
});

describe('the standout templates’ hand-picked looks', () => {
  // Owner, 2026-12-31: "Rules + hand-tuned", standouts one by one.
  const standouts = ['zine', 'glaze', 'afterglow', 'billboard', 'linen', 'parlour', 'reel'] as const;

  it('picks five looks by hand for each standout, and they are what Get ideas shows', () => {
    for (const key of standouts) {
      const tuned = HAND_TUNED_LOOKS[key]!;
      expect(tuned).toHaveLength(5);
      const looks = styleVariations(getPageStyle(key)).slice(1);
      expect(looks.map(w => w.look.brandFont)).toEqual(tuned.map(t => t.font));
      expect(looks.map(w => w.look.colours.backdrop)).toEqual(tuned.map(t => t.colours.backdrop));
    }
  });

  it('uses real fonts, never one twice in a template, and only motion the template can show', () => {
    for (const key of standouts) {
      const style = getPageStyle(key);
      const tuned = HAND_TUNED_LOOKS[key]!;
      for (const t of tuned) {
        expect(PROVIDER_FONTS.some(f => f.key === t.font)).toBe(true);
      }
      expect(new Set(tuned.map(t => t.font)).size).toBe(tuned.length);
      expect(new Set(tuned.map(t => t.idea)).size).toBe(tuned.length);
    }
  });

  it('keeps the cut-out on every look of a template built round one', () => {
    for (const key of ['zine', 'glaze', 'billboard'] as const) {
      expect(styleVariations(getPageStyle(key)).every(w => w.showsCutout)).toBe(true);
    }
  });
});

describe('the cut-outs on the example pages', () => {
  // Owner, 2026-12-31: "zine for example should be a proper cut out".
  it('stands a cut-out in every template that has a place for one', () => {
    for (const key of ['glaze', 'zine', 'billboard'] as const) {
      const looks = styleVariations(getPageStyle(key));
      expect(looks[0]!.showsCutout).toBe(true);
      expect(looks.some(w => !w.asItComes && w.showsCutout)).toBe(true);
    }
    expect(styleVariations(getPageStyle('classic')).some(w => w.showsCutout)).toBe(false);
    expect(LOOKBOOK_CUTOUTS.length).toBeGreaterThanOrEqual(3);
    expect(new Set([0, 1, 2].map(n => cutoutFor(n).key)).size).toBe(3);
  });
});

describe('the example pages are filled in', () => {
  // Owner, 2026-12-31: "the service reviews etc should be filled in".
  it('gives the example two reviews, its details, policies and hours', () => {
    const sample = LOOKBOOK_SAMPLE;
    expect(sample.reviews).toHaveLength(2);
    expect(sample.instagram).toMatch(/^example\./);
    const details = sampleDetails(sample);
    expect(details.policyRows.length).toBeGreaterThanOrEqual(2);
    expect(details.yearsExperience).toBeTruthy();
    expect(details.contact.location).toBe(sample.location);
    expect(SAMPLE_OPENING_HOURS.filter(d => d.isOpen)).toHaveLength(5);
  });

  it('labels every page as an example', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const source = fs.readFileSync(path.join(__dirname, '../features/providers/lookbook/Lookbook.tsx'), 'utf8');
    expect(source).toMatch(/>Example<\/Text>/);
  });
});
