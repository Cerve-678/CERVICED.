// Pins the moving backgrounds added to Branding & Style on 2026-12-06 (and
// the seven cartoons added on 2026-12-07): the
// choice survives a save on every kind of page style, an older build that
// doesn't know about it reads every other part exactly as before, and the
// butterfly's flight and the seeded positions behave.
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import {
  HERO_MOTIONS,
  LINK_ONLY_HERO_MOTIONS,
  SHEET_BG,
  encodeThemeKey,
  parseThemeKey,
} from '../constants/providerThemes';
import { flightProgress, seededRandoms } from '../features/providers/ProfileHeroMotion';
import { BUTTON_ROW, CARTOONS, EASE, beeAt, channels, edgeRestSpans, pathLength, track, wobbled } from '../features/providers/ProfileHeroCartoons';

const withoutMotion = (key: string) => key.split('|').slice(0, 7).join('|');

describe('moving background in profile_theme', () => {
  it('offers still, the six the owner picked, then the seven cartoons, in order', () => {
    expect(HERO_MOTIONS.map(m => m.key)).toEqual([
      'none', 'lava', 'bokeh', 'bubbles', 'butterfly', 'sparkle', 'flow',
      'polish', 'puff', 'cat', 'bee', 'bird', 'snail', 'doodles',
    ]);
  });

  it('leaves the stored value exactly as it was when the background is still', () => {
    expect(encodeThemeKey('clay', SHEET_BG)).toBe('clay');
    expect(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'none'))
      .toBe(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch'));
  });

  it('round-trips each motion on a plain page', () => {
    for (const { key } of HERO_MOTIONS) {
      expect(parseThemeKey(encodeThemeKey('garnet', '#F7E1E6', 'bloom', 'rounded', 'classic', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, key)).motion).toBe(key);
    }
  });

  it('keeps Monogram letters, Typeset script titles and Custom picks beside it', () => {
    const mono = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'monogram', 'melt', DEFAULT_CUSTOM_CHOICES, 'AB', false, 'lava'));
    expect(mono.monogram).toBe('AB');
    expect(mono.motion).toBe('lava');

    const typeset = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'typeset', 'melt', DEFAULT_CUSTOM_CHOICES, '', true, 'sparkle'));
    expect(typeset.styleExtra).toBe(true);
    expect(typeset.motion).toBe('sparkle');

    const custom = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'flow'));
    expect(custom.custom).toEqual(DEFAULT_CUSTOM_CHOICES);
    expect(custom.motion).toBe('flow');
  });

  it('reads the same as before in a build that only knows the first seven parts', () => {
    const cases: Parameters<typeof encodeThemeKey>[] = [
      ['garnet', '#F7E1E6', 'bloom', 'square', 'classic', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'bubbles'],
      ['garnet', SHEET_BG, 'blend', 'rounded', 'monogram', 'melt', DEFAULT_CUSTOM_CHOICES, 'AB', false, 'butterfly'],
      ['garnet', SHEET_BG, 'sheen', 'rounded', 'typeset', 'melt', DEFAULT_CUSTOM_CHOICES, '', true, 'bokeh'],
    ];
    for (const args of cases) {
      const key = encodeThemeKey(...args);
      const still = encodeThemeKey(...(args.slice(0, 9) as Parameters<typeof encodeThemeKey>));
      const { motion: _moving, ...rest } = parseThemeKey(withoutMotion(key));
      const { motion: _still, ...expected } = parseThemeKey(still);
      expect(rest).toEqual(expected);
    }
  });

  it('ignores a motion it does not know', () => {
    expect(parseThemeKey('garnet|#F7E1E6|blend|rounded|classic|melt||confetti').motion).toBe('none');
  });

  it('stays still on a link-only page', () => {
    expect(LINK_ONLY_HERO_MOTIONS).toEqual(['none']);
  });
});

