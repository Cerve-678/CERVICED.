import { APP_FONTS } from '../constants/appFonts';

import {
  CUSTOM_HEADING_FONTS,
  CUSTOM_LAYOUTS,
  CUSTOM_PARTS,
  CUSTOM_PHOTO_LAYOUTS,
  CUSTOM_SERVICE_LAYOUTS,
  CUSTOM_TEXT_FONTS,
  DEFAULT_CUSTOM_CHOICES,
  LAYOUT_PARTS,
  matchingLook,
  partsOf,
  withPart,
  FONT_SETS,
  customPageStyle,
  encodeCustomChoices,
  matchingFontSet,
  parseCustomChoices,
  type CustomChoices,
} from '../constants/customPageStyle';
import { getPageStyle, heroPhotoPickLimit, isPageStyleKey, PAGE_STYLES } from '../constants/pageStyles';
import { PROVIDER_FONTS } from '../constants/providerFonts';
import { encodeThemeKey, parseThemeKey, SHEET_BG } from '../constants/providerThemes';
import { heroUsesBrandFont } from '../features/providers/ProfileHero';

const picks: CustomChoices = { ...LAYOUT_PARTS.banner, layout: 'banner', heading: 'gilda', text: 'castoro', headingStyle: 'caps' };

describe('Custom page style', () => {
  it('saves its picks as the seventh part of profile_theme and reads them back', () => {
    const key = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'custom', 'melt', picks);
    expect(key).toBe('blush|#F8ECF0|glow|square|custom|melt|banner~gilda~castoro~1');
    const parsed = parseThemeKey(key);
    expect(parsed.pageStyle).toBe('custom');
    expect(parsed.custom).toEqual(picks);
    expect(parsed.shape).toBe('square');
  });

  it('writes nothing extra for any other page style', () => {
    expect(encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'spa', 'melt', picks)).toBe(`app|${SHEET_BG}|blend|rounded|spa`);
    expect(encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'classic', 'melt', picks)).toBe('app');
  });

  it('falls back part by part on anything it cannot read', () => {
    expect(parseCustomChoices('nope~zzz~jost~1')).toEqual({ ...DEFAULT_CUSTOM_CHOICES, text: 'jost', headingStyle: 'caps' });
    expect(parseCustomChoices(undefined)).toEqual(DEFAULT_CUSTOM_CHOICES);
    expect(parseThemeKey('app|#F5F1EC|blend|rounded|custom').custom).toEqual(DEFAULT_CUSTOM_CHOICES);
    expect(parseCustomChoices(encodeCustomChoices(picks))).toEqual(picks);
  });

  it('is a page style key without being in the fixed list the pickers show', () => {
    expect(isPageStyleKey('custom')).toBe(true);
    expect(PAGE_STYLES.some(style => style.key === 'custom')).toBe(false);
    expect(getPageStyle('custom', picks).custom).toMatchObject({ layout: 'banner', headingStyle: 'caps', headingFont: 'GildaDisplay-Regular', textFont: 'Castoro-Regular' });
    expect(getPageStyle('custom').custom?.layout).toBe(DEFAULT_CUSTOM_CHOICES.layout);
  });

  it('draws the name in the Business Name Font on every layout, with no hero photos to pick', () => {
    for (const layout of CUSTOM_LAYOUTS) {
      const style = customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, ...LAYOUT_PARTS[layout.key], layout: layout.key });
      expect(style.heading).toBe('custom');
      expect(heroUsesBrandFont(style)).toBe(true);
      expect(heroPhotoPickLimit(style)).toBe(0);
    }
  });

  it('only offers font sets made of fonts that exist', () => {
    const nameKeys = PROVIDER_FONTS.map(font => font.key);
    for (const fontSet of FONT_SETS) {
      expect(nameKeys).toContain(fontSet.nameFont);
      expect(CUSTOM_HEADING_FONTS.map(font => font.key)).toContain(fontSet.heading);
      expect(CUSTOM_TEXT_FONTS.map(font => font.key)).toContain(fontSet.text);
    }
    expect(new Set(FONT_SETS.map(fontSet => fontSet.key)).size).toBe(FONT_SETS.length);
  });

  it('only offers fonts the app actually loads', () => {
    const loaded = Object.keys(APP_FONTS);
    for (const font of [...CUSTOM_HEADING_FONTS, ...CUSTOM_TEXT_FONTS]) {
      expect(loaded).toContain(font.fontFamily);
    }
    expect(new Set(CUSTOM_HEADING_FONTS.map(font => font.key)).size).toBe(CUSTOM_HEADING_FONTS.length);
    expect(new Set(CUSTOM_TEXT_FONTS.map(font => font.key)).size).toBe(CUSTOM_TEXT_FONTS.length);
  });

  it('gives every font set its own three fonts', () => {
    const triples = FONT_SETS.map(fontSet => `${fontSet.nameFont}/${fontSet.heading}/${fontSet.text}`);
    expect(new Set(triples).size).toBe(FONT_SETS.length);
  });

  it('lays Soft out on round cards and Bold Boxes on round outlined boxes, both reading back', () => {
    expect(customPageStyle(parseCustomChoices('soft~prata~jura~0'))).toMatchObject({ cards: 'soft', policies: 'softTiles', hero: 'stacked', roundedPhotos: true });
    expect(customPageStyle(parseCustomChoices('bigBoxes~prata~jura~0'))).toMatchObject({ cards: 'outlineRound', policies: 'boxes', hero: 'customBig' });
    expect(parseCustomChoices('bigBoxes~cinzel~oldStandard~0')).toEqual({ ...LAYOUT_PARTS.bigBoxes, layout: 'bigBoxes', heading: 'cinzel', text: 'oldStandard', headingStyle: 'typed' });
  });

  it('knows which set three fonts make, and when they make none', () => {
    expect(matchingFontSet('italiana', 'prata', 'castoro')?.name).toBe('Old Money');
    expect(matchingFontSet('italiana', 'prata', 'jura')).toBeNull();
  });

  it('reads a page saved before parts existed exactly as it looked', () => {
    // The six old layouts, each with what they set back then.
    expect(customPageStyle(parseCustomChoices('plain~prata~jura~0'))).toMatchObject({ hero: 'stacked', cards: 'none', policies: 'hairline', logo: 'circle' });
    expect(customPageStyle(parseCustomChoices('cards~prata~jura~0'))).toMatchObject({ hero: 'customLeft', cards: 'flat', policies: 'rows', logo: 'circle' });
    expect(customPageStyle(parseCustomChoices('bigName~prata~jura~0'))).toMatchObject({ hero: 'customBig', cards: 'none', policies: 'loungeGrid' }); // Side by Side, two across since 2026-12-01
    expect(customPageStyle(parseCustomChoices('banner~prata~jura~1'))).toMatchObject({ hero: 'stacked', cards: 'outline', policies: 'boxes', logo: 'doubleRing' });
    expect(customPageStyle(parseCustomChoices('banner~prata~jura~1')).custom?.headingStyle).toBe('caps');
  });

  it('only writes the parts once they differ from the look, and reads every part back', () => {
    expect(encodeCustomChoices({ ...DEFAULT_CUSTOM_CHOICES, headingStyle: 'numbered' })).toBe('plain~prata~jura~n');
    for (const part of CUSTOM_PARTS) {
      for (const option of part.options) {
        const changed = withPart(DEFAULT_CUSTOM_CHOICES, part.key, option.key);
        expect(changed[part.key]).toBe(option.key);
        expect(parseCustomChoices(encodeCustomChoices(changed))).toEqual(changed);
      }
    }
    expect(encodeCustomChoices(withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'arch'))).toBe('plain~prata~jura~0~arch~open~lines~list~plain');
  });

  it('ignores a part value that is not one of its choices', () => {
    expect(withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'nope')).toBe(DEFAULT_CUSTOM_CHOICES);
    expect(parseCustomChoices('plain~prata~jura~0~nope~cards').surface).toBe('cards');
    expect(parseCustomChoices('plain~prata~jura~0~nope~cards').top).toBe('centred');
  });

  it('knows which look the parts make, whatever the headings', () => {
    for (const look of CUSTOM_LAYOUTS) {
      expect(matchingLook({ ...LAYOUT_PARTS[look.key], headingStyle: 'script' })).toBe(look.key);
    }
    expect(matchingLook(partsOf(withPart(DEFAULT_CUSTOM_CHOICES, 'photos', 'stamps')))).toBeNull();
  });

  it('keeps the name in the Business Name Font on every top but Glaze\'s', () => {
    for (const option of CUSTOM_PARTS.find(p => p.key === 'top')!.options) {
      // Glaze's top is its glossy wordmark, drawn in its own type (heroes/GlazeHero).
      const expected = option.key !== 'glaze';
      expect(heroUsesBrandFont(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'top', option.key)))).toBe(expected);
    }
  });
});

