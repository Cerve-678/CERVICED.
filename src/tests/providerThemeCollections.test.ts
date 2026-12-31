// Pins the colour collections and the hero finish added to Branding & Style
// on 2026-11-03: every set sits in a listed collection, the finish survives a
// save and reload inside profile_theme, and keys saved before it still read.
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import {
  DEFAULT_PROVIDER_THEME,
  HERO_FINISHES,
  LINK_ONLY_HERO_FINISHES,
  PROVIDER_THEMES,
  SHEET_BG,
  SHEET_OPTIONS,
  THEME_COLLECTIONS,
  accentOnSheet,
  blend,
  encodeCustomTheme,
  encodeThemeKey,
  heroFinishAfterBackgroundChange,
  isDarkColor,
  parseThemeKey,
  readableProfileAccent,
  accentOnLightSurfaces,
  accentOnHero,
  resolveProviderTheme,
} from '../constants/providerThemes';
import { HORIZON_AT, finishHeightShare, finishLight, finishSecondColour, horizonLine, intoPageColors, intoPageLocations, shadeSteps, sheenColors } from '../features/providers/ProfileHeroBackdrop';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('theme collections', () => {
  it('keeps Grey & Black in Atelier under its saved key, with its black accent', () => {
    const theme = PROVIDER_THEMES.find(t => t.key === 'greyblack');
    expect(theme?.collection).toBe('atelier');
    expect(resolveProviderTheme('greyblack').accent).toBe('#000000');
  });

  it('puts Marigold & Black and Forest & Pink in Statement, and Cream & Teal in Atelier', () => {
    const collectionOf = (key: string) => PROVIDER_THEMES.find(t => t.key === key)?.collection;
    expect(collectionOf('marigoldblack')).toBe('statement');
    expect(collectionOf('forestpink')).toBe('statement');
    expect(collectionOf('creamteal')).toBe('atelier');
  });

  it('adds Periwinkle & Wine, Olive & Pink and Chocolate & Sky to the Palette Board on the owner\'s base colours', () => {
    // Owner, 2026-12-20: the first colour of each pair is the base.
    const base = (key: string) => PROVIDER_THEMES.find(t => t.key === key);
    expect(base('periwinklewine')?.collection).toBe('board');
    expect(base('periwinklewine')?.tokens.gradient[0]).toBe('#9FB1F5');
    expect(resolveProviderTheme('periwinklewine').accent).toBe('#480B2D');
    expect(base('olivepink')?.collection).toBe('board');
    expect(base('olivepink')?.tokens.gradient[0]).toBe('#70794A');
    expect(base('chocolatesky')?.collection).toBe('board');
    expect(base('chocolatesky')?.tokens.gradient[0]).toBe('#48261D');
    // First on the board, so they show without swiping.
    expect(PROVIDER_THEMES.filter(t => t.collection === 'board').slice(0, 3).map(t => t.key)).toEqual(['periwinklewine', 'olivepink', 'chocolatesky']);
  });

  it('puts Black & Pink in After Dark, black as the base, just after Teahouse', () => {
    // Owner, 2026-12-23: a black and pink combination; 2026-12-24: "should be
    // in after dark", off the Palette Board.
    const theme = PROVIDER_THEMES.find(t => t.key === 'blackpink');
    expect(theme?.collection).toBe('afterdark');
    expect(theme?.tokens.gradient[0]).toBe('#0D0D0D');
    expect(resolveProviderTheme('blackpink').accent).toBe('#E0458F');
    // First in After Dark until Teahouse went in front of it (owner, 2026-12-30).
    expect(PROVIDER_THEMES.filter(t => t.collection === 'afterdark').slice(0, 2).map(t => t.key)).toEqual(['teahouse', 'blackpink']);
    expect(PROVIDER_THEMES.filter(t => t.collection === 'board').map(t => t.key)).not.toContain('blackpink');
  });

  it('has Cocoa & Lavender in Sorbet, off the Palette Board (owner, 2026-12-24)', () => {
    expect(PROVIDER_THEMES.find(t => t.key === 'cocoalavender')?.collection).toBe('sorbet');
    expect(PROVIDER_THEMES.filter(t => t.collection === 'sorbet').map(t => t.key)).toEqual(['blushcocoa', 'rosesage', 'powderapricot', 'cocoalavender']);
  });

  it('has Vanilla Dust in Atelier between Linen & Ink and Mushroom, cream as the base', () => {
    // Owner, 2026-12-20: #FFF1EB and #FFCADA, cream as the base; the pink
    // deepened so it reads as small text. Moved off the Palette Board to
    // Atelier on 2026-12-21.
    const theme = PROVIDER_THEMES.find(t => t.key === 'vanilladust');
    expect(theme?.name).toBe('Vanilla Dust');
    expect(theme?.collection).toBe('atelier');
    expect(theme?.tokens.gradient[0]).toBe('#FFF1EB');
    expect(resolveProviderTheme('vanilladust').accent).toBe('#CB4D73');
    const atelier = PROVIDER_THEMES.filter(t => t.collection === 'atelier').map(t => t.key);
    expect(atelier.slice(atelier.indexOf('linenink'), atelier.indexOf('linenink') + 3)).toEqual(['linenink', 'vanilladust', 'mushroom']);
  });

  it('no longer offers Lime & Plum, and draws a saved one as the default', () => {
    // Owner, 2026-12-20: added, then taken off before any build carried it.
    expect(PROVIDER_THEMES.map(t => t.key)).not.toContain('limeplum');
    expect(resolveProviderTheme('limeplum')).toEqual(resolveProviderTheme(DEFAULT_PROVIDER_THEME));
  });

  it('has Forest & Pink fourth in Statement and Matcha & Ink last', () => {
    // Owner, 2026-12-20: the two swapped places.
    expect(PROVIDER_THEMES.filter(t => t.collection === 'statement').map(t => t.key)).toEqual([
      'cobaltblush', 'cherrycocoa', 'cocoapink', 'forestpink', 'tangerinenavy', 'royalyellow', 'violetlime', 'marigoldblack', 'matchaink',
    ]);
  });

  it('puts every set in a collection the picker lists, with a content area that exists', () => {
    const collections = new Set(THEME_COLLECTIONS.map(c => c.key));
    const sheets = new Set(SHEET_OPTIONS.map(o => o.key));
    for (const theme of PROVIDER_THEMES) {
      expect(collections.has(theme.collection)).toBe(true);
      expect(sheets.has(theme.suggestedSheet)).toBe(true);
    }
  });

  it('gives every set its own key', () => {
    const keys = PROVIDER_THEMES.map(t => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('no longer offers Charcoal & Mauve or Black Cherry, and draws a saved one as the default', () => {
    const keys = PROVIDER_THEMES.map(t => t.key);
    expect(keys).not.toContain('charcoalmauve');
    expect(keys).not.toContain('blackcherry');
    expect(resolveProviderTheme('blackcherry')).toEqual(resolveProviderTheme(DEFAULT_PROVIDER_THEME));
  });

  it('carries the existing picks and the six new chic, clean and bold sets', () => {
    const picked = PROVIDER_THEMES.filter(t => t.collection !== 'classics').map(t => t.name);
    // Owner, 2026-12-02: Charcoal & Mauve and Black Cherry removed, and
    // Grey & Black moved in to Atelier. Six more Terra sets the same day, then Adobe removed.
    // Marigold & Black, Forest & Pink and Cream & Teal 2026-12-20, then
    // Periwinkle & Wine, Olive & Pink and Chocolate & Sky the same day, then
    // Vanilla Dust (Lime & Plum added and taken off), then Black & Pink 2026-12-23,
    // then Teahouse 2026-12-30.
    expect(picked).toHaveLength(63);
    expect(picked).toEqual(expect.arrayContaining([
      'Tangerine & Navy', 'Emerald & Gold', 'Oat Milk', 'Desert Rose',
      'Ivory & Oxblood', 'Cocoa & Cream', 'Sage & Milk', 'Blue & Linen',
      'Royal Blue & Yellow', 'Violet & Lime',
      'Marigold & Black', 'Forest & Pink', 'Cream & Teal',
    ]));
    const second = PROVIDER_THEMES.filter(t => t.collection === 'clean' || t.collection === 'gilded').map(t => t.name);
    expect(second).toEqual([
      'Milk Glaze', 'Glazed Rose', 'Coconut & Ink', 'Almond Silk', 'Cloud', 'Sage & Milk', 'Blue & Linen',
      'White & Gold', 'Black & Gold', 'Antique Bronze',
    ]);
  });

  // Clean Girl and Gilded only: several of their content areas are new.
  // (Deep Teal & Coral's coral sits under 3:1 on its Mist, from before.)
  it('keeps the Clean Girl and Gilded accents readable on their own content area', () => {
    for (const theme of PROVIDER_THEMES.filter(t => t.collection === 'clean' || t.collection === 'gilded')) {
      const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
      expect({ theme: theme.key, ok: contrast(theme.tokens.accent, sheet) >= 3 }).toEqual({ theme: theme.key, ok: true });
    }
  });

  it('keeps the six new combinations readable on their hero and content area', () => {
    const keys = ['ivoryoxblood', 'cocoacream', 'sagemilk', 'bluelinen', 'royalyellow', 'violetlime'];
    for (const key of keys) {
      const theme = PROVIDER_THEMES.find(t => t.key === key)!;
      const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
      const heroInk = isDarkColor(theme.tokens.gradient[0]) ? '#FFFFFF' : '#26201E';
      expect(contrast(theme.tokens.accent, sheet)).toBeGreaterThanOrEqual(3);
      expect(contrast(heroInk, theme.tokens.gradient[0])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(heroInk, theme.tokens.gradient[1])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the pink-board sets (2026-11-19) readable on their hero and their new pink content areas', () => {
    for (const key of ['blushcocoa', 'hibiscus', 'cocoapink']) {
      const theme = PROVIDER_THEMES.find(t => t.key === key)!;
      const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
      const heroInk = isDarkColor(theme.tokens.gradient[0]) ? '#FFFFFF' : '#26201E';
      expect({ key, accentOnSheet: contrast(theme.tokens.accent, sheet) >= 3 }).toEqual({ key, accentOnSheet: true });
      expect({ key, heroFrom: contrast(heroInk, theme.tokens.gradient[0]) >= 4.5 }).toEqual({ key, heroFrom: true });
      expect({ key, heroTo: contrast(heroInk, theme.tokens.gradient[1]) >= 4.5 }).toEqual({ key, heroTo: true });
    }
    // Dark text stays readable on both new pinks.
    for (const key of ['petal', 'candy']) {
      expect(contrast('#26201E', SHEET_OPTIONS.find(o => o.key === key)!.color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the palette-board and Quiet Luxury sets (2026-12-01) readable on their hero and content area', () => {
    // With the three pairs of 2026-12-20 and Vanilla Dust, which sit in Statement and Atelier,
    // and the three after them, which stay on the board.
    const added = ['marigoldblack', 'forestpink', 'creamteal', 'vanilladust'];
    const sets = PROVIDER_THEMES.filter(t => t.collection === 'board' || t.collection === 'luxe' || added.includes(t.key));
    expect(sets.filter(t => t.collection === 'board')).toHaveLength(11);
    expect(sets.filter(t => t.collection === 'luxe')).toHaveLength(7);
    for (const theme of sets) {
      const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
      const heroInk = isDarkColor(theme.tokens.gradient[0]) ? '#FFFFFF' : '#26201E';
      const key = theme.key;
      expect({ key, accentOnSheet: contrast(theme.tokens.accent, sheet) >= 3 }).toEqual({ key, accentOnSheet: true });
      expect({ key, heroFrom: contrast(heroInk, theme.tokens.gradient[0]) >= 4.5 }).toEqual({ key, heroFrom: true });
      expect({ key, heroTo: contrast(heroInk, theme.tokens.gradient[1]) >= 4.5 }).toEqual({ key, heroTo: true });
    }
  });

  it('fills Terra with Desert Rose and five more earth tones (Adobe removed 2026-12-02), each readable on its hero and content area', () => {
    const terra = PROVIDER_THEMES.filter(t => t.collection === 'terra');
    expect(terra.map(t => t.name)).toEqual([
      'Desert Rose', 'Terracotta', 'Saffron & Clay', 'Rust & Olive', 'Ochre & Umber', 'Cinnamon & Sage',
    ]);
    for (const theme of terra) {
      const sheet = SHEET_OPTIONS.find(o => o.key === theme.suggestedSheet)!.color;
      const heroInk = isDarkColor(theme.tokens.gradient[0]) ? '#FFFFFF' : '#26201E';
      const key = theme.key;
      expect({ key, accentOnSheet: contrast(theme.tokens.accent, sheet) >= 3 }).toEqual({ key, accentOnSheet: true });
      expect({ key, heroFrom: contrast(heroInk, theme.tokens.gradient[0]) >= 4.5 }).toEqual({ key, heroFrom: true });
      expect({ key, heroTo: contrast(heroInk, theme.tokens.gradient[1]) >= 4.5 }).toEqual({ key, heroTo: true });
    }
  });

  it('keeps every collection accent readable as small text on its cards: the pale ones, or Teahouse\'s own brown', () => {
    for (const theme of PROVIDER_THEMES.filter(t => t.collection !== 'classics')) {
      expect({ theme: theme.key, ok: contrast(theme.tokens.accent, theme.tokens.card) >= 3 }).toEqual({ theme: theme.key, ok: true });
    }
  });

  it('still falls back to the App set for an unknown key, though it is no longer listed first', () => {
    expect(resolveProviderTheme('no-such-theme')).toEqual(resolveProviderTheme(DEFAULT_PROVIDER_THEME));
    expect(PROVIDER_THEMES[0]!.key).not.toBe(DEFAULT_PROVIDER_THEME);
  });
});

describe('hero finish in profile_theme', () => {
  it('leaves the stored value as it was when the finish is the default blend', () => {
    expect(encodeThemeKey('clay', SHEET_BG)).toBe('clay');
    expect(encodeThemeKey('clay', '#F8ECF0')).toBe('clay|#F8ECF0');
    expect(encodeThemeKey('clay', '#F8ECF0', 'blend')).toBe('clay|#F8ECF0');
  });

  it('round-trips a finish, writing the sheet out so the parts never shift', () => {
    expect(encodeThemeKey('emeraldgold', SHEET_BG, 'glow')).toBe(`emeraldgold|${SHEET_BG}|glow`);
    expect(parseThemeKey(encodeThemeKey('emeraldgold', '#FBF6EC', 'split'))).toEqual({
      base: 'emeraldgold',
      sheet: '#FBF6EC',
      finish: 'split',
      shape: 'rounded',
      pageStyle: 'classic',
      policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false,
    });
  });

  it('reads keys saved before the finish existed as a blend', () => {
    expect(parseThemeKey('clay|#F8ECF0')).toEqual({ base: 'clay', sheet: '#F8ECF0', finish: 'blend', shape: 'rounded', pageStyle: 'classic', policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false });
    expect(parseThemeKey('app')).toEqual({ base: 'app', sheet: SHEET_BG, finish: 'blend', shape: 'rounded', pageStyle: 'classic', policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false });
    expect(parseThemeKey(null)).toEqual({ base: null, sheet: SHEET_BG, finish: 'blend', shape: 'rounded', pageStyle: 'classic', policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false });
  });

  it('round-trips Sheen, which builds before it read as a blend', () => {
    expect(parseThemeKey(encodeThemeKey('blackgold', '#EBEBEA', 'sheen'))).toEqual({
      base: 'blackgold',
      sheet: '#EBEBEA',
      finish: 'sheen',
      shape: 'rounded',
      pageStyle: 'classic',
      policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false,
    });
  });

  it('ignores a finish it does not know', () => {
    expect(parseThemeKey('clay|#F8ECF0|sparkle').finish).toBe('blend');
  });

  it('keeps a custom set readable with a finish on the end', () => {
    const base = encodeCustomTheme('#1D4A3C', '#FCFBFA', '#A98235');
    const key = encodeThemeKey(base, '#FBF6EC', 'solid');
    expect(parseThemeKey(key)).toEqual({ base, sheet: '#FBF6EC', finish: 'solid', shape: 'rounded', pageStyle: 'classic', policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false });
    expect(resolveProviderTheme(key).accent).toBe('#A98235');
  });

  it('resolves the same colours whatever the finish', () => {
    expect(resolveProviderTheme(encodeThemeKey('cobaltblush', '#F8ECF0', 'glow'))).toEqual(
      resolveProviderTheme(encodeThemeKey('cobaltblush', '#F8ECF0')),
    );
  });
});

describe('Sheen', () => {
  it('runs first colour, second, a lighter band, second, first', () => {
    const [a, b, light, c, d] = sheenColors('#FFFFFF', '#F2E7D2');
    expect([a, b, c, d]).toEqual(['#FFFFFF', '#F2E7D2', '#F2E7D2', '#FFFFFF']);
    expect(lum(light)).toBeGreaterThan(lum('#F2E7D2'));
  });

  it('runs a soft band across a custom colour instead of a stripe of the pale content area', () => {
    // A custom set is saved as backdrop → content area (Branding's save).
    const custom = sheenColors('#7A2E4D', SHEET_BG);
    expect(custom[0]).toBe('#7A2E4D');
    expect(custom[4]).toBe('#7A2E4D');
    expect(custom).not.toContain(SHEET_BG);
    // The band stays close to their colour, nowhere near the near-white sheet.
    expect(contrast(custom[2], '#7A2E4D')).toBeLessThan(2);
    expect(contrast(custom[2], SHEET_BG)).toBeGreaterThan(2.5);
  });

  it('leaves real two-colour sets as they were', () => {
    expect(sheenColors('#1A1A1A', '#C9A227').slice(0, 2)).toEqual(['#1A1A1A', '#C9A227']);
  });

  it('keeps the band softer on a dark hero', () => {
    const pale = sheenColors('#F2E6CC', '#2A2418')[2];
    const dark = sheenColors('#0D0C0A', '#2A2418')[2];
    expect(lum(dark)).toBeLessThan(lum(pale));
  });
});

describe('the finishes added on 2026-12-05 and 2026-12-06', () => {
  const added = ['bloom', 'wave', 'horizon', 'pebble', 'satin', 'pearl', 'grain', 'pinstripe', 'gingham', 'dots', 'shaderange', 'swatches', 'duo', 'intopage'] as const;

  it('are all offered, after the first five', () => {
    expect(HERO_FINISHES.map(f => f.key)).toEqual(['blend', 'solid', 'glow', 'split', 'sheen', ...added]);
  });

  it('each survive a save and a reload', () => {
    for (const finish of added) {
      expect(parseThemeKey(encodeThemeKey('garnet', '#F7E1E6', finish)).finish).toBe(finish);
    }
  });

  it('stay locked for a link-only page, which keeps Blend only', () => {
    for (const finish of added) expect(LINK_ONLY_HERO_FINISHES).not.toContain(finish);
  });

  it("puts Horizon's line just over halfway down the top that shows, lighter on dark and deeper on pale", () => {
    expect(HORIZON_AT).toBeGreaterThan(0.5);
    expect(HORIZON_AT).toBeLessThan(0.62);
    const darkFrom = '#4A2C22';
    const darkSecond = finishSecondColour(darkFrom, SHEET_BG);
    expect(lum(horizonLine(darkFrom, darkSecond))).toBeGreaterThan(lum(darkSecond));
    const paleFrom = '#F3D9DF';
    const paleSecond = finishSecondColour(paleFrom, SHEET_BG);
    expect(lum(horizonLine(paleFrom, paleSecond))).toBeLessThan(lum(paleFrom));
  });

  it('step Shade Range and Swatches evenly from the first colour to the second', () => {
    const steps = shadeSteps('#000000', '#FFFFFF');
    expect(steps).toHaveLength(5);
    expect(steps[0]).toBe('#000000');
    expect(steps[4]!.toUpperCase()).toBe('#FFFFFF');
    for (let i = 1; i < 5; i++) expect(lum(steps[i]!)).toBeGreaterThan(lum(steps[i - 1]!));
  });

  it("never put the pale page colour under the name when it's the hero's second colour", () => {
    expect(finishSecondColour('#8E3A34', '#C07E6E')).toBe('#C07E6E');
    const lifted = finishSecondColour('#8E3A34', SHEET_BG);
    expect(lifted).not.toBe(SHEET_BG);
    expect(lum(lifted)).toBeGreaterThan(lum('#8E3A34'));
    // White name text still reads as large text on it.
    expect(contrast(lifted, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    // One colour used twice still gets a second tone.
    expect(finishSecondColour('#1D4A3C', '#1D4A3C')).not.toBe('#1D4A3C');
  });

  it('no longer offer Mirror, so a page saved with it reads as a blend', () => {
    expect(HERO_FINISHES.map(f => f.key)).not.toContain('mirror');
    expect(parseThemeKey('garnet|#F7E1E6|mirror').finish).toBe('blend');
  });

  it('fade Into the Page from the first colour into the content area, over the hero', () => {
    expect(intoPageColors('#8E3A34', '#F7E1E6')).toEqual(['#8E3A34', '#8E3A34', '#F7E1E6', '#F7E1E6']);
    const [start, holdUntil, pageBy, end] = intoPageLocations(0.5);
    expect(start).toBe(0);
    expect(end).toBe(1);
    // On a full-screen backdrop the fade is over by the bottom of the hero.
    expect(holdUntil).toBeGreaterThan(0);
    expect(pageBy).toBeLessThanOrEqual(0.5);
    expect(pageBy).toBeGreaterThan(holdUntil);
  });

  it('keep their light softer on a dark hero, like Sheen', () => {
    expect(lum(finishLight('#0D0C0A', '#2A2418'))).toBeLessThan(lum(finishLight('#F2E6CC', '#2A2418')));
    expect(lum(finishLight('#8E3A34', '#C07E6E'))).toBeGreaterThan(lum('#C07E6E'));
  });
});

describe('Split and Sheen placement', () => {
  it('lays them over the top of a full-screen backdrop, where the hero shows', () => {
    // iPhone 15: 393 x 852. The hero is the top ~490pt, not the whole screen.
    expect(finishHeightShare(393, 852)).toBeCloseTo((393 * 1.25) / 852);
    expect(finishHeightShare(393, 852)).toBeLessThan(0.6);
  });

  it('leaves the Branding swatches and preview drawn over their whole height', () => {
    expect(finishHeightShare(64, 80)).toBe(1); // swatch, aspect 0.8
    expect(finishHeightShare(350, 180)).toBe(1); // live preview
    expect(finishHeightShare(0, 0)).toBe(1);
  });
});

describe('content areas', () => {
  it('offers black and preserves it in the saved theme', () => {
    const black = SHEET_OPTIONS.find(o => o.key === 'black')!.color;
    expect(black).toBe('#000000');
    const saved = encodeThemeKey('app', black);
    expect(parseThemeKey(saved).sheet).toBe(black);
    expect(resolveProviderTheme(saved).bg).toBe(black);
  });

  it('lifts dark accents enough to remain readable on black', () => {
    const accent = accentOnSheet('#4A2C1E', '#000000');
    expect(contrast(accent, '#000000')).toBeGreaterThanOrEqual(4.5);
    expect(accentOnSheet('#F2EDEA', '#000000')).toBe('#F2EDEA');
    expect(contrast(readableProfileAccent('#000000', '#000000', '#000000'), '#000000')).toBeGreaterThanOrEqual(7);
    expect(readableProfileAccent('#000000', '#000000', '#FFFFFF')).toBe('#000000');
  });

  it('deepens a white or pale accent on light cards and pages, and leaves a visible one alone', () => {
    for (const pale of ['#FFFFFF', '#F8E8EA', '#FFF6D6']) {
      const a = accentOnLightSurfaces(pale, '#F7F3EF', '#FFFFFF');
      expect(contrast(a, '#FFFFFF')).toBeGreaterThanOrEqual(3);
      expect(contrast(a, '#F7F3EF')).toBeGreaterThanOrEqual(3);
    }
    expect(accentOnLightSurfaces('#7A2E3B', '#F7F3EF', '#FFFFFF')).toBe('#7A2E3B');
    // A white accent on a dark theme already shows.
    expect(accentOnLightSurfaces('#FFFFFF', '#141212', '#201C1B')).toBe('#FFFFFF');
  });

  it('moves a brown accent until it reads on a red top and its fade, and leaves one that reads alone', () => {
    const page = '#F7F3EF';
    // Terracotta, Burgundy & Blush and Rust & Olive: brown or olive accents on red tops.
    for (const [accent, top] of [['#5C2E1E', '#A04A2E'], ['#4A3028', '#5C1A25'], ['#5E6B34', '#7E3420']] as const) {
      const shown = accentOnHero(accent, top, page, isDarkColor(top));
      expect(contrast(shown, top)).toBeGreaterThanOrEqual(3);
      expect(contrast(shown, blend(top, page, 0.35))).toBeGreaterThanOrEqual(3);
    }
    // Already readable: the old lift on a near-black top, the accent as picked on a pale one.
    expect(accentOnHero('#7D6155', '#220D0C', page, true)).toBe(blend('#7D6155', '#FFFFFF', 0.55));
    expect(accentOnHero('#5C2E1E', '#F2D4DE', page, false)).toBe('#5C2E1E');
    // A photo makes the top dark over a pale colour: nothing solid to measure.
    expect(accentOnHero('#5C2E1E', '#F2D4DE', page, true)).toBe(blend('#5C2E1E', '#FFFFFF', 0.55));
  });

  it('can blend a translucent card colour for Soft Focus policy tiles', () => {
    expect(blend('#999999', 'rgba(0,0,0,0.5)', 0.72)).toBe('#2b2b2b');
    expect(isDarkColor('rgba(0,0,0,0.5)')).toBe(true);
  });

  it('keeps even the darkest grey readable for the grey text on it', () => {
    const smoke = SHEET_OPTIONS.find(o => o.key === 'smoke')!.color;
    expect(contrast('#655A57', smoke)).toBeGreaterThanOrEqual(4);
    expect(lum(smoke)).toBeLessThan(lum(SHEET_OPTIONS.find(o => o.key === 'dove')!.color));
  });
});

describe('card shape in profile_theme', () => {
  it('leaves the stored value as it was when the shape is the default rounded', () => {
    expect(encodeThemeKey('clay', '#F8ECF0', 'glow', 'rounded')).toBe('clay|#F8ECF0|glow');
    expect(encodeThemeKey('clay', SHEET_BG, 'blend', 'rounded')).toBe('clay');
  });

  it('round-trips square, writing the sheet and finish out so the parts never shift', () => {
    expect(encodeThemeKey('clay', SHEET_BG, 'blend', 'square')).toBe(`clay|${SHEET_BG}|blend|square`);
    expect(parseThemeKey(encodeThemeKey('custom:#D8C6AF:#FFFFFF:#7A5A43', '#F8ECF0', 'glow', 'square'))).toEqual({
      base: 'custom:#D8C6AF:#FFFFFF:#7A5A43',
      sheet: '#F8ECF0',
      finish: 'glow',
      shape: 'square',
      pageStyle: 'classic',
      policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still', topPhotos: true, blurBackground: false,
    });
  });

  it('reads keys saved before the shape existed, or an unknown shape, as rounded', () => {
    expect(parseThemeKey('clay|#F8ECF0|glow').shape).toBe('rounded');
    expect(parseThemeKey('clay|#F8ECF0|glow|wobbly').shape).toBe('rounded');
  });
});

describe('finish after picking a background', () => {
  it('switches to Sheen from any finish', () => {
    for (const finish of ['blend', 'solid', 'glow', 'split', 'sheen'] as const) {
      expect(heroFinishAfterBackgroundChange(finish, false)).toBe('sheen');
    }
  });

  it("leaves a link-only pro's finish alone, since Sheen is locked for them", () => {
    expect(heroFinishAfterBackgroundChange('blend', true)).toBe('blend');
  });

  it('keeps a finish the provider picked themselves instead of going back to Sheen', () => {
    for (const finish of ['blend', 'solid', 'glow', 'split'] as const) {
      expect(heroFinishAfterBackgroundChange(finish, false, true)).toBe(finish);
    }
  });
});

describe('the Brown content area (owner, 2026-12-01)', () => {
  it('is a deep espresso offered beside Black, dark enough that the page inks itself light', () => {
    const keys = SHEET_OPTIONS.map(o => o.key);
    const brown = SHEET_OPTIONS.find(o => o.key === 'brown');
    expect(brown?.name).toBe('Brown');
    expect(keys.indexOf('brown')).toBe(keys.indexOf('black') + 1);
    expect(isDarkColor(brown!.color)).toBe(true);
    expect(contrast('#FFFFFF', brown!.color)).toBeGreaterThanOrEqual(4.5);
  });
});