describe('the butterfly and the scattered shapes', () => {
  it('flies in, rests near the name, then flies off', () => {
    expect(flightProgress(0)).toBe(0);
    expect(flightProgress(0.5)).toBe(0.5);
    expect(flightProgress(0.47)).toBe(0.5);
    expect(flightProgress(1)).toBeCloseTo(1);
    let last = -1;
    for (let u = 0; u <= 1; u += 0.01) {
      const s = flightProgress(u);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
  });

  it('puts the bubbles and stars in the same places every time', () => {
    expect(seededRandoms(5, 11)).toEqual(seededRandoms(5, 11));
    expect(seededRandoms(5, 11)).not.toEqual(seededRandoms(5, 23));
    for (const n of seededRandoms(50, 7)) {
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe('the cartoons', () => {
  it('has a drawing for every cartoon on offer', () => {
    const cartoons = ['polish', 'puff', 'cat', 'bee', 'bird', 'snail', 'doodles'] as const;
    expect(Object.keys(CARTOONS).sort()).toEqual([...cartoons].sort());
    for (const key of cartoons) expect(HERO_MOTIONS.some(m => m.key === key)).toBe(true);
  });

  it('moves between poses, holding at either end', () => {
    const stops = [[0.2, 10], [0.6, 30]];
    expect(track(0, stops)).toBe(10);
    expect(track(0.4, stops)).toBe(20);
    expect(track(1, stops)).toBe(30);
    // Eased in and out, halfway is still halfway; the ends are exact.
    const eased = [[0, 0, EASE.inOut], [1, 100]];
    expect(track(0.5, eased)).toBeCloseTo(50);
    expect(track(0.25, eased)).toBeLessThan(25);
  });

  it('carries x and opacity from the last pose, and rests everything else', () => {
    const ch = channels([{ at: 0, x: 40, o: 0, sx: 1.2 }, { at: 50, y: -10 }, { at: 100, x: 0 }]);
    expect(ch.x.map(s => s[1])).toEqual([40, 40, 0]);
    expect(ch.o.map(s => s[1])).toEqual([0, 0, 0]);
    expect(ch.sx.map(s => s[1])).toEqual([1.2, 1, 1]);
    expect(ch.y.map(s => s[1])).toEqual([0, -10, 0]);
    expect(ch.x.map(s => s[0])).toEqual([0, 0.5, 1]);
  });

  it('flies the bee down the sides, clear of the logo, and changes sides off the edge', () => {
    // Where the logo sits across the options page's 220 width, plus half the bee.
    for (let i = 0; i <= 200; i++) {
      const [x] = beeAt(i / 200);
      expect(x < 70 - 17 || x > 150 + 17).toBe(true);
    }
    // Each loop starts and ends past the edge, so the jumps aren't seen.
    for (const s of [0, 0.4999, 0.5, 0.99999]) {
      const [x] = beeAt(s);
      expect(x < -17 || x > 220 + 17).toBe(true);
    }
  });

  it('rests the characters on the edge either side of the buttons, on the page', () => {
    for (const [name, [left, right]] of Object.entries(edgeRestSpans())) {
      expect({ name, clear: right <= BUTTON_ROW.left || left >= BUTTON_ROW.right }).toEqual({ name, clear: true });
      expect({ name, onPage: left >= 0 && right <= 220 }).toEqual({ name, onPage: true });
    }
  });

  it('measures and wobbles the doodles', () => {
    expect(pathLength('M0 0 L30 40')).toBeCloseTo(50);
    expect(pathLength('M0 0 Q5 0 10 0')).toBeCloseTo(10);
    expect(pathLength('M0 0 C3 0 7 0 10 0')).toBeCloseTo(10);
    const heart = 'M30 104 C14 92 18 78 30 88 C42 78 46 92 30 104';
    expect(wobbled(heart, 31)).toBe(wobbled(heart, 31));
    expect(wobbled(heart, 31)).not.toBe(heart);
    expect(Math.abs(pathLength(wobbled(heart, 31)) - pathLength(heart))).toBeLessThan(pathLength(heart) * 0.15);
  });
});

describe('the butterfly and the cartoons on the edge go in front of the page top (user, 2026-12-09 and 2026-12-11)', () => {
  // Required here, not imported at the top, so the rest of this file doesn't
  // load the finishes' SVG module.
  const { motionDrawsInFront } = require('../features/providers/ProfileHeroBackdrop') as typeof import('../features/providers/ProfileHeroBackdrop');
  const fs = require('fs') as typeof import('fs');
  const path = require('path') as typeof import('path');

  it('draws in front only the butterfly and the cartoons that stay clear of the buttons', () => {
    // Bird and Snail cross the page, over the buttons and the name, so they
    // stay behind it; the backgrounds that fill the top would cover the name.
    expect(HERO_MOTIONS.filter(m => motionDrawsInFront(m.key)).map(m => m.key)).toEqual(['butterfly', 'polish', 'puff', 'cat']);
    expect(motionDrawsInFront(undefined)).toBe(false);
  });

  it('draws the rest over the page colour on a page with no content area, where the colour hid them', () => {
    const { motionDrawsOverPage } = require('../features/providers/ProfileHeroBackdrop') as typeof import('../features/providers/ProfileHeroBackdrop');
    const overBare = HERO_MOTIONS.filter(m => motionDrawsOverPage(m.key, true)).map(m => m.key);
    expect(overBare).toEqual(['lava', 'bokeh', 'bubbles', 'sparkle', 'flow', 'bee', 'bird', 'snail', 'doodles']);
    // Each motion is drawn in exactly one layer.
    for (const m of HERO_MOTIONS) {
      if (m.key === 'none') continue;
      expect(motionDrawsInFront(m.key) !== motionDrawsOverPage(m.key, true)).toBe(true);
    }
    expect(HERO_MOTIONS.some(m => motionDrawsOverPage(m.key, false))).toBe(false);
    expect(motionDrawsOverPage(undefined, true)).toBe(false);
  });

  it('draws every one in front of a solid top, faded, rather than greying them out (owner, 2026-12-31)', () => {
    const { frontMotionOpacity, MOTION_OVER_TOP_OPACITY } = require('../features/providers/ProfileHeroBackdrop') as typeof import('../features/providers/ProfileHeroBackdrop');
    const { PAGE_STYLES } = require('../constants/pageStyles') as typeof import('../constants/pageStyles');
    // Measured on 2026-12-11: Lava, Bird and the rest didn't show behind these tops at all.
    expect(PAGE_STYLES.filter(p => p.topHidesMotion).map(p => p.key).sort()).toEqual(['boutique', 'callingCard', 'latte', 'lounge', 'neon']);
    for (const m of HERO_MOTIONS) {
      if (m.key === 'none') continue;
      expect(motionDrawsInFront(m.key, true)).toBe(true);
    }
    expect(motionDrawsInFront('none', true)).toBe(false);
    // The ones that always go in front keep their full strength; the rest are faded over the block.
    expect(frontMotionOpacity('cat', true)).toBe(1);
    expect(frontMotionOpacity('butterfly', true)).toBe(1);
    expect(frontMotionOpacity('lava', true)).toBe(MOTION_OVER_TOP_OPACITY);
    expect(frontMotionOpacity('bird', true)).toBe(MOTION_OVER_TOP_OPACITY);
    expect(frontMotionOpacity('lava', false)).toBe(1);
    expect(MOTION_OVER_TOP_OPACITY).toBeLessThan(0.6);
  });

  it('tells every screen that draws a page when its top is solid, so a motion is drawn once', () => {
    for (const file of [
      'src/screens/client/ProviderProfileScreen.tsx',
      'src/web/ProviderWebPage.tsx',
      'src/web/dev/PageStylePreview.tsx',
      'src/features/providers/ProfileStylePreview.tsx',
      'src/features/provider-registration/InfoRegPagePreview.tsx',
    ]) {
      const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
      expect(source).toMatch(/<ProfileHeroBackdrop[\s\S]*?topHidesMotion=\{!!(palette\.)?pageStyle\.topHidesMotion\}/);
      expect(source).toMatch(/<ProfileHeroFrontMotion[\s\S]*?topHidesMotion=\{!!(palette\.)?pageStyle\.topHidesMotion\}/);
    }
  });

  it('draws them over the page colour wherever a page with no content area shows', () => {
    for (const file of [
      'src/screens/client/ProviderProfileScreen.tsx',
      'src/web/ProviderWebPage.tsx',
      'src/features/providers/ProfileStylePreview.tsx',
      'src/features/provider-registration/InfoRegPagePreview.tsx',
    ]) {
      const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
      expect(source).toMatch(/<ProfileHeroPageMotion[\s\S]*?barePage=\{!!pageStyle\.barePage\}/);
      // The finish goes behind the whole page, in place of the flat page colour.
      expect(source).toMatch(/finishDrawsOverPage\([\s\S]*?\)\s*\?\s*<BarePageFinish[\s\S]*?: <BarePageWash/);
      expect(source).toMatch(/<ProfileHeroBackdrop[\s\S]*?barePage=\{!!pageStyle\.barePage\}/);
    }
  });

  it('draws it over the top wherever the whole page shows, and not twice', () => {
    for (const file of [
      'src/screens/client/ProviderProfileScreen.tsx',
      'src/web/ProviderWebPage.tsx',
      'src/screens/provider/ProviderMyProfileScreen.tsx',
      'src/features/providers/ProfileStylePreview.tsx',
    ]) {
      const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
      expect(source).toContain('<ProfileHeroFrontMotion');
      expect(source).toContain('frontMotionDrawnSeparately');
    }
  });

  it('keeps its flight under the buttons over the client profile', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'screens', 'client', 'ProviderProfileScreen.tsx'), 'utf8');
    expect(source).toMatch(/<ProfileHeroFrontMotion[\s\S]*?below=\{headerBottom\}/);
  });
});

describe('the hero finish on a page with no content area (owner, 2026-12-31)', () => {
  const { finishDrawsOverPage, finishShowsOnStyle } = require('../features/providers/ProfileHeroBackdrop') as typeof import('../features/providers/ProfileHeroBackdrop');
  const { getPageStyle, PAGE_STYLES } = require('../constants/pageStyles') as typeof import('../constants/pageStyles');
  const { HERO_FINISHES } = require('../constants/providerThemes') as typeof import('../constants/providerThemes');
  const keys = HERO_FINISHES.map(f => f.key);

  it('keeps the second colour readable under the sections, which sit straight on the finish', () => {
    const { readableSecondColour } = require('../features/providers/ProfileHeroBackdrop') as typeof import('../features/providers/ProfileHeroBackdrop');
    const { contrastRatio } = require('../constants/providerThemes') as typeof import('../constants/providerThemes');
    // A shade of the page colour comes back as it is.
    expect(readableSecondColour('#4A2C20', '#6B4A3E')).toBe('#6B4A3E');
    // A pale second colour under white ink on a dark page is pulled toward the page.
    const pulled = readableSecondColour('#4A2C20', '#F5E6DC');
    expect(pulled).not.toBe('#F5E6DC');
    expect(contrastRatio('#F2EDEA', pulled)).toBeGreaterThanOrEqual(4.5);
    // And a dark one under dark ink on a pale page.
    expect(contrastRatio('#26201E', readableSecondColour('#F4ECEC', '#3A1F2A'))).toBeGreaterThanOrEqual(4.5);
  });

  it('draws the picked finish behind the page, where the page colour used to hide it', () => {
    const typeset = getPageStyle('typeset');
    expect(keys.filter(k => finishDrawsOverPage(k, typeset))).toEqual(keys.filter(k => !['blend', 'solid', 'intopage'].includes(k)));
    // Blend and Solid keep the page one colour, as every page in these styles looks today.
    expect(finishDrawsOverPage('blend', typeset)).toBe(false);
    expect(finishDrawsOverPage('solid', typeset)).toBe(false);
  });

  it('leaves a page with a content area to the backdrop, which already shows it', () => {
    expect(keys.some(k => finishDrawsOverPage(k, getPageStyle('classic')))).toBe(false);
    expect(keys.every(k => finishShowsOnStyle(k, getPageStyle('classic')))).toBe(true);
  });

  it('greys out in Branding only what still cannot show', () => {
    const bare = PAGE_STYLES.filter(p => p.barePage && !p.hazePage && !p.satinPage);
    expect(bare.length).toBeGreaterThan(20);
    for (const style of bare) {
      expect(keys.filter(k => !finishShowsOnStyle(k, style))).toEqual(['intopage']);
    }
    // Spotlight's satin and Haze's blurred photo run all the way down: a finish would cover them at the top.
    for (const key of ['spotlight', 'haze'] as const) {
      expect(keys.filter(k => finishShowsOnStyle(k, getPageStyle(key)))).toEqual(['blend', 'solid']);
    }
  });
});