describe('Prism\'s top, kept in Custom (owner, 2026-11-19: "just the hero from prism")', () => {
  const withPrismTop = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'prism');

  it('offers the Prism top and nothing else of Prism', () => {
    expect(customPageStyle(withPrismTop)).toMatchObject({ hero: 'prismHeader', logo: 'sharp' });
    expect(CUSTOM_LAYOUTS.map(look => look.key)).not.toContain('prism');
    for (const part of CUSTOM_PARTS.filter(p => p.key !== 'top')) {
      expect(part.options.map(o => o.name)).not.toEqual(expect.arrayContaining(['Colour Planes', 'Facet', 'Facets', 'Mosaic']));
    }
  });

  it('saves and reads back the Prism top', () => {
    expect(parseCustomChoices(encodeCustomChoices(withPrismTop))).toEqual(withPrismTop);
  });

  it('is no longer a fixed page style', () => {
    expect(PAGE_STYLES.some(style => (style.key as string) === 'prism')).toBe(false);
  });
});

describe('the Rose top, Custom only (owner, 2026-11-19: "keep rose hero add to custom hero only")', () => {
  const withRoseTop = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'rose');

  it('draws the rose campaign block in the Business Name Font with one photo to pick', () => {
    const style = customPageStyle(withRoseTop);
    expect(style).toMatchObject({ hero: 'roseCampaign', logo: 'rounded' });
    expect(heroUsesBrandFont(style)).toBe(true);
    expect(heroPhotoPickLimit(style)).toBe(1);
  });

  it('saves and reads back the Rose top', () => {
    expect(parseCustomChoices(encodeCustomChoices(withRoseTop))).toEqual(withRoseTop);
  });

  it('is not a fixed page style', () => {
    expect(PAGE_STYLES.some(style => style.hero === 'roseCampaign')).toBe(false);
  });
});

describe('the Hibiscus and Filmstrip tops in Custom (owner, 2026-11-20: "add hibiscus and film strip heros to custom")', () => {
  it.each([
    ['hibiscus', 'echoName', 'rounded', 'hibiscus'],
    ['filmstrip', 'filmstripMark', 'sharp', 'filmstrip'],
  ] as const)('the %s top draws that page style\'s top, in the picked name font, with the same photos to pick', (top, hero, logo, from) => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', top);
    const style = customPageStyle(choices);
    expect(style).toMatchObject({ hero, logo, nameFontPickable: true });
    expect(heroUsesBrandFont(style)).toBe(true);
    expect(heroPhotoPickLimit(style)).toBe(heroPhotoPickLimit(getPageStyle(from)));
    expect(heroPhotoPickLimit(style)).toBeGreaterThan(0);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('leaves the other tops without a pickable name font', () => {
    expect(customPageStyle(DEFAULT_CUSTOM_CHOICES).nameFontPickable).toBeFalsy();
  });
});

describe('the Cover Story top in Custom (owner, 2026-11-29, from the hero ideas board)', () => {
  it('Cover Story draws the Cover Story page style\'s own magazine cover, with its one photo to pick', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'coverStory');
    const style = customPageStyle(choices);
    expect(style).toMatchObject({ hero: getPageStyle('coverStory').hero, logo: 'circle', nameFontPickable: true });
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('reads a saved Aura top, since removed, back as the look\'s own top', () => {
    expect(parseCustomChoices('plain~prata~jura~0~aura~open~rows~list~plain').top).toBe(DEFAULT_CUSTOM_CHOICES.top);
  });
});

describe('the service layouts in Custom (owner, 2026-11-20: the page styles\' ways of laying services out)', () => {
  it('keeps Pills as names in pills of the accent, now that Poster has dropped them (owner, 2026-11-29)', () => {
    const style = customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'pills'));
    expect(style.serviceLayout).toBe('pillMenu');
    expect(getPageStyle('poster').serviceLayout).toBe('capsMenu');
  });

  it.each([
    ['twoAcross', 'tiles', 'pinboard'],
    ['wide', 'photoCards', 'riviera'],
    ['spotlight', 'spotlight', 'hibiscus'],
    ['arches', 'archTiles', 'storefront'],
    ['menu', 'menu', 'typeblock'],
  ] as const)('%s lays services out as %s, like %s', (services, layout, from) => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', services);
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe(layout);
    expect(getPageStyle(from).serviceLayout).toBe(layout);
    expect(style.numberedServices).toBe(false);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('keeps the Book button each layout comes with', () => {
    expect(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'spotlight')).buttonShape).toBe('arrowPill');
    expect(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'arches')).buttonShape).toBe('shopBox');
    expect(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'twoAcross')).buttonShape).toBeUndefined();
  });

  it('keeps With Photos and Numbered as they were', () => {
    expect(customPageStyle(DEFAULT_CUSTOM_CHOICES)).toMatchObject({ numberedServices: false });
    expect(customPageStyle(DEFAULT_CUSTOM_CHOICES).serviceLayout).toBeUndefined();
    expect(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'numbered'))).toMatchObject({ numberedServices: true });
  });
});

describe('Insert Cards parts in Custom only (owner, 2026-12-01)', () => {
  it('offers Cards for services and Prints for the portfolio', () => {
    expect(CUSTOM_SERVICE_LAYOUTS.map(o => o.key)).toContain('cards');
    expect(CUSTOM_PHOTO_LAYOUTS.map(o => o.key)).toContain('prints');
    const style = customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, services: 'cards', photos: 'prints' });
    expect(style.serviceLayout).toBe('insertCards');
    expect(style.photoLayout).toBe('cardPrints');
  });

  it('keeps them on Custom: no fixed style uses either', () => {
    for (const fixed of PAGE_STYLES) {
      expect(fixed.serviceLayout).not.toBe('insertCards');
      expect(fixed.photoLayout).not.toBe('cardPrints');
    }
  });

  it('saves and reads them back', () => {
    const choices = { ...DEFAULT_CUSTOM_CHOICES, services: 'cards' as const, photos: 'prints' as const };
    expect(parseCustomChoices(encodeCustomChoices(choices))).toMatchObject({ services: 'cards', photos: 'prints' });
  });
});

describe('Paper Clips photos in Custom only (owner, 2026-12-19)', () => {
  it('holds the photos with paperclips, as Planner does, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'photos', 'paperClips');
    expect(customPageStyle(choices).photoLayout).toBe('paperClips');
    expect(PAGE_STYLES.filter(s => s.photoLayout === 'paperClips').map(s => s.key)).toEqual(['planner']);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('Sky Badge titles and Exhibition services in Custom (owner, 2026-12-01, when both styles were removed)', () => {
  it('offers Silver Caps for headings, centred, and saves it', () => {
    expect(CUSTOM_PARTS.find(p => p.key === 'headingStyle')?.options.map(o => o.key)).toContain('silver');
    const choices = { ...DEFAULT_CUSTOM_CHOICES, headingStyle: 'silver' as const };
    expect(customPageStyle(choices).custom).toMatchObject({ headingStyle: 'silver', centred: true });
    expect(encodeCustomChoices(choices)).toBe('plain~prata~jura~m');
    expect(parseCustomChoices('plain~prata~jura~m').headingStyle).toBe('silver');
  });

  it('offers The Works for services, with its Book a visit button, and saves it', () => {
    expect(CUSTOM_SERVICE_LAYOUTS.map(o => o.key)).toContain('works');
    const choices = { ...DEFAULT_CUSTOM_CHOICES, services: 'works' as const };
    expect(customPageStyle(choices)).toMatchObject({ serviceLayout: 'works', buttonShape: 'visit' });
    expect(parseCustomChoices(encodeCustomChoices(choices)).services).toBe('works');
  });

  it('keeps The Works on Custom: no fixed style uses it', () => {
    for (const fixed of PAGE_STYLES) {
      expect(fixed.serviceLayout).not.toBe('works');
      expect(fixed.buttonShape).not.toBe('visit');
    }
  });
});

describe('the page styles\' own tops in Custom (owner, 2026-12-01: "add object, chrome, flourish, monogram, lookbook, poster, posy, pure, slate heros to custom")', () => {
  it.each(['object', 'chrome', 'flourish', 'monogram', 'lookbook', 'poster', 'posy', 'pure', 'slate'] as const)(
    '%s draws that page style\'s own top and logo frame, and saves',
    (key) => {
      const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', key);
      const style = customPageStyle(choices);
      const own = getPageStyle(key);
      expect(style.hero).toBe(own.hero);
      expect(style.logo).toBe(own.logo);
      expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
    },
  );
});

describe("Velvet's sections in Custom (owner, 2026-12-01)", () => {
  it('offers Tabbed boxes, Pill Titles and Metal Buttons, and reads each back', () => {
    const choices: CustomChoices = { ...DEFAULT_CUSTOM_CHOICES, surface: 'tabbed', headingStyle: 'pill', services: 'metal' };
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
    const style = customPageStyle(choices);
    expect(style.cards).toBe('velvetTab');
    expect(style.heading).toBe('velvetTab');
    expect(style.buttonShape).toBe('metalPill');
  });

  it('keeps the picked heading font on Tabbed boxes unless Pill Titles is chosen', () => {
    expect(customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, surface: 'tabbed' }).heading).toBe('custom');
  });
});

describe('Side by Side policies in Custom (owner, 2026-12-01)', () => {
  it('lays the policies two across, not as rows', () => {
    expect(customPageStyle({ ...DEFAULT_CUSTOM_CHOICES, policies: 'side' }).policies).toBe('loungeGrid');
  });
});


describe('Collage\'s headings and services in Custom (owner, 2026-12-02: "add collage heading to custom and service area")', () => {
  it('Heavy Caps draws Collage\'s own titles, and saves', () => {
    const choices = { ...DEFAULT_CUSTOM_CHOICES, headingStyle: 'heavyCaps' as const };
    expect(customPageStyle(choices).heading).toBe(getPageStyle('collage').heading);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Colour Boxes lays services out as Collage does, with its square Book, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'inkBoxes');
    const style = customPageStyle(choices);
    const collage = getPageStyle('collage');
    expect(style.serviceLayout).toBe(collage.serviceLayout);
    expect(style.buttonShape).toBe(collage.buttonShape);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('Backdrop\'s services in Custom (owner, 2026-12-04: "add backdrop service area to custom")', () => {
  it('Rows lays services out as Backdrop does, with its outline Book, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'rows');
    const style = customPageStyle(choices);
    const backdrop = getPageStyle('backdrop');
    expect(style.serviceLayout).toBe(backdrop.serviceLayout);
    expect(style.buttonShape).toBe(backdrop.buttonShape);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('more of the page styles\' parts in Custom (owner, 2026-12-10)', () => {
  it.each([
    ['statement', 'statement'], ['letterhead', 'letterhead'], ['signpost', 'signpost'], ['crossover', 'crossover'],
    ['flourish', 'flourish'], ['monogram', 'monogram'], ['coverStory', 'coverStory'],
  ] as const)('the %s titles are drawn as that style draws them, and save', (headingStyle, styleKey) => {
    const choices: CustomChoices = { ...DEFAULT_CUSTOM_CHOICES, headingStyle };
    expect(customPageStyle(choices).heading).toBe(getPageStyle(styleKey).heading);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('gives every heading style its own saved letter', () => {
    const headings = CUSTOM_PARTS.find(part => part.key === 'headingStyle')!.options;
    const saved = headings.map(option => encodeCustomChoices({ ...DEFAULT_CUSTOM_CHOICES, headingStyle: option.key as CustomChoices['headingStyle'] }));
    expect(new Set(saved).size).toBe(headings.length);
  });

  it("keeps Headline's top after the Headline style was removed (owner, 2026-12-18), and saves it", () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'headline');
    expect(customPageStyle(choices).hero).toBe('headlineTop');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it.each([['blur', 'blur'], ['arc', 'arc'], ['letterhead', 'letterhead']] as const)(
    'the %s top is that style\'s own top, with the page it sits on, and saves',
    (top, styleKey) => {
      const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', top);
      const style = customPageStyle(choices);
      const own = getPageStyle(styleKey);
      expect(style.hero).toBe(own.hero);
      expect(!!style.barePage).toBe(!!own.barePage);
      expect(style.pagePattern).toBe(own.pagePattern);
      expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
    },
  );

  it('Questions and Price Plans are Arc\'s policies and services, with its Book, and save', () => {
    const arc = getPageStyle('arc');
    const choices = withPart(withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'questions'), 'services', 'plans');
    const style = customPageStyle(choices);
    expect(style.policies).toBe(arc.policies);
    expect(style.serviceLayout).toBe(arc.serviceLayout);
    expect(style.buttonShape).toBe(arc.buttonShape);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Square Boxes are Glam\'s services with its Book, and its service box for the policies, and save', () => {
    const glam = getPageStyle('glam');
    const choices = withPart(withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'squareBoxes'), 'services', 'glam');
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe(glam.serviceLayout);
    expect(style.buttonShape).toBe(glam.buttonShape);
    // Glam itself keeps its glowing capsules; the square boxes are Custom's.
    expect(glam.policies).toBe('glamCapsules');
    expect(style.policies).toBe('glamBoxes');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Shop Menu is Maison\'s services with its square Book, and saves', () => {
    const maison = getPageStyle('maison');
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'maison');
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe(maison.serviceLayout);
    expect(style.buttonShape).toBe(maison.buttonShape);
    // Only the menu: the rest of Maison's page (its foot, facts, Book this look) stays on Maison.
    expect(style.maisonPage).toBeFalsy();
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('Portfolios of Glaze, Maison, Zebra and After Dark, and Plush\'s policies, in Custom (owner, 2026-12-19)', () => {
  it.each([
    ['moodboard', 'glaze'],
    ['looks', 'maison'],
    ['swipe', 'zebra'],
    ['taped', 'afterDark'],
  ] as const)('the %s photos are %s\'s portfolio, and save', (photos, from) => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'photos', photos);
    expect(choices.photos).toBe(photos);
    expect(customPageStyle(choices).photoLayout).toBe(getPageStyle(from).photoLayout);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Boxed Cells are Plush\'s policies, its deposit among them, and save', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'plush');
    const style = customPageStyle(choices);
    expect(style.policies).toBe(getPageStyle('plush').policies);
    // Only the policies: the rest of Plush's page stays on Plush.
    expect(style.plushPage).toBeFalsy();
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('Glaze\'s top and services, Mosaic\'s table and services, and After Dark\'s services in Custom (owner, 2026-12-19)', () => {
  it('the Glaze top is Glaze\'s own, on a bare page, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'glaze');
    const style = customPageStyle(choices);
    expect(style).toMatchObject({ hero: getPageStyle('glaze').hero, barePage: true });
    // Only the top: the rest of Glaze's page stays on Glaze.
    expect(style.glazePage).toBeFalsy();
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it.each([
    ['productCards', 'glaze'],
    ['mosaic', 'mosaic'],
    ['fineArches', 'afterDark'],
  ] as const)('the %s services are %s\'s, with its Book and numbering, and save', (services, from) => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', services);
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe(getPageStyle(from).serviceLayout);
    expect(style.buttonShape).toBe(getPageStyle(from).buttonShape);
    // Mosaic's tiles are numbered; the copy in Custom must be too.
    expect(style.numberedServices).toBe(getPageStyle(from).numberedServices);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Ruled Table is Mosaic\'s policies, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'table');
    const style = customPageStyle(choices);
    expect(style.policies).toBe(getPageStyle('mosaic').policies);
    expect(style.mosaicPage).toBeFalsy();
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });
});

describe('Spa\'s treatments as Custom\'s Table (owner, 2026-12-19)', () => {
  it('lays Spa\'s services out as Custom\'s Table, unnumbered', () => {
    const table = customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'table'));
    const spa = getPageStyle('spa');
    expect(spa.serviceLayout).toBe(table.serviceLayout);
    expect(spa.buttonShape).toBe(table.buttonShape);
    expect(spa.numberedServices).toBe(false);
  });
});

describe('the Sticker top and Numbered Stickers policies, Custom only (owner, 2026-12-19: "stick top for customd its deposit section")', () => {
  it('the Sticker top is a wall of photos on a bare page, in the picked name font, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'top', 'sticker');
    const style = customPageStyle(choices);
    expect(style).toMatchObject({ hero: 'dieCutTop', barePage: true, nameFontPickable: true });
    expect(heroUsesBrandFont(style)).toBe(true);
    expect(heroPhotoPickLimit(style)).toBe(6);
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Numbered Stickers lay the policies, deposit among them, on die-cut stickers, and save', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'policies', 'dieCut');
    expect(customPageStyle(choices).policies).toBe('dieCutNumbered');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('belongs to no fixed page style', () => {
    expect(PAGE_STYLES.some(style => style.hero === 'dieCutTop' || style.policies === 'dieCutNumbered')).toBe(false);
  });
});
