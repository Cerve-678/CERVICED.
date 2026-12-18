import { isScriptFont } from '../constants/providerFonts';
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import { cleanMonogramLetters, LOOK_LABELS } from '../constants/pageStyles';
import { ESTABLISHED_LABELS, ESTABLISHED_WORDS, PLANNER_LABELS } from '../features/providers/ProfilePageStyle';
import { establishedPills } from '../features/providers/heroes/EstablishedHero';
import { collageTagline, collageTiles } from '../features/providers/heroes/CollageHero';
import { CROSSOVER_WORDS, crossoverWords } from '../features/providers/heroes/CrossoverHero';
import { HEADLINE_SCRIPT_WORDS, headlineEyebrow, headlinePenColour, headlineName, headlineSizes, headlineTitle } from '../features/providers/heroes/HeadlineHero';
import { backdropName, backdropNameSize, backdropRowSplit, backdropTagLine } from '../features/providers/heroes/BackdropHero';
import { SPOTLIGHT_WORDS, spotlightCapsSize, spotlightCount, spotlightName, spotlightPrice, spotlightWords } from '../features/providers/heroes/SpotlightHero';
import { groupOpeningHours } from '../features/providers/page/groupOpeningHours';
import { chromeGlow, neonHue } from '../features/providers/heroes/ChromeHero';
import { TORN_BANDS, tornBand } from '../features/providers/heroes/TornHero';
import { CHROME_STOPS } from '../features/providers/heroes/ChromeText';
import { railTitleLength } from '../features/providers/heroes/SteppedRail';
import { desktopProgramName, desktopWindowTitle } from '../features/providers/heroes/DesktopHero';
import { antonWidth, objectNameLayout } from '../features/providers/heroes/ObjectHero';
import { balancedLines } from '../features/providers/heroes/ChromeText';
import { framesOwnSections } from '../features/providers/ProfilePageStyle';
import { PARISIENNE_DESCENT, dollSheen, dollStops } from '../features/providers/heroes/DollHero';
import { isBanded, sectionBand } from '../features/providers/ProfilePageStyle';
import { artistNameParts } from '../features/providers/heroes/ArtistHero';
import { curtainColours, velvetLineWidth, velvetMetal, velvetMetalInk } from '../features/providers/heroes/VelvetHero';
import { OVAL_RADIUS, ovalSheetStyle } from '../features/providers/ProfilePageStyle';
import { inkRowBookWord, inkRowBox } from '../features/providers/ProfilePageStyle';
import { wantsSectionLinks } from '../features/providers/page/jumpTargets';
import { buildProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { samplePageProvider } from '../web/dev/samplePageProvider';
import {
  DEFAULT_PAGE_STYLE,
  romanNumeral,
  SECTION_NUMBERS,
  getPageStyle,
  headingPair,
  heroPhotoPickLimit,
  HUSH_TITLES,
  isPageStyleKey,
  menuNumber,
  PAGE_SECTION_TITLES,
  PAGE_STYLES,
  POLICY_PICTURE_LOOKS,
  policyPicturePlacement,
  type PageSectionKey,
} from '../constants/pageStyles';
import { contrastRatio, encodeThemeKey, isDarkColor, parseThemeKey, SHEET_BG } from '../constants/providerThemes';
import { stripeColours } from '../features/providers/heroes/demureOrnaments';
import { neonWallColour } from '../features/providers/heroes/NeonHero';
import { defaultMonogramLetters, letterheadNameSize, monogramInitials, scaleMonogramLayout, signOffName } from '../features/providers/heroes/MonogramHero';
import { MONOGRAM_MAX_WIDTH, monogramLayout } from '../features/providers/heroes/monogramLayout';
import {
  policiesBringOwnSurface,
  sectionsSitOnPage,
  serviceCardSurface,
  boxesServices,
  sheetInk,
  showsDividerAbove,
  STRIPE_TINT,
  capsuleServiceSurface,
  servicesSitOnPage,
  pourPalette,
  type PageStylePalette,
} from '../features/providers/ProfilePageStyle';
import { LATTE_POUR, latteBand, latteGlass, latteInk, latteShade, latteStops } from '../features/providers/heroes/LatteHero';
import { moodboardNameLines, moodboardPhotoAspect, moodboardPrint, moodboardTag } from '../features/providers/heroes/MoodboardHero';
import { heroPhotoSlotAspect, type PageStyle } from '../constants/pageStyles';
import { capsuleTones } from '../features/providers/heroes/CapsuleHero';
import { detailsSideBySide, detailsSitOnCard, heroIsDarkForStyle, heroNameFontStyle, heroUsesBrandFont, kickerPhrase, pickedNameFont } from '../features/providers/ProfileHero';


/** A palette carrying only the page style, for the rules that read nothing else. */
const onStyle = (pageStyle: PageStyle): PageStylePalette => ({ pageStyle } as PageStylePalette);

describe('page style in the stored theme key', () => {
  it('reads keys saved before page styles existed as Classic', () => {
    expect(parseThemeKey('blush').pageStyle).toBe('classic');
    expect(parseThemeKey('blush|#F8ECF0|glow|square').pageStyle).toBe('classic');
    expect(parseThemeKey(null).pageStyle).toBe('classic');
  });

  it('round-trips a page style as the fifth part', () => {
    const key = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'arch');
    expect(key).toBe('blush|#F8ECF0|glow|square|arch');
    expect(parseThemeKey(key)).toEqual({
      base: 'blush', sheet: '#F8ECF0', finish: 'glow', shape: 'square', pageStyle: 'arch', policyLook: 'melt', custom: DEFAULT_CUSTOM_CHOICES, monogram: '', styleExtra: false, motion: 'none', nameCase: null, selfies: false, intro: 'none', reveal: 'still',
    });
  });

  it('writes every earlier part out so the style never shifts position', () => {
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'spa')).toBe(`app|${SHEET_BG}|blend|rounded|spa`);
    expect(parseThemeKey(`app|${SHEET_BG}|blend|rounded|spa`).pageStyle).toBe('spa');
  });

  it('leaves Classic off the key, so older builds keep reading it unchanged', () => {
    expect(encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', DEFAULT_PAGE_STYLE)).toBe('app');
    expect(encodeThemeKey('app', SHEET_BG, 'blend', 'square', 'classic')).toBe(`app|${SHEET_BG}|blend|square`);
  });

  it('falls back to Classic for a style it does not know', () => {
    expect(parseThemeKey('app|#F5F1EC|blend|rounded|disco').pageStyle).toBe('classic');
    expect(getPageStyle('disco').key).toBe('classic');
  });
});

describe('page styles', () => {
  it('has every fixed style once', () => {
    expect(PAGE_STYLES.map(s => s.key)).toEqual([
      'classic', 'cover', 'arch', 'framed', 'scrapbook', 'spa', 'glossy',
      'editorial', 'heritage', 'duet', 'groovy', 'gallery', 'apothecary',
      'snapshot', 'signature', 'quiet', 'sheer', 'sheerFloating', 'sheerBoxed', 'embossed', 'callingCard', 'boutique', 'gazette', 'novel',
      'studio', 'lounge', 'softFocus', 'hush', 'stripes', 'bow',
      'pure', 'grid', 'slate', 'halo',
      'posy', 'riviera', 'noir', 'muse', 'retreat', 'bonbon', 'ledger',
      'pinboard', 'poster', 'hibiscus', 'storefront', 'orbit', 'typeblock', 'filmstrip', 'portfolio', 'atelier', 'neon', 'capsule', 'moodboard', 'latte',
      'raw', 'lookbook', 'coverStory', 'monogram', 'monogramRows', 'flourish', 'planner', 'artist', 'established', 'chrome', 'tornPaper', 'mercury', 'chromeDoll', 'object', 'stepped', 'desktop', 'collage', 'crossover', 'velvet', 'typeset', 'serenade', 'headline', 'spotlight', 'backdrop', 'letterhead', 'outline', 'statement', 'glam', 'haze', 'bentoBox', 'arc', 'blur', 'signpost', 'maison', 'tonal', 'mosaic', 'cocoa', 'bulletin', 'blush', 'glaze', 'zebra', 'afterDark', 'plush', 'reel',
    ]);
  });

  it('gives Portfolio its own cover and quiet work gallery', () => {
    const portfolio = getPageStyle('portfolio');
    expect(portfolio.hero).toBe('portfolioFront');
    expect(portfolio.photoLayout).toBe('portfolioWall');
    expect(portfolio.portfolioFirst).toBe(true);
    expect(portfolio.heroNameFont?.fontFamily).toBe('GildaDisplay-Regular');
    expect(heroPhotoPickLimit(portfolio)).toBe(1);
  });

  it('keeps Atelier type led without a script face', () => {
    const atelier = getPageStyle('atelier');
    expect(atelier.hero).toBe('atelierLetterhead');
    expect(atelier.custom?.headingFont).toBe('Bellefair-Regular');
    expect(atelier.portfolioFirst).toBeFalsy();
  });

  it('carries Pinboard from the hero through cards, services and photo pins', () => {
    expect(getPageStyle('pinboard')).toMatchObject({
      hero: 'pinboardHeader', heading: 'custom', cards: 'soft', policies: 'softTiles',
      serviceLayout: 'tiles', photoLayout: 'pins', portfolioFirst: true, nameFontPickable: true,
    });
    // Up to three of their photos as the board at the top.
    expect(heroPhotoPickLimit(getPageStyle('pinboard'))).toBe(3);
  });

  it('presses Embossed into the page: raised cards, a recessed policy panel, photos in plate marks', () => {
    const embossed = getPageStyle('embossed');
    expect(embossed).toMatchObject({ heading: 'embossCaps', cards: 'raised', policies: 'recessed', hero: 'pressed', plateMarkPhotos: true });
    expect(policiesBringOwnSurface(embossed)).toBe(true);
    expect(sectionsSitOnPage(embossed)).toBe(false);
    expect(serviceCardSurface(embossed, { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG })).toMatchObject({ borderRadius: 3, borderWidth: 1 });
  });

  it('gives every style but Classic and Glossy a hero of its own', () => {
    // A style built from Custom's parts may reuse a top, but only lettered in
    // its own face (heroNameFont), so no two tops look the same.
    // Sheer Floating and Sheer Boxed are Sheer's own top without the logo's
    // ring, on purpose (owner, 2026-12-01): they differ in what's under it.
    // Typeset and Serenade share one line with the name (owner, 2026-12-02),
    // lettered in spaced caps on one and metal script on the other.
    const heroes = PAGE_STYLES.filter(s => s.key !== 'classic' && s.key !== 'glossy' && !s.bareVeil && s.key !== 'serenade')
      .map(s => `${s.hero}:${s.heroNameFont?.fontFamily ?? ''}`);
    expect(new Set(heroes).size).toBe(heroes.length);
  });

  it('gives each of the 2026-11-14 styles a hero and heading of its own', () => {
    const added = ['editorial', 'heritage', 'duet', 'groovy', 'gallery', 'apothecary'].map(key => getPageStyle(key));
    expect(new Set(added.map(s => s.hero)).size).toBe(6);
    expect(new Set(added.map(s => s.heading)).size).toBe(6);
  });

  it('keeps Classic exactly as the profile always was', () => {
    const classic = getPageStyle('classic');
    expect(classic).toMatchObject({
      heading: 'plain', cards: 'frosted', policies: 'rows', logo: 'circle', hero: 'stacked', aboutInHero: false,
      heroPills: false, jumpBar: false, separateAboutAndPolicies: false, numberedServices: false,
    });
    expect(serviceCardSurface(classic, { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG })).toBeNull();
  });

  it('gives every section a two-part heading', () => {
    (Object.keys(PAGE_SECTION_TITLES) as PageSectionKey[]).forEach(section => {
      const [lead, rest] = headingPair(section);
      expect(lead.length).toBeGreaterThan(0);
      expect(rest.length).toBeGreaterThan(0);
    });
  });

  it('numbers the Spa menu with two digits', () => {
    expect(menuNumber(0)).toBe('01');
    expect(menuNumber(9)).toBe('10');
  });

  it('draws card-less styles straight on the page, in the page\'s ink', () => {
    expect(sectionsSitOnPage(getPageStyle('cover'))).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('spa'))).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('framed'))).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('arch'))).toBe(false);
    expect(sheetInk('#F5F1EC').text).toBe('#26201E');
    expect(sheetInk('#1E1613').text).toBe('#F2EDEA');
    const cover = serviceCardSurface(getPageStyle('cover'), { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG });
    expect(cover?.backgroundColor).toBe('transparent');
  });

  it('drops the policy card only for layouts that bring their own tiles', () => {
    expect(policiesBringOwnSurface(getPageStyle('cover'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('arch'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('glossy'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('scrapbook'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('framed'))).toBe(false);
    expect(policiesBringOwnSurface(getPageStyle('spa'))).toBe(false);
  });
});

describe('policy picture look in the stored theme key', () => {
  it('defaults to Melt in, including for keys saved before it existed', () => {
    expect(parseThemeKey('blush|#F8ECF0|glow|square|arch').policyLook).toBe('melt');
    expect(parseThemeKey(null).policyLook).toBe('melt');
  });

  it('round-trips Bleed as the sixth part, writing every earlier part out', () => {
    const key = encodeThemeKey('app', undefined, undefined, undefined, undefined, 'bleed');
    expect(key).toBe(`app|${SHEET_BG}|blend|rounded|classic|bleed`);
    expect(parseThemeKey(key)).toMatchObject({ pageStyle: 'classic', policyLook: 'bleed' });
  });

  it('offers story circles and two subtle choices alongside the full-size ones', () => {
    expect(POLICY_PICTURE_LOOKS.map(look => look.key)).toEqual([
      'melt', 'bleed', 'framed', 'swipe', 'fan', 'peek', 'story', 'thumbs', 'button',
    ]);
  });

  it('round-trips the subtle choices', () => {
    for (const look of ['framed', 'swipe', 'fan', 'peek', 'story', 'thumbs', 'button'] as const) {
      const key = encodeThemeKey('app', undefined, undefined, undefined, 'studio', look);
      expect(parseThemeKey(key)).toMatchObject({ pageStyle: 'studio', policyLook: look });
    }
  });

  it('puts Story at the top and every other choice after the services', () => {
    expect(policyPicturePlacement('story')).toBe('top');
    for (const look of POLICY_PICTURE_LOOKS.filter(l => l.key !== 'story')) {
      expect(policyPicturePlacement(look.key)).toBe('afterServices');
    }
  });
});

describe('two-part headings say what the section is', () => {
  it('calls the reviews and portfolio sections by name', () => {
    expect(headingPair('reviews')).toEqual(['Client', 'Reviews']);
    expect(headingPair('portfolio')).toEqual(['My', 'Portfolio']);
  });
});

describe('the About heading', () => {
  it('says About, or Meet the Provider, in the styles that asked for it, and Meet the Artist elsewhere', () => {
    (['sheer', 'signature', 'snapshot', 'softFocus', 'bow'] as const).forEach(style => {
      expect(headingPair('about', style).filter(Boolean).join(' ')).toBe('About');
    });
    expect(headingPair('about', 'quiet')).toEqual(['Meet', 'the Provider']);
    expect(headingPair('about', 'boutique')).toEqual(['Meet', 'the Provider']);
    expect(headingPair('about', 'arch')).toEqual(['Meet', 'the Artist']);
    expect(headingPair('services', 'sheer')).toEqual(['The', 'Services']);
  });
});

describe('the services heading', () => {
  it('says "The Services", not "The Menu"', () => {
    expect(headingPair('services')).toEqual(['The', 'Services']);
  });
});

describe('the 2026-11-14 styles', () => {
  const colours = { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG };

  it('draws Editorial and Heritage straight on the page, the rest on their own cards', () => {
    expect(sectionsSitOnPage(getPageStyle('editorial'))).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('heritage'))).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('duet'))).toBe(false);
    expect(sectionsSitOnPage(getPageStyle('apothecary'))).toBe(false);
  });

  it('lets Duet and Groovy service cards show their hard shadow', () => {
    for (const key of ['duet', 'groovy']) {
      const surface = serviceCardSurface(getPageStyle(key), colours);
      expect(surface).toMatchObject({ shadowRadius: 0, shadowOpacity: 1, overflow: 'visible' });
    }
    expect(serviceCardSurface(getPageStyle('apothecary'), colours)).toMatchObject({ borderRadius: 0, borderWidth: 1 });
  });

  it('drops the policy card for the tiled layouts only', () => {
    expect(policiesBringOwnSurface(getPageStyle('editorial'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('duet'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('groovy'))).toBe(true);
    expect(policiesBringOwnSurface(getPageStyle('heritage'))).toBe(false);
    expect(policiesBringOwnSurface(getPageStyle('gallery'))).toBe(false);
    expect(policiesBringOwnSurface(getPageStyle('apothecary'))).toBe(false);
  });

  it('numbers Heritage\'s rules in capitals and Apothecary\'s in lower case', () => {
    expect(romanNumeral(0)).toBe('I');
    expect(romanNumeral(3)).toBe('IV');
    expect(romanNumeral(1, true)).toBe('ii.');
    expect(getPageStyle('apothecary').numeralsLower).toBe(true);
    expect(getPageStyle('heritage').numeralsLower).toBeFalsy();
  });

  it('gives Gallery\'s sections a plain serif title with nothing above it', () => {
    expect(getPageStyle('gallery').heading).toBe('serifTitle');
  });

  it('only puts Editorial\'s About on a band', () => {
    expect(PAGE_STYLES.filter(s => s.aboutOnBand).map(s => s.key)).toEqual(['editorial']);
  });


  it('turns what they do into a phrase', () => {
    expect(kickerPhrase('LASHES')).toBe('Lashes');
    expect(kickerPhrase('BRAIDS · LOCS')).toBe('Braids & locs');
    expect(kickerPhrase('FACIALS · MASSAGE · BROWS')).toBe('Facials, massage & brows');
    expect(kickerPhrase('')).toBe('');
  });
});

describe('the 2026-11-15 heroes', () => {
  it('gives Heritage, Groovy and Apothecary a plain round logo, and keeps Duet\'s About as its own section', () => {
    expect(getPageStyle('heritage').logo).toBe('circle');
    expect(getPageStyle('groovy').logo).toBe('circle');
    expect(getPageStyle('apothecary').logo).toBe('circle');
    expect(getPageStyle('duet').aboutInHero).toBe(false);
  });
});

describe('Signature', () => {
  it('numbers its sections in the order the profile shows them', () => {
    expect(getPageStyle('signature').heading).toBe('indexed');
    expect(SECTION_NUMBERS.about).toBe('01');
    expect(SECTION_NUMBERS.services).toBe('03');
    expect(new Set(Object.values(SECTION_NUMBERS)).size).toBe(Object.keys(SECTION_NUMBERS).length);
  });

  it('puts a heavy rule along the top of its square service cards', () => {
    expect(serviceCardSurface(getPageStyle('signature'), { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG }))
      .toMatchObject({ borderRadius: 0, borderTopWidth: 3 });
  });
});

describe('Snapshot', () => {
  it('is the bold one: condensed headings, square outlined cards and a square logo', () => {
    const snapshot = getPageStyle('snapshot');
    expect(snapshot).toMatchObject({ hero: 'blockName', heading: 'condensed', cards: 'block', logo: 'square', numberedServices: true });
    expect(serviceCardSurface(snapshot, { card: '#FFFFFF', accent: '#D43F2B', sheet: SHEET_BG }))
      .toMatchObject({ borderRadius: 0, borderWidth: 2 });
  });
});

describe('Calling Card', () => {
  const callingCard = getPageStyle('callingCard');

  it('is satin and a clipped card: its own hero, engraved headings, clipped cards, ribbon policies', () => {
    expect(callingCard).toMatchObject({
      hero: 'callingCard', heading: 'engravedCaps', cards: 'clipped', policies: 'ribbon', clippedPhotos: true,
    });
  });

  it('draws its service cards near-square on a soft shadow, and its policies on a card of their own', () => {
    expect(serviceCardSurface(callingCard, { card: '#FFFFFF', accent: '#6E1220', sheet: SHEET_BG }))
      .toMatchObject({ borderRadius: 2, overflow: 'visible' });
    expect(policiesBringOwnSurface(callingCard)).toBe(true);
    expect(sectionsSitOnPage(callingCard)).toBe(false);
  });

  it('is the only style with clipped photos', () => {
    expect(PAGE_STYLES.filter(s => s.clippedPhotos).map(s => s.key)).toEqual(['callingCard']);
  });
});

describe('the demure set (Lounge, Soft Focus, Hush, Stripes, Bow)', () => {
  const keys = ['lounge', 'softFocus', 'hush', 'stripes', 'bow'] as const;
  const styles = keys.map(key => getPageStyle(key));
  const colours = { card: '#FFFFFF', accent: '#A58CCB', sheet: SHEET_BG };

  it('gives each a hero and a heading of its own', () => {
    expect(styles.map(s => s.key)).toEqual(keys);
    expect(new Set(styles.map(s => s.hero)).size).toBe(5);
    expect(new Set(styles.map(s => s.heading)).size).toBe(5);
  });

  it('lets every style with a photo in its hero pick it', () => {
    expect(PAGE_STYLES.filter(s => heroPhotoPickLimit(s) > 0).map(s => s.key)).toEqual(['editorial', 'snapshot', 'hush', 'bow', 'posy', 'retreat', 'pinboard', 'poster', 'hibiscus', 'storefront', 'filmstrip', 'portfolio', 'capsule', 'moodboard', 'raw', 'lookbook', 'coverStory', 'monogramRows', 'flourish', 'established', 'chrome', 'collage', 'crossover', 'headline', 'spotlight', 'backdrop', 'haze', 'bentoBox', 'arc', 'blur', 'signpost', 'maison', 'tonal', 'mosaic', 'cocoa', 'bulletin', 'blush', 'glaze', 'afterDark', 'reel']);
    expect(heroPhotoPickLimit(getPageStyle('editorial'))).toBe(1);
    expect(heroPhotoPickLimit(getPageStyle('snapshot'))).toBe(3);
    expect(heroPhotoPickLimit(getPageStyle('hush'))).toBe(3);
    expect(heroPhotoPickLimit(getPageStyle('bow'))).toBe(1);
    expect(heroPhotoPickLimit(getPageStyle('stripes'))).toBe(0);
    expect(heroPhotoPickLimit(getPageStyle('lounge'))).toBe(0);
    expect(heroPhotoPickLimit(getPageStyle('haze'))).toBe(1);
    expect(heroPhotoPickLimit(getPageStyle('bentoBox'))).toBe(1);
    expect(heroPhotoPickLimit(getPageStyle('arc'))).toBe(4);
    expect(heroPhotoPickLimit(getPageStyle('blur'))).toBe(4);
    expect(heroPhotoPickLimit(getPageStyle('signpost'))).toBe(1);
  });

  it('gives Stripes outlined service boxes in a deeper shade of the accent', () => {
    const line = stripeColours(colours.accent).line;
    expect(serviceCardSurface(getPageStyle('stripes'), colours)).toMatchObject({ borderWidth: 1, borderColor: line, borderRadius: 16 });
    expect(isDarkColor(line)).toBe(true);
  });

  it('takes turns down Stripes\' page, plain then tinted, in the order the profile draws its sections', () => {
    // ProviderPageSheet's order. Services and Portfolio never sit on a strip.
    const order = ['about', 'policies', 'services', 'reviews', 'contact', 'hours', 'portfolio', 'info'] as const;
    expect(order.map(key => STRIPE_TINT[key])).toEqual([null, 'soft', null, 'soft', null, 'soft', null, 'soft']);
    // The stronger shade is the hero's alone.
    expect(Object.values(STRIPE_TINT)).not.toContain('strong');
  });

  it('no longer knows Pearl (renamed Stripes before anyone used it)', () => {
    expect(isPageStyleKey('pearl')).toBe(false);
    expect(getPageStyle('pearl').key).toBe('classic');
  });

  it('outlines Lounge\'s cards in ink with big round corners, and puts its policies on the page', () => {
    expect(serviceCardSurface(getPageStyle('lounge'), colours)).toMatchObject({ borderWidth: 1, borderColor: '#1F1A1C', borderRadius: 24 });
    expect(policiesBringOwnSurface(getPageStyle('lounge'))).toBe(true);
    expect(getPageStyle('lounge').jumpBar).toBe(true);
    expect(getPageStyle('lounge').jumpBarRuled).toBe(true);
    expect(PAGE_STYLES.filter(s => s.jumpBarRuled).map(s => s.key)).toEqual(['lounge']);
  });

  it('keeps Soft Focus and Stripes policies inside their section box, and Bow\'s on its ribbon card', () => {
    expect(policiesBringOwnSurface(getPageStyle('softFocus'))).toBe(false);
    expect(policiesBringOwnSurface(getPageStyle('stripes'))).toBe(false);
    expect(policiesBringOwnSurface(getPageStyle('bow'))).toBe(true);
  });

  it('draws Hush straight on the page and the rest on cards', () => {
    expect(sectionsSitOnPage(getPageStyle('hush'))).toBe(true);
    expect(styles.filter(s => s.key !== 'hush').every(s => !sectionsSitOnPage(s))).toBe(true);
  });

  it('gives Hush a quiet word for every section', () => {
    (Object.keys(PAGE_SECTION_TITLES) as PageSectionKey[]).forEach(section => {
      expect(HUSH_TITLES[section].length).toBeGreaterThan(0);
      expect(HUSH_TITLES[section]).toBe(HUSH_TITLES[section].toLowerCase().replace('i love', 'I love'));
    });
  });

  it('round-trips each in the stored theme key', () => {
    keys.forEach(key => {
      expect(parseThemeKey(encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', key)).pageStyle).toBe(key);
    });
  });
});

describe('which styles show the picked name font', () => {
  it('is the styles whose hero draws the name in it, and those that let it replace their own lettering', () => {
    expect(PAGE_STYLES.filter(heroUsesBrandFont).map(s => s.key).sort()).toEqual([
      'classic', 'cover', 'arch', 'framed', 'scrapbook', 'spa', 'glossy',
      'slate', 'halo',
      'noir', 'muse', 'ledger', 'hush', 'quiet', 'signature', 'pinboard',
      'poster', 'hibiscus', 'storefront',
      'orbit', 'typeblock', 'filmstrip',
      'neon', 'moodboard',
      'raw', 'lookbook', 'coverStory',
      'collage', 'typeset', 'serenade',
      'maison',
    ].sort());
  });

  it('leaves the font off the rest of the demure set, which letters the name itself', () => {
    ['lounge', 'softFocus', 'stripes', 'bow'].forEach(key => {
      expect(heroUsesBrandFont(getPageStyle(key))).toBe(false);
    });
  });
});

describe('the styles built from Custom\'s parts', () => {
  it('gives Posy its split top, soft round cards, tiles, arched photos, wave lines and gingham', () => {
    const posy = getPageStyle('posy');
    expect(posy.key).toBe('posy');
    expect(posy).toMatchObject({
      hero: 'split', cards: 'soft', policies: 'softTiles', heading: 'custom',
      serviceLayout: 'tiles', photoLayout: 'arches', divider: 'wave', pagePattern: 'gingham', portfolioFirst: true,
    });
    expect(posy.custom).toMatchObject({ headingFont: 'YoungSerif-Regular', textFont: 'Figtree-SemiBold', headingStyle: 'script', scriptFont: 'Ephesis-Regular' });
    // Its own fonts, not the Branding name font.
    expect(heroUsesBrandFont(posy)).toBe(false);
  });

  it('lets Posy pick the photo for its left half', () => {
    expect(heroPhotoPickLimit(getPageStyle('posy'))).toBe(1);
  });

  it('draws the divider above every section but the one that opens the page', () => {
    const posy = getPageStyle('posy');
    // Work first: the portfolio opens the page, so About gets the line and the portfolio doesn't.
    expect(showsDividerAbove(onStyle(posy), 'portfolio')).toBe(false);
    expect(showsDividerAbove(onStyle(posy), 'about')).toBe(true);
    expect(showsDividerAbove(onStyle(posy), 'policies')).toBe(true);
    const plain = { ...posy, portfolioFirst: false };
    expect(showsDividerAbove(onStyle(plain), 'about')).toBe(false);
    expect(showsDividerAbove(onStyle(plain), 'portfolio')).toBe(true);
    // No divider set, none drawn.
    expect(showsDividerAbove(onStyle(getPageStyle('pure')), 'policies')).toBe(false);
  });

  it('round-trips in the stored theme key', () => {
    expect(parseThemeKey(encodeThemeKey('app', SHEET_BG, 'blend', 'rounded', 'posy')).pageStyle).toBe('posy');
  });
});

describe('Riviera', () => {
  const riviera = getPageStyle('riviera');
  const colours = { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG };

  it('has its colour block top, open stripes, photo cards, polaroids and the pinned Book bar', () => {
    expect(riviera).toMatchObject({
      hero: 'colourBlock', cards: 'stripes', openStrips: true, policies: 'gentleNotes', heading: 'custom',
      serviceLayout: 'photoCards', photoLayout: 'polaroids', pinnedBookBar: true,
    });
    expect(riviera.custom).toMatchObject({ headingFont: 'Jost-Light', headingStyle: 'caps' });
    expect(heroUsesBrandFont(riviera)).toBe(false);
  });

  it('sets its content straight on the strips, and its services on plain solid cards', () => {
    expect(sectionsSitOnPage(riviera)).toBe(true);
    expect(sectionsSitOnPage(getPageStyle('stripes'))).toBe(false);
    expect(serviceCardSurface(riviera, colours)).toMatchObject({ backgroundColor: colours.card, borderWidth: 0, borderRadius: 18 });
  });

  it('has no photo to pick in its top', () => {
    expect(heroPhotoPickLimit(riviera)).toBe(0);
  });
});

describe('Noir', () => {
  const noir = getPageStyle('noir');

  it('has its photo cover in Gloock, outlined boxes, a sideways portfolio and square Book buttons, with no pinned Book bar', () => {
    expect(noir).toMatchObject({
      hero: 'cover', cards: 'outline', policies: 'accordion', numberedServices: true,
      photoLayout: 'swipe', divider: 'line', buttonShape: 'square', portfolioFirst: true,
    });
    expect(noir.pinnedBookBar).toBeFalsy();
    expect(noir.heroNameFont).toEqual({ fontFamily: 'Gloock-Regular' });
    expect(noir.custom).toMatchObject({ headingFont: 'Gloock-Regular', textFont: 'HankenGrotesk-Medium', headingStyle: 'underlined' });
  });

  it('letters the name in its own face until they pick a Business Name Font', () => {
    expect(heroUsesBrandFont(noir)).toBe(true);
    expect(pickedNameFont(noir, 'default')).toBeNull();
    // Cover itself still uses the Branding name font.
    expect(heroUsesBrandFont(getPageStyle('cover'))).toBe(true);
  });

  it('sizes its own name face from the hero size', () => {
    expect(heroNameFontStyle({ fontFamily: 'Gloock-Regular' }, 40)).toEqual({ fontFamily: 'Gloock-Regular', fontSize: 40, lineHeight: 54 });
    expect(heroNameFontStyle({ fontFamily: 'X', scale: 0.8, transform: 'uppercase', letterSpacing: 2 }, 40))
      .toEqual({ fontFamily: 'X', fontSize: 32, lineHeight: 43, textTransform: 'uppercase', letterSpacing: 2 });
  });
});

describe('Muse', () => {
  const muse = getPageStyle('muse');

  it('has its big name in Italiana, an Italianno script word, a printed menu, swiping photos, stars and text-link Book', () => {
    expect(muse).toMatchObject({
      hero: 'customBig', cards: 'paper', policies: 'gentleNotes',
      serviceLayout: 'menu', photoLayout: 'swipe', divider: 'stars', buttonShape: 'textLink',
    });
    expect(muse.heroNameFont?.fontFamily).toBe('Italiana_400Regular');
    expect(muse.custom).toMatchObject({ headingFont: 'Bellefair-Regular', textFont: 'Bellefair-Regular', headingStyle: 'script', scriptFont: 'Italianno-Regular' });
    expect(heroUsesBrandFont(muse)).toBe(true);
  });

  it('opens on its About, so the stars sit above every section after it', () => {
    expect(showsDividerAbove(onStyle(muse), 'about')).toBe(false);
    expect(showsDividerAbove(onStyle(muse), 'portfolio')).toBe(true);
  });
});

describe('Retreat', () => {
  const retreat = getPageStyle('retreat');

  it('has its arched photo window, open sections, dots, outline buttons and a soft glow', () => {
    expect(retreat).toMatchObject({
      hero: 'archWindow', cards: 'open', policies: 'hairline',
      divider: 'dots', buttonShape: 'outline', pagePattern: 'glow',
    });
    expect(retreat.custom).toMatchObject({ headingFont: 'Marcellus-Regular', textFont: 'DidactGothic-Regular', headingStyle: 'typed', centred: true });
    expect(heroUsesBrandFont(retreat)).toBe(false);
    expect(sectionsSitOnPage(retreat)).toBe(true);
  });

  it('lets Retreat pick the photo in its window', () => {
    expect(heroPhotoPickLimit(retreat)).toBe(1);
  });
});

describe('Bonbon', () => {
  const bonbon = getPageStyle('bonbon');

  it('has its centred top in Sniglet, soft cards, tiles, polaroids, a wave and a plain page', () => {
    expect(bonbon).toMatchObject({
      hero: 'stacked', cards: 'soft', policies: 'softTiles',
      serviceLayout: 'tiles', photoLayout: 'polaroids', divider: 'wave',
    });
    expect(bonbon.pagePattern).toBeUndefined();
    expect(bonbon.heroNameFont?.fontFamily).toBe('Sniglet_800ExtraBold');
    expect(bonbon.custom).toMatchObject({ headingFont: 'Fredoka_600SemiBold', textFont: 'VarelaRound_400Regular', headingStyle: 'typed' });
    expect(heroUsesBrandFont(bonbon)).toBe(false);
    expect(heroPhotoPickLimit(bonbon)).toBe(0);
  });
});

describe('Ledger', () => {
  const ledger = getPageStyle('ledger');

  it('has its engraved capitals, paper cards, a printed menu, a feature grid, square buttons and a ruled page', () => {
    expect(ledger).toMatchObject({
      hero: 'stacked', cards: 'paper', policies: 'hairline',
      serviceLayout: 'menu', photoLayout: 'feature', divider: 'line', buttonShape: 'square', pagePattern: 'lined',
    });
    expect(ledger.heroNameFont).toMatchObject({ fontFamily: 'LibreCaslonDisplay-Regular', transform: 'uppercase' });
    expect(ledger.custom).toMatchObject({ headingFont: 'Oswald-Medium', textFont: 'OldStandardTT-Regular', headingStyle: 'caps' });
    expect(heroUsesBrandFont(ledger)).toBe(true);
  });

  it('gives each of the seven parts styles a different mix of parts', () => {
    const keys = ['posy', 'riviera', 'noir', 'muse', 'retreat', 'bonbon', 'ledger'];
    const mixes = keys.map(key => {
      const s = getPageStyle(key);
      return [s.hero, s.heroNameFont?.fontFamily, s.cards, s.custom?.headingStyle, s.serviceLayout, s.photoLayout, s.divider, s.buttonShape, s.pagePattern].join('|');
    });
    expect(new Set(mixes).size).toBe(keys.length);
    // Each has its own pair of heading and text fonts.
    expect(new Set(keys.map(key => `${getPageStyle(key).custom?.headingFont}/${getPageStyle(key).custom?.textFont}`)).size).toBe(keys.length);
  });
});

describe('Collage with a picked name font (owner, 2026-12-02)', () => {
  it('knows a handwritten script, which Collage writes as typed rather than in spaced capitals', () => {
    expect(isScriptFont('great-vibes')).toBe(true);
    expect(isScriptFont('playfair-display')).toBe(false);
    expect(isScriptFont(null)).toBe(false);
  });
});

describe('the picked name font on styles with their own lettering (owner, 2026-11-19)', () => {
  const keys = ['noir', 'muse', 'ledger', 'hush', 'quiet', 'signature', 'pinboard', 'poster', 'hibiscus', 'storefront', 'orbit', 'typeblock', 'filmstrip', 'neon', 'moodboard', 'raw', 'lookbook', 'coverStory', 'collage', 'typeset', 'serenade', 'maison'] as const;

  it('opens the Business Name Font on Noir, Muse, Ledger, Hush, Quiet, Signature and Pinboard', () => {
    for (const key of keys) expect(heroUsesBrandFont(getPageStyle(key))).toBe(true);
    expect(PAGE_STYLES.filter(style => style.nameFontPickable).map(style => style.key).sort()).toEqual([...keys].sort());
  });

  it('keeps the style\'s own lettering on Classic, and uses any other picked font', () => {
    expect(pickedNameFont(getPageStyle('noir'), 'default')).toBeNull();
    expect(pickedNameFont(getPageStyle('noir'), 'syne')).toBe('syne');
    // A style without the switch never swaps its lettering.
    expect(pickedNameFont(getPageStyle('bonbon'), 'syne')).toBeNull();
  });

  it('keeps Ledger\'s capitals and spacing in the picked font', () => {
    const ledger = getPageStyle('ledger');
    const style = heroNameFontStyle(ledger.heroNameFont!, 30, pickedNameFont(ledger, 'syne'));
    expect(style).toMatchObject({ fontFamily: 'Syne_700Bold', textTransform: 'uppercase', letterSpacing: 2 });
  });
});

describe('Poster, Hibiscus and Storefront (owner, 2026-11-19: "create something new", from three reference boards)', () => {
  const NEW = ['poster', 'hibiscus', 'storefront'] as const;
  const others = PAGE_STYLES.filter(style => !(NEW as readonly string[]).includes(style.key));

  it('draws each one with a top, heading and services no other style uses', () => {
    for (const key of NEW) {
      const style = getPageStyle(key);
      for (const other of others) {
        expect(other.hero).not.toBe(style.hero);
        expect(other.heading).not.toBe(style.heading);
        expect(other.serviceLayout).not.toBe(style.serviceLayout);
      }
      expect(heroPhotoPickLimit(style)).toBe(1);
    }
  });

  // Owner, 2026-11-20: Storefront's banner and Hibiscus's phone weren't liked;
  // both now share a portfolio another style already has, and so does Retreat.
  it('shows Storefront and Retreat in arches, and Hibiscus as a swipe row', () => {
    expect(getPageStyle('storefront').photoLayout).toBe('arches');
    expect(getPageStyle('retreat').photoLayout).toBe('arches');
    expect(getPageStyle('hibiscus').photoLayout).toBe('swipe');
  });

  it('has its own divider and Book buttons where the boards had them', () => {
    expect(getPageStyle('poster').divider).toBe('sparkles');
    expect(getPageStyle('hibiscus').buttonShape).toBe('arrowPill');
    expect(getPageStyle('storefront').buttonShape).toBe('shopBox');
    for (const other of others) {
      expect(other.divider).not.toBe('sparkles');
      expect(['arrowPill', 'shopBox']).not.toContain(other.buttonShape);
    }
  });
});

describe('Neon', () => {
  const neon = getPageStyle('neon');

  it('hangs a lit sign on a dark wall, with its own headings, cards and Book button', () => {
    expect(neon.hero).toBe('neonSign');
    expect(neon.heading).toBe('neonScript');
    expect(neon.cards).toBe('lit');
    expect(neon.buttonShape).toBe('glowPill');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'neon')) {
      expect(other.hero).not.toBe('neonSign');
      expect(other.heading).not.toBe('neonScript');
      expect(other.cards).not.toBe('lit');
      // Artist and Crossover (2026-12-01) borrow the glowing Book button on purpose.
      if (other.key !== 'artist' && other.key !== 'crossover') expect(other.buttonShape).not.toBe('glowPill');
    }
  });

  it('inks the top white whatever the theme, because the wall is dark', () => {
    expect(heroIsDarkForStyle(neon)).toBe(true);
    expect(heroPhotoPickLimit(neon)).toBe(0);
  });

  it('builds the wall from their colour but always keeps it night-dark', () => {
    for (const colour of ['#FFFFFF', '#F7E1E6', '#AF9197', '#3F1E36', '#FFD700']) {
      expect(isDarkColor(neonWallColour(colour))).toBe(true);
    }
    expect(neonWallColour('#F7E1E6')).not.toBe(neonWallColour('#E5ECF4'));
  });

  it('lets them letter the sign in their Business Name Font', () => {
    expect(neon.nameFontPickable).toBe(true);
    expect(pickedNameFont(neon, 'default')).toBeNull();
  });

  it('glows its cards only on a dark page', () => {
    const dark = serviceCardSurface(neon, { card: '#1C121B', accent: '#FF4F9A', sheet: '#140D14' });
    const light = serviceCardSurface(neon, { card: '#FFFFFF', accent: '#FF4F9A', sheet: SHEET_BG });
    expect(dark?.shadowOpacity).toBeGreaterThan(0);
    expect(light?.shadowOpacity).toBe(0);
    expect(light?.borderColor).toBe('#FF4F9A');
  });
});

describe('Capsule', () => {
  const capsule = getPageStyle('capsule');

  it('draws the page in pills, with its own top, headings, cards, photos and Book shape', () => {
    expect(capsule.hero).toBe('tallCapsule');
    expect(capsule.heading).toBe('pillMark');
    expect(capsule.cards).toBe('capsule');
    expect(capsule.photoLayout).toBe('capsules');
    expect(capsule.buttonShape).toBe('darkPill');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'capsule')) {
      expect(other.hero).not.toBe('tallCapsule');
      expect(other.heading).not.toBe('pillMark');
      expect(other.cards).not.toBe('capsule');
      expect(other.photoLayout).not.toBe('capsules');
      expect(other.buttonShape).not.toBe('darkPill');
    }
  });

  it('lets the provider pick the one photo for its tall capsule', () => {
    expect(heroPhotoPickLimit(capsule)).toBe(1);
  });

  it('keeps the accent tint as light as a pale page and as dark as a dark one, so the ink reads', () => {
    for (const accent of ['#A9B49B', '#4A2C1E', '#E9799F']) {
      expect(isDarkColor(capsuleTones(accent, '#FAF8F3', '#FFFFFF')[0])).toBe(false);
      expect(isDarkColor(capsuleTones(accent, '#141512', '#1E1F1B')[0])).toBe(true);
    }
  });

  it('pairs a tint of their accent with their chosen card colour, no fixed colour of its own', () => {
    const [tint, card] = capsuleTones('#A9B49B', '#FFFFFF', '#FDF5F7');
    expect(card).toBe('#FDF5F7');
    expect(tint).not.toBe(card);
    expect(capsuleTones('#E9799F', '#FFFFFF', '#F3ECE2')[1]).toBe('#F3ECE2');
  });

  it('gives the services turns in the two tones, each a full pill', () => {
    const [tint, card] = capsuleTones('#A9B49B', '#FAF8F3', '#FDF5F7');
    expect(capsuleServiceSurface('#A9B49B', '#FAF8F3', '#FDF5F7', 0).backgroundColor).toBe(tint);
    expect(capsuleServiceSurface('#A9B49B', '#FAF8F3', '#FDF5F7', 1).backgroundColor).toBe(card);
    expect(capsuleServiceSurface('#A9B49B', '#FAF8F3', '#FDF5F7', 2).backgroundColor).toBe(tint);
    expect(serviceCardSurface(capsule, { card: '#FFFFFF', accent: '#A9B49B', sheet: '#FAF8F3' })?.borderRadius).toBe(45);
  });
});

describe('Moodboard', () => {
  const moodboard = getPageStyle('moodboard');

  it('pins the page up as a board, with its own top, headings, cards, service rows and Book shape', () => {
    expect(moodboard.hero).toBe('collage');
    expect(moodboard.heading).toBe('captionCaps');
    expect(moodboard.cards).toBe('print');
    expect(moodboard.serviceLayout).toBe('taggedRows');
    expect(moodboard.buttonShape).toBe('captionPill');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'moodboard')) {
      expect(other.hero).not.toBe('collage');
      expect(other.heading).not.toBe('captionCaps');
      expect(other.cards).not.toBe('print');
      expect(other.serviceLayout).not.toBe('taggedRows');
      expect(other.buttonShape).not.toBe('captionPill');
    }
  });

  it('lets the provider pick all four prints, framed in each print\'s own shape', () => {
    expect(heroPhotoPickLimit(moodboard)).toBe(4);
    for (const index of [0, 1, 2, 3]) {
      expect(heroPhotoSlotAspect('collage', index, 4)).toBeCloseTo(moodboardPhotoAspect(index), 5);
    }
    expect(heroPhotoSlotAspect('collage', 3, 4)).toBe(1);
  });

  it('sets the whole name big, on two even lines when it\'s long, never wider than the board', () => {
    expect(moodboardNameLines('Glow', 380)).toEqual({ lines: ['glow'], size: 76 });
    const long = moodboardNameLines('Halo Lash & Brow', 380);
    expect(long.lines).toEqual(['halo lash', '& brow']);
    for (const line of long.lines) expect(line.length * 0.48 * long.size).toBeLessThanOrEqual(380 - 30);
  });

  it('tags a service with its type in the singular', () => {
    expect(moodboardTag('LASHES')).toBe('LASH');
    expect(moodboardTag('Brows')).toBe('BROW');
    expect(moodboardTag('NAILS')).toBe('NAIL');
    expect(moodboardTag('HAIR')).toBe('HAIR');
    expect(moodboardTag('')).toBe('');
  });

  it('keeps its sections on prints but its services on the page, in the page\'s ink', () => {
    expect(sectionsSitOnPage(moodboard)).toBe(false);
    expect(servicesSitOnPage(moodboard)).toBe(true);
    const row = serviceCardSurface(moodboard, { card: '#FFFFFF', accent: '#C8AE9A', sheet: '#F7F4EF' });
    expect(row?.backgroundColor).toBe('transparent');
    expect(row?.borderBottomColor).toBe(sheetInk('#F7F4EF').border);
  });

  it('prints on white on a pale page and on a warm dark card on a dark one', () => {
    expect(moodboardPrint('#F7F4EF').paper).toBe('#FFFFFF');
    expect(isDarkColor(moodboardPrint('#171411').paper)).toBe(true);
  });
});

describe('Latte', () => {
  const latte = getPageStyle('latte');
  const accent = '#B48F72';
  /** Rough brightness, enough to say which of two bands is deeper. */
  const lightness = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
  /** The order the profile draws its sections in (ProviderPageSheet). */
  const pageOrder: PageSectionKey[] = ['about', 'policies', 'services', 'policyPages', 'reviews', 'contact', 'hours', 'portfolio', 'info', 'keyInfo', 'faq', 'aftercare', 'custom', 'disclaimer'];

  it('pours the page, with its own top, headings and bands', () => {
    expect(latte.hero).toBe('pourTop');
    expect(latte.heading).toBe('pourSerif');
    expect(latte.cards).toBe('pour');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'latte')) {
      expect(other.hero).not.toBe('pourTop');
      expect(other.heading).not.toBe('pourSerif');
      expect(other.cards).not.toBe('pour');
    }
    // Their logo at the top, not a photo (owner, 2026-11-23).
    expect(heroPhotoPickLimit(latte)).toBe(0);
  });

  it('sets each section a step further down the pour than the one drawn before it', () => {
    for (let i = 1; i < pageOrder.length; i += 1) {
      expect(LATTE_POUR[pageOrder[i]!]).toBeGreaterThan(LATTE_POUR[pageOrder[i - 1]!]);
    }
    for (const key of Object.keys(LATTE_POUR) as PageSectionKey[]) {
      expect(LATTE_POUR[key]).toBeGreaterThan(0);
      expect(LATTE_POUR[key]).toBeLessThan(1);
    }
  });

  it('gets deeper down a pale page, milk at the top and espresso at the foot', () => {
    const bands = pageOrder.map(section => latteBand(accent, '#FBF8F4', section));
    for (let i = 1; i < bands.length; i += 1) expect(lightness(bands[i]!)).toBeLessThan(lightness(bands[i - 1]!));
    expect(latteShade(accent, '#FBF8F4', 0)).toBe(latteStops(accent, '#FBF8F4')[0]);
    expect(isDarkColor(latteShade(accent, '#FBF8F4', 1))).toBe(true);
    expect(isDarkColor(latteShade(accent, '#FBF8F4', 0))).toBe(false);
  });

  it('pours the other way on a dark page, espresso at the top', () => {
    expect(isDarkColor(latteShade(accent, '#141110', 0))).toBe(true);
    expect(isDarkColor(latteShade(accent, '#141110', 1))).toBe(false);
    const bands = pageOrder.map(section => latteBand(accent, '#141110', section));
    for (let i = 1; i < bands.length; i += 1) expect(lightness(bands[i]!)).toBeGreaterThan(lightness(bands[i - 1]!));
  });

  it('turns the ink light on the deep bands and dark on the pale ones', () => {
    const sheet: PageStylePalette = {
      text: '#26201E', sub: '#5E5451', border: '#DDD', separator: '#EEE', background: '#FBF8F4', cardBackground: 'rgba(255,255,255,0.9)',
      accent, blurTint: 'light', blurIntensity: 25, highlightColors: ['#FFF', '#FFF'], pageStyle: latte,
    };
    const about = pourPalette(sheet, 'about');
    const deep = pourPalette(sheet, 'disclaimer');
    expect(about.background).toBe(latteBand(accent, '#FBF8F4', 'about'));
    expect(about.text).toBe(sheetInk(about.background).text);
    expect(isDarkColor(deep.background)).toBe(true);
    expect(deep.text).toBe(sheetInk(deep.background).text);
    expect(isDarkColor(deep.text)).toBe(false);
    expect(latteInk(deep.background).text).toBe('#FBF6F0');
    // Worked out from the page itself, so a band's palette gives the same band again.
    expect(pourPalette(about, 'about').background).toBe(about.background);
    expect(pourPalette(about, 'reviews').background).toBe(latteBand(accent, '#FBF8F4', 'reviews'));
    // Every other style keeps its palette as it is.
    const classic = { ...sheet, pageStyle: getPageStyle('classic') };
    expect(pourPalette(classic, 'about')).toBe(classic);
  });

  it('sets the services in soft see-through pills on their band', () => {
    const surface = serviceCardSurface(latte, { card: '#FFFFFF', accent, sheet: '#FBF8F4' });
    expect(surface?.backgroundColor).toBe(latteGlass(latteBand(accent, '#FBF8F4', 'services')));
    expect(surface?.borderRadius).toBe(28);
  });
});

describe('Raw, Lookbook and Cover Story (owner, 2026-11-29, from the concept boards; Puffy removed 2026-12-01)', () => {
  const own = {
    raw: { hero: 'rawGrid', heading: 'rawIndex', cards: 'thickRule', serviceLayout: 'specRows' },
    lookbook: { hero: 'lookGrid', heading: 'lookLabel', serviceLayout: 'lookTiles' },
    coverStory: { hero: 'magCover', heading: 'mastRule', serviceLayout: 'contents' },
  } as const;

  it('gives each its own top and its own parts, used by no other fixed style', () => {
    for (const [key, parts] of Object.entries(own)) {
      const style = getPageStyle(key);
      expect(style.key).toBe(key);
      for (const [part, value] of Object.entries(parts)) {
        expect(style[part as keyof typeof style]).toBe(value);
        for (const other of PAGE_STYLES.filter(s => s.key !== key)) {
          expect(other[part as keyof typeof other]).not.toBe(value);
        }
      }
    }
  });

  it('lets the provider pick the photos their tops show', () => {
    expect(heroPhotoPickLimit(getPageStyle('raw'))).toBe(1);
    expect(heroPhotoPickLimit(getPageStyle('lookbook'))).toBe(4);
    expect(heroPhotoPickLimit(getPageStyle('coverStory'))).toBe(1);
  });

  it('gives every section a Lookbook label', () => {
    for (const label of Object.values(LOOK_LABELS)) expect(label).toMatch(/^[A-Z ]+$/);
    expect(LOOK_LABELS.services).toBe('THE LOOKS');
  });

});

describe('Monogram (owner, 2026-11-30, from a hair stylist\'s booking page)', () => {
  it('has its own top and script titles in fine boxes, used by no other fixed style', () => {
    const monogram = getPageStyle('monogram');
    expect(monogram.hero).toBe('monogram');
    expect(monogram.heading).toBe('scriptLegend');
    expect(monogram.cards).toBe('outline');
    expect(monogram.signOff).toBe(true);
    for (const other of PAGE_STYLES.filter(s => s.key !== 'monogram')) {
      expect(other.hero).not.toBe('monogram');
      // Monogram Rows keeps Monogram's boxed script titles (owner, 2026-12-04).
      if (other.key !== 'monogramRows') expect(other.heading).not.toBe('scriptLegend');
      // Crossover signs its About too, in its own words ("Love, Halo xx").
      // Monogram Rows keeps Monogram's sign-off.
      if (other.key !== 'crossover' && other.key !== 'monogramRows') expect(other.signOff).toBeFalsy();
    }
  });

  it('draws the monogram itself, so it has no photos to pick and keeps its own lettering', () => {
    const monogram = getPageStyle('monogram');
    expect(heroPhotoPickLimit(monogram)).toBe(0);
    expect(heroUsesBrandFont(monogram)).toBe(false);
  });

  it('makes the monogram from the first two words that count', () => {
    expect(monogramInitials('Halo Lash & Brow')).toEqual(['H', 'L']);
    expect(monogramInitials('The Lash Room')).toEqual(['L', 'R']);
    expect(monogramInitials('Abhairuk')).toEqual(['A']);
    expect(monogramInitials('  3D brows by Zoë ')).toEqual(['D', 'B']);
    expect(monogramInitials('')).toEqual([]);
  });
  it('makes the default a capital then a lowercase script letter (owner, 2026-12-02)', () => {
    expect(defaultMonogramLetters('Halo Lash & Brow')).toEqual(['H', 'l']);
    expect(defaultMonogramLetters('Abhairuk')).toEqual(['A']);
  });

  it('draws a short lowercase letter bigger, so it holds its own beside a capital', () => {
    const size = (letters: string) => monogramLayout(Array.from(letters)).glyphs[1]!.fontSize;
    // Before shrinking to fit, a short script "a" grows; a tall "l" doesn't.
    expect(size('Ha') / size('HA')).toBeGreaterThan(1.2);
    expect(monogramLayout(['H', 'l']).glyphs[1]!.char).toBe('l');
  });


  it('lays every monogram out to fit a phone, centred, with no letter cut off (owner, 2026-12-01)', () => {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const samples = ['H', 'HL', 'IW', 'WW', 'MN', 'QJ', 'AÉ', 'ЖЖ', 'HLB', 'IWI', 'MWM', 'QJQ', 'WNW'];
    for (const a of alphabet) samples.push(`${a}${a}`, `M${a}`, `I${a}`, `M${a}M`, `I${a}I`);
    for (const letters of samples) {
      const layout = monogramLayout(Array.from(letters));
      expect(layout.glyphs).toHaveLength(letters.length);
      expect(layout.width).toBeLessThanOrEqual(MONOGRAM_MAX_WIDTH + 12);
      for (const glyph of layout.glyphs) {
        // Each letter's box is wider than nothing and starts drawing inside itself.
        expect(glyph.paddingLeft).toBeGreaterThan(0);
        expect(glyph.paddingLeft).toBeLessThan(glyph.width);
      }
    }
  });

  /** A placed letter's baseline: its box top plus the font's ascent. */
  const monogramBaseline = (g: { top: number; fontSize: number }, ascent: number) => g.top + ascent * g.fontSize;

  it('crosses the capital by the same share of it whatever the letters', () => {
    // The script starts the same share across the capital's ink in every
    // pair, so a narrow I and a wide M are crossed alike instead of by a
    // fixed offset, and only slightly: past the capital's middle.
    const scriptStart = (letters: string) => {
      const { glyphs } = monogramLayout(Array.from(letters));
      return glyphs[1]!.left + glyphs[1]!.paddingLeft - (glyphs[0]!.left + glyphs[0]!.paddingLeft);
    };
    expect(scriptStart('ML')).toBeGreaterThan(scriptStart('IL'));
    // Owner, 2026-12-02: "a bit of levels": the script hangs well below the capital.
    const { glyphs } = monogramLayout(['H', 'L']);
    const drop = monogramBaseline(glyphs[1]!, 0.86328125) - monogramBaseline(glyphs[0]!, 0.928);
    expect(drop).toBeGreaterThan(25);
  });

  it('steps three letters down: first capital highest, script lowest, last capital between', () => {
    const [left, script, right] = monogramLayout(['H', 'L', 'B']).glyphs;
    const capitalLine = (g: typeof left) => monogramBaseline(g!, 0.928);
    const scriptLine = monogramBaseline(script!, 0.86328125);
    expect(capitalLine(right)).toBeGreaterThan(capitalLine(left));
    expect(scriptLine).toBeGreaterThan(capitalLine(right));
  });

  it('puts a three-letter script between the capitals, over both', () => {
    for (const letters of ['HLB', 'IWI', 'MOM']) {
      const [left, script, right] = monogramLayout(Array.from(letters)).glyphs;
      const start = (g: typeof left) => g!.left + g!.paddingLeft;
      expect(start(script)).toBeGreaterThan(start(left));
      expect(start(right)).toBeGreaterThan(start(script));
      // The two capitals are the same size, and the script is smaller than them.
      expect(left!.fontSize).toBe(right!.fontSize);
      expect(script!.fontSize).toBeLessThan(left!.fontSize);
    }
  });

  it('places a script letter with a long tail by its letter, not its tail (owner, 2026-12-02: "f and j")', () => {
    // Italiana's ink right and Pinyon's ink left above the baseline, in ems.
    const capitalRight: Record<string, number> = { F: 0.468, G: 0.625, J: 0.223, P: 0.522 };
    const scriptBodyLeft: Record<string, number> = { j: -0.109, f: -0.011, y: -0.026, g: 0.003 };
    for (const letters of ['Fj', 'Gj', 'Jf', 'Py', 'Fg']) {
      const [capital, script] = monogramLayout(Array.from(letters)).glyphs;
      const start = (g: typeof capital) => g!.left + g!.paddingLeft;
      const capitalEnd = start(capital) + capitalRight[letters[0]!]! * capital!.fontSize;
      const letterStart = start(script) + scriptBodyLeft[letters[1]!]! * script!.fontSize;
      // The letter itself crosses into the capital; only its tail used to.
      expect(letterStart).toBeLessThan(capitalEnd);
    }
  });

  it('has nothing to draw with no letters', () => {
    expect(monogramLayout([])).toEqual({ width: 0, height: 0, glyphs: [] });
  });

  it('signs the About with the first word of the name that counts', () => {
    expect(signOffName('Halo Lash & Brow')).toBe('Halo');
    expect(signOffName('The Lash Room')).toBe('Lash');
    expect(signOffName('Nails, by Bea')).toBe('Nails');
    expect(signOffName('  ')).toBe('');
  });
});

describe('Monogram letters the provider types (owner, 2026-11-30)', () => {
  it('keeps only letters, at most three, in the case they were typed (owner, 2026-12-02)', () => {
    expect(cleanMonogramLetters('Ab')).toBe('Ab');
    expect(cleanMonogramLetters('a B|c')).toBe('aBc');
    expect(cleanMonogramLetters('ABCD')).toBe('ABC');
    expect(cleanMonogramLetters('9z')).toBe('z');
    expect(cleanMonogramLetters('Zoë')).toBe('Zoë');
    expect(cleanMonogramLetters(undefined)).toBe('');
  });

  it('saves them in the theme key on Monogram and reads them back', () => {
    const key = encodeThemeKey('app', undefined, undefined, undefined, 'monogram', undefined, undefined, 'Ab');
    expect(key.split('|')).toHaveLength(7);
    const parts = parseThemeKey(key);
    expect(parts.pageStyle).toBe('monogram');
    expect(parts.monogram).toBe('Ab');
    expect(getPageStyle(parts.pageStyle, parts.custom, parts.monogram).monogramLetters).toBe('Ab');
  });

  it('writes nothing extra without letters, or on any other style', () => {
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'monogram').split('|')).toHaveLength(5);
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'noir', undefined, undefined, 'AB').split('|')).toHaveLength(5);
    expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'monogram')).monogram).toBe('');
    expect(getPageStyle('monogram').monogramLetters).toBeUndefined();
    expect(getPageStyle('noir', undefined, 'AB').monogramLetters).toBeUndefined();
  });

  it('saves and reads them on Monogram Rows too', () => {
    const parts = parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'monogramRows', undefined, undefined, 'Ab'));
    expect(parts.pageStyle).toBe('monogramRows');
    expect(getPageStyle(parts.pageStyle, parts.custom, parts.monogram).monogramLetters).toBe('Ab');
  });

  it('never reads Custom\'s picks as letters', () => {
    const custom = encodeThemeKey('app', undefined, undefined, undefined, 'custom');
    expect(parseThemeKey(custom).monogram).toBe('');
  });
});

describe('Monogram Rows (owner, 2026-12-04: "another version of monogram but like backdrop with its service area")', () => {
  it('has its own top: Backdrop\'s photo on a plain page, the monogram where it fades', () => {
    const rows = getPageStyle('monogramRows');
    expect(rows.hero).toBe('monogramBackdrop');
    expect(rows.barePage).toBe(true);
    expect(heroPhotoPickLimit(rows)).toBe(1);
    for (const other of PAGE_STYLES.filter(s => s.key !== 'monogramRows')) expect(other.hero).not.toBe('monogramBackdrop');
  });

  it('keeps Monogram\'s titles, boxes, policies and sign-off, with Backdrop\'s services rows', () => {
    const rows = getPageStyle('monogramRows');
    const monogram = getPageStyle('monogram');
    for (const part of ['heading', 'cards', 'policies', 'signOff'] as const) expect(rows[part]).toBe(monogram[part]);
    expect(rows.serviceLayout).toBe(getPageStyle('backdrop').serviceLayout);
  });

  it('sets its titles in Pinyon Script, while Monogram keeps Great Vibes', () => {
    expect(getPageStyle('monogramRows').legendScriptFont).toBe('PinyonScript_400Regular');
    expect(getPageStyle('monogram').legendScriptFont).toBeUndefined();
  });
});

describe('Flourish (owner, 2026-12-01, from the stationery mockups)', () => {
  it('has its own top and swash headings, used by no other fixed style', () => {
    const flourish = getPageStyle('flourish');
    expect(flourish.hero).toBe('flourishFrames');
    expect(flourish.heading).toBe('swashScript');
    expect(flourish.cards).toBe('open');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'flourish')) {
      expect(other.hero).not.toBe('flourishFrames');
      expect(other.heading).not.toBe('swashScript');
    }
  });

  it('lets the provider pick the three photos in its frames, and keeps its own script name', () => {
    const flourish = getPageStyle('flourish');
    expect(heroPhotoPickLimit(flourish)).toBe(3);
    expect(heroUsesBrandFont(flourish)).toBe(false);
  });
});

describe('Planner (owner, 2026-12-01, from the stationery mockups)', () => {
  it('has its own top, titles, slots, checklist and dotted paper, used by no other fixed style', () => {
    const planner = getPageStyle('planner');
    const own = { hero: 'plannerCover', heading: 'plannerTab', serviceLayout: 'slots', policies: 'checklist', pagePattern: 'dotGrid' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(planner[part as keyof typeof planner]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'planner')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('carries the About on its cover and has no photos to pick', () => {
    const planner = getPageStyle('planner');
    expect(planner.aboutInHero).toBe(true);
    expect(heroPhotoPickLimit(planner)).toBe(0);
  });

  it('gives each slot its own card with an accent edge', () => {
    const surface = serviceCardSurface(getPageStyle('planner'), { card: '#FFFFFF', accent: '#D98AA6', sheet: '#FBF8F4' });
    expect(surface?.borderLeftColor).toBe('#D98AA6');
    expect(surface?.borderLeftWidth).toBe(3);
  });

  it('labels every section on the right of its title', () => {
    for (const label of Object.values(PLANNER_LABELS)) expect(label).toMatch(/^[A-Z&·\s]+$/);
  });
});

describe('Planner\'s diary tabs link to the sections (owner, 2026-12-01)', () => {
  it('asks for section links on Planner as well as the jump-bar styles', () => {
    expect(wantsSectionLinks(getPageStyle('planner'))).toBe(true);
    expect(wantsSectionLinks(getPageStyle('cover'))).toBe(getPageStyle('cover').jumpBar);
    expect(wantsSectionLinks(getPageStyle('classic'))).toBe(false);
  });
});

describe('Artist (owner, 2026-12-01, from the Acuity templates)', () => {
  it('has its own top, glowing script headings and its one ring round the content, used by no other fixed style', () => {
    const artist = getPageStyle('artist');
    expect(artist.hero).toBe('artistSpotlight');
    expect(artist.heading).toBe('artistCaps');
    expect(artist.cards).toBe('oval');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'artist')) {
      expect(other.hero).not.toBe('artistSpotlight');
      expect(other.heading).not.toBe('artistCaps');
      expect(other.cards).not.toBe('oval');
    }
  });

  it('is a veil page like Sheer, its oval opening with the About, and no photo of its own at the top', () => {
    const artist = getPageStyle('artist');
    expect(artist.veilPage).toBe(true);
    expect(artist.aboutInHero).toBe(false);
    expect(headingPair('about', 'artist')).toEqual(['Meet', 'your Artist']);
    expect(heroPhotoPickLimit(artist)).toBe(0);
    expect(heroIsDarkForStyle(artist)).toBe(true);
  });

  it('rounds every corner of the oval itself, so the sheet top corners cannot flatten it', () => {
    const oval = ovalSheetStyle();
    for (const corner of ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'] as const) {
      expect(oval[corner]).toBe(OVAL_RADIUS);
    }
  });

  it('draws the ring as a fine white line with no glass and no glow, so the photo shows through', () => {
    const oval = ovalSheetStyle();
    expect(oval.backgroundColor).toBe('transparent');
    expect(oval.borderWidth).toBe(1);
    expect(oval.borderColor).toBe('#FFFFFF');
    expect(oval.shadowOpacity).toBe(0);
  });

  it('puts the first word of the name in capitals and the rest in script', () => {
    expect(artistNameParts('Halo Lash & Brow')).toEqual({ lead: 'Halo', script: 'Lash & Brow' });
    expect(artistNameParts('  Medea ')).toEqual({ lead: 'Medea', script: '' });
  });
});

describe('Established (owner, 2026-12-01, from the Acuity templates)', () => {
  it('has its own top, script titles and checker tiles, used by no other fixed style', () => {
    const established = getPageStyle('established');
    const own = { hero: 'estStrip', heading: 'scriptLabel', policies: 'checker' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(established[part as keyof typeof established]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'established')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('lets the provider pick the three photos in its strip', () => {
    expect(heroPhotoPickLimit(getPageStyle('established'))).toBe(3);
  });

  it('gives every section a script word and a caps label', () => {
    expect(Object.keys(ESTABLISHED_WORDS).sort()).toEqual(Object.keys(ESTABLISHED_LABELS).sort());
    for (const label of Object.values(ESTABLISHED_LABELS)) expect(label).toMatch(/^[A-Z'&\s]+$/);
  });

  it('puts what they do first and where they are, town and all, in the pills', () => {
    expect(establishedPills('LASHES · BROWS', 'Hackney, London')).toEqual(['LASHES', 'HACKNEY, LONDON']);
    expect(establishedPills('', '')).toEqual(['', '']);
  });
});

describe('Chrome (owner, 2026-12-01, from the Acuity templates)', () => {
  it('has its own top and chrome-lined titles, used by no other fixed style', () => {
    const chrome = getPageStyle('chrome');
    expect(chrome.hero).toBe('chromeFrames');
    expect(chrome.heading).toBe('chromeRule');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'chrome')) {
      expect(other.hero).not.toBe('chromeFrames');
      expect(other.heading).not.toBe('chromeRule');
    }
  });

  it('keeps the About on the page, not in the top, and lets the provider pick its two polaroids', () => {
    const chrome = getPageStyle('chrome');
    expect(chrome.aboutInHero).toBe(false);
    expect(heroPhotoPickLimit(chrome)).toBe(2);
  });

  it('lights its tubes in a vivid version of the accent, even a dark or grey one', () => {
    // A deep brown keeps its hue but comes out bright and saturated.
    expect(neonHue('#4A2A20', 0.5)).toBe('#F94006');
    // A grey stays grey.
    expect(neonHue('#808080', 0.5)).toBe('#808080');
  });

  it('lights Chrome in the accent, made vivid, as it first lit up (owner, 2026-12-02)', () => {
    const rose = chromeGlow('#B76E79', true);
    const blue = chromeGlow('#3A5A8C', true);
    expect(rose.glow).toBe(neonHue('#B76E79', 0.6));
    expect(rose.glow).not.toBe(blue.glow);
    // On a pale page the tube is the colour itself.
    expect(chromeGlow('#B76E79', false).tube).toBe(neonHue('#B76E79', 0.5));
    // A grey accent stays grey rather than turning a colour.
    expect(chromeGlow('#808080', true).glow).toBe(neonHue('#808080', 0.6));
  });
});

describe('Torn Paper (owner, 2026-12-01, from the Acuity templates)', () => {
  it('has its own top, sticker titles and torn bands, used by no other fixed style', () => {
    const torn = getPageStyle('tornPaper');
    const own = { hero: 'stickerTop', heading: 'stickerCaps', cards: 'torn' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(torn[part as keyof typeof torn]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'tornPaper')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it("puts its sections on bands, like Latte, and only Cocoa's cocoa band besides", () => {
    expect(PAGE_STYLES.filter(isBanded).map(s => s.key).sort()).toEqual(['cocoa', 'latte', 'tornPaper']);
  });

  it('takes turns between the page colour, near black and a tint of the accent', () => {
    const sheet = '#F5F0EB';
    const accent = '#E25A8B';
    expect(tornBand(accent, sheet, 'about')).toBe(sheet);
    expect(tornBand(accent, sheet, 'services')).toBe('#141012');
    expect(tornBand(accent, sheet, 'policies')).not.toBe(sheet);
    expect(sectionBand(getPageStyle('tornPaper'), accent, sheet, 'services')).toBe('#141012');
    expect(new Set(Object.values(TORN_BANDS))).toEqual(new Set([0, 1, 2]));
  });

});

describe('Mercury (owner, 2026-12-01, the chrome mockups)', () => {
  it('has its own liquid-chrome top, titles and chrome Book buttons, used by no other fixed style', () => {
    const mercury = getPageStyle('mercury');
    const own = { hero: 'mercuryTop', heading: 'mercuryTitle', buttonShape: 'chrome' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(mercury[part as keyof typeof mercury]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'mercury')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('keeps the chrome the same metal everywhere: reflections run top to foot, light to dark and back', () => {
    for (const stops of Object.values(CHROME_STOPS)) {
      expect(stops[0]?.[0]).toBe(0);
      expect(stops[stops.length - 1]?.[0]).toBe(1);
      const offsets = stops.map(([o]) => o);
      expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
    }
  });
});

describe('Chrome Doll (owner, 2026-12-01, the chrome mockups)', () => {
  it('has its own script top, titles and Book pills, used by no other fixed style', () => {
    const doll = getPageStyle('chromeDoll');
    const own = { hero: 'dollTop', heading: 'dollScript', buttonShape: 'dollPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(doll[part as keyof typeof doll]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'chromeDoll')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('makes its chrome from the accent, so two accents make two chromes, and a white highlight sits in each', () => {
    const plum = dollStops('#7E3F6B');
    const brown = dollStops('#5C4033');
    expect(plum).not.toEqual(brown);
    for (const stops of [plum, brown]) {
      expect(stops.map(([o]) => o)).toEqual([0, 0.3, 0.55, 0.75, 0.9, 1]);
      expect(stops.some(([, c]) => c === '#FFFFFF')).toBe(true);
      for (const [, c] of stops) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(dollSheen('#7E3F6B')).toHaveLength(6);
  });
});

describe('Object (owner, 2026-12-01, the chrome mockups, without the blob over the name)', () => {
  it('has its own editorial top and numbered titles, used by no other fixed style', () => {
    const object = getPageStyle('object');
    const own = { hero: 'objectTop', heading: 'objectTitle' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(object[part as keyof typeof object]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'object')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('keeps the About on the page and numbers its services', () => {
    const object = getPageStyle('object');
    expect(object.aboutInHero).toBe(false);
    expect(object.numberedServices).toBe(true);
  });
});

describe('Stepped (owner, 2026-12-01, the chrome layouts, without the stepped-letter top)', () => {
  it('has its own rails, outlined numbers, staircase photos, stepped policies and block buttons, used by no other fixed style', () => {
    const stepped = getPageStyle('stepped');
    const own = { heading: 'railCaps', cards: 'rail', policies: 'steps', serviceLayout: 'stepRows', photoLayout: 'stairs', buttonShape: 'block' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(stepped[part as keyof typeof stepped]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'stepped')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('keeps a plain centred top, the name in its own condensed caps', () => {
    const stepped = getPageStyle('stepped');
    expect(stepped.hero).toBe('stacked');
    expect(stepped.heroNameFont).toMatchObject({ fontFamily: 'Anton-Regular', transform: 'uppercase' });
    expect(heroUsesBrandFont(stepped)).toBe(false);
  });

  it('sits its sections and price list straight on the page, in the page\'s ink', () => {
    const stepped = getPageStyle('stepped');
    expect(sectionsSitOnPage(stepped)).toBe(true);
    expect(serviceCardSurface(stepped, { card: '#FFFFFF', accent: '#8A6438', sheet: SHEET_BG })?.backgroundColor).toBe('transparent');
  });

  it('keeps a rail tall enough for its title, and a long title within its run', () => {
    expect(railTitleLength('SERVICES')).toBeGreaterThan(railTitleLength('ABOUT'));
    expect(railTitleLength('BEFORE YOUR APPOINTMENT WITH ME')).toBe(300);
  });
});

describe('Desktop (owner, 2026-12-01, the chrome layouts, as mocked)', () => {
  it('has its own window top, windows, file rows, chrome pills, files, dialog and grid, used by no other fixed style', () => {
    const desktop = getPageStyle('desktop');
    const own = {
      hero: 'desktopWindow', heading: 'osBar', cards: 'window', policies: 'dialog',
      serviceLayout: 'osRows', photoLayout: 'files', buttonShape: 'osPill', pagePattern: 'osGrid',
    } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(desktop[part as keyof typeof desktop]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'desktop')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
  });

  it('frames its sections in windows, as Stepped frames them on rails, and no other style does', () => {
    expect(PAGE_STYLES.filter(framesOwnSections).map(s => s.key).sort()).toEqual(['desktop', 'stepped']);
    // In a window, the content sits on their card colour, not the page.
    expect(sectionsSitOnPage(getPageStyle('desktop'))).toBe(false);
  });

  it('names its top like a program and each window like a file', () => {
    expect(desktopProgramName('Halo Lash & Brow')).toBe('halo.exe');
    expect(desktopProgramName('  ')).toBe('hello.exe');
    expect(desktopWindowTitle('services')).toBe('services.txt');
    expect(desktopWindowTitle('policies')).toBe('before you book');
    expect(desktopWindowTitle('custom', 'Aftercare Tips')).toBe('aftercare tips');
  });

  it('says Add on its service buttons, which still open the booking sheet', () => {
    expect(getPageStyle('desktop').bookLabel).toBe('Add');
  });
});

describe('Chrome names kept whole (owner, 2026-12-01: Mercury, Object and Desktop split the name)', () => {
  it('breaks a name into even lines, keeping words whole', () => {
    expect(balancedLines('halo lash & brow', 2)).toEqual(['halo lash', '& brow']);
    expect(balancedLines('glow', 2)).toEqual(['glow']);
    const three = balancedLines('the beauty room by amara', 3);
    expect(three).toHaveLength(3);
    expect(three.join(' ')).toBe('the beauty room by amara');
    expect(Math.max(...three.map(l => l.length))).toBe('the beauty'.length);
    expect(balancedLines('halo lash & brow', 1)).toEqual(['halo lash & brow']);
  });

  it('draws the whole name on Object, the second word in script, never wider than the page', () => {
    const short = objectNameLayout('Glow', 394);
    expect(short.lines).toEqual([{ text: 'GLOW', script: false }]);
    expect(short.size).toBe(168);
    const long = objectNameLayout('Halo Lash & Brow', 394);
    expect(long.lines).toEqual([
      { text: 'HALO', script: false },
      { text: 'Lash', script: true },
      { text: '& BROW', script: false },
    ]);
    for (const line of long.lines) {
      if (!line.script) expect(antonWidth(line.text) * long.size).toBeLessThanOrEqual(394);
    }
    expect(long.scriptSize).toBeGreaterThan(0);
    const twoWords = objectNameLayout('Glow Studio', 394);
    expect(twoWords.lines.map(l => l.script)).toEqual([false, true]);
    expect(twoWords.lines[1]!.text).toBe('Studio');
  });
});

describe('Removed styles (owner, 2026-12-01: Sky Badge, Exhibition, Puffy, Bento)', () => {
  it('reads a saved removed style as an unknown key, so the page falls back', () => {
    for (const key of ['skyBadge', 'exhibition', 'puffy', 'bento']) expect(isPageStyleKey(key)).toBe(false);
  });
});

describe('Sheer Floating and Sheer Boxed (owner, 2026-12-01)', () => {
  it('are Sheer on the veil with no glass and no ring round the logo', () => {
    for (const key of ['sheerFloating', 'sheerBoxed'] as const) {
      const style = getPageStyle(key);
      expect(style.hero).toBe('veil');
      expect(style.heading).toBe('sheerCaps');
      expect(style.veilPage).toBe(true);
      expect(style.bareVeil).toBe(true);
      expect(headingPair('about', key)).toEqual(['', 'About']);
    }
    expect(getPageStyle('sheer').bareVeil).toBeUndefined();
  });

  it('floats with no boxes, or puts each section in Sheer\'s fine box', () => {
    expect(getPageStyle('sheerFloating').cards).toBe('open');
    expect(getPageStyle('sheerFloating').divider).toBe('dots');
    // Its policies float too: no outlined boxes (owner, 12-01).
    expect(getPageStyle('sheerFloating').policies).toBe('gentleNotes');
    expect(getPageStyle('sheerBoxed').policies).toBe('outlined');
    expect(getPageStyle('sheerBoxed').cards).toBe('sheer');
  });
});

describe('Collage (owner, 2026-12-01, from the nikahairlab booking page)', () => {
  it('turns the service boxes black when the accent vanishes into a white page (owner, 2026-12-02)', () => {
    expect(inkRowBox('#FFFFFF', '#FFFFFF')).toBe('#000000');
    expect(inkRowBox('#F8F6F3', '#FFFFFF')).toBe('#000000');
    // A colour that shows on the page keeps its own box.
    expect(inkRowBox('#9E6A66', '#FFFFFF')).toBe('#9E6A66');
    expect(inkRowBox('#4A2C1E', '#F3EFEA')).toBe('#4A2C1E');
  });

  it('turns a grey accent\'s boxes the page\'s opposite: white on a black page, black on a white one (owner, 2026-12-10)', () => {
    // The Black set on Typeset: a black accent, lifted to a grey to show on the black page.
    expect(inkRowBox('#000000', '#000000')).toBe('#FFFFFF');
    expect(inkRowBox('#7A7A7A', '#0B0B0D')).toBe('#FFFFFF');
    expect(inkRowBox('#8C8C8C', '#FFFFFF')).toBe('#000000');
    // A colour keeps its own box on a dark page.
    expect(inkRowBox('#C0485A', '#000000')).toBe('#C0485A');
    // The Book on a white box is black with the word in white, not grey.
    expect(inkRowBookWord('#7A7A7A', '#000000', '#FFFFFF')).toBe('#FFFFFF');
  });

  it('writes Book in the box colour when the accent would vanish on the Book square', () => {
    // White accent, black box, white Book square: the word goes black.
    expect(inkRowBookWord('#FFFFFF', '#FFFFFF', '#000000')).toBe('#000000');
    // An accent that reads on the square stays the accent.
    expect(inkRowBookWord('#9E6A66', '#FFFFFF', '#9E6A66')).toBe('#9E6A66');
  });

  it('has its own top, heavy caps titles and policy columns, shared only with Typeset (Collage in type)', () => {
    const collage = getPageStyle('collage');
    expect(collage.hero).toBe('mosaicTop');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'collage')) expect(other.hero).not.toBe('mosaicTop');
    const own = { heading: 'heavyCaps', policies: 'heavyColumns', serviceLayout: 'inkRows' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(collage[part as keyof typeof collage]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'collage' && s.key !== 'typeset')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(collage.pairedHoursContact).toBe(true);
    expect(collage.tallPortrait).toBe(true);
  });

  it('lets the provider pick the four photos in its mosaic', () => {
    expect(heroPhotoPickLimit(getPageStyle('collage'))).toBe(4);
  });

  it('tiles four photos as the mosaic and fewer side by side, always filling the top', () => {
    const four = collageTiles(4);
    expect(four).toHaveLength(4);
    // Two small on the left stacked, two tall beside them, edge to edge.
    expect(four[0]).toMatchObject({ left: 0, top: 0, height: 0.5 });
    expect(four[3]).toMatchObject({ left: 0, top: 0.5, height: 0.5 });
    expect(four[1]!.height).toBe(1);
    expect(four[2]!.left + four[2]!.width).toBeCloseTo(1);
    expect(collageTiles(2).map(t => t.width)).toEqual([0.5, 0.5]);
    expect(collageTiles(1)).toEqual([{ left: 0, top: 0, width: 1, height: 1 }]);
  });

  it('writes what they do and where they are under the name, without "in" (owner, 12-01)', () => {
    expect(collageTagline('Lashes & brows', 'Hackney, East London')).toBe('Lashes & brows  ·  Hackney, East London');
    expect(collageTagline('Lashes & brows', '')).toBe('Lashes & brows');
    expect(collageTagline('', 'Hackney')).toBe('Hackney');
  });

  it('folds neighbouring days with the same hours into one line', () => {
    const day = (dayOfWeek: number, label: string, hours: string | null) => ({ dayOfWeek, label, isOpen: hours != null, hours });
    expect(groupOpeningHours([
      day(1, 'Monday', null),
      day(2, 'Tuesday', '10:00am - 7:00pm'),
      day(3, 'Wednesday', '10:00am - 7:00pm'),
      day(4, 'Thursday', '10:00am - 7:00pm'),
      day(5, 'Friday', '10:00am - 7:00pm'),
      day(6, 'Saturday', '9:00am - 4:00pm'),
      day(0, 'Sunday', null),
    ])).toEqual([
      { label: 'Monday', isOpen: false, hours: null },
      { label: 'Tuesday – Friday', isOpen: true, hours: '10:00am - 7:00pm' },
      { label: 'Saturday', isOpen: true, hours: '9:00am - 4:00pm' },
      { label: 'Sunday', isOpen: false, hours: null },
    ]);
  });
});

describe('Velvet (owner, 2026-12-01, after the bylaideldn booking page)', () => {
  it('draws the curtain on a pale page in its own colour, with no bright white stripes (user, 12-04)', () => {
    const pale = curtainColours('#F2D4DE');
    const alphaOf = (c: string) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(c)?.[1] ?? 1);
    for (const c of pale.filter(c => c.startsWith('rgba(255,255,255'))) expect(alphaOf(c)).toBeLessThanOrEqual(0.3);
    // The folds are a deeper pink, not the brown every pale page used to get.
    expect(pale.some(c => c !== 'rgba(0,0,0,0)' && !c.startsWith('rgba(255') && !c.startsWith('rgba(90,60,40'))).toBe(true);
    expect(curtainColours('#1A1512')).toContain('rgba(0,0,0,0.22)');
  });

  it('has its own top, pill titles and metal Book buttons', () => {
    const velvet = getPageStyle('velvet');
    expect(velvet.hero).toBe('velvetCurtain');
    expect(velvet.heading).toBe('velvetTab');
    expect(velvet.cards).toBe('velvetTab');
    expect(velvet.buttonShape).toBe('metalPill');
    expect(velvet.metalRows).toBe(true);
    for (const other of PAGE_STYLES.filter(s => s.key !== 'velvet')) {
      expect(other.hero).not.toBe('velvetCurtain');
      expect(other.heading).not.toBe('velvetTab');
    }
    for (const other of PAGE_STYLES.filter(s => s.key !== 'velvet' && s.key !== 'serenade')) {
      expect(other.cards).not.toBe('velvetTab');
      expect(other.metalRows).toBeUndefined();
    }
    for (const other of PAGE_STYLES.filter(s => s.key !== 'velvet')) expect(other.buttonShape).not.toBe('metalPill');
  });

  it('runs its curtain behind the whole page, with no pattern on the content area', () => {
    const velvet = getPageStyle('velvet');
    expect(velvet.curtainPage).toBe(true);
    expect(velvet.pagePattern).toBeUndefined();
    for (const other of PAGE_STYLES.filter(s => s.key !== 'velvet')) {
      expect(other.curtainPage).toBeUndefined();
    }
  });

  it('fits each line of the name by its own letters, so a line of capitals is not cut off', () => {
    // Shared out by letter count, "BKN" got 3/10 of "BKN Studio"'s width and ran off the edge.
    const name = velvetLineWidth('BKN Studio');
    expect(velvetLineWidth('BKN')).toBeGreaterThan(name * 0.45);
    expect(velvetLineWidth('Studio')).toBeLessThan(velvetLineWidth('BKN'));
  });

  it('works its metal out from the accent, with ink that reads on it', () => {
    expect(velvetMetal('#B76E79')).not.toEqual(velvetMetal('#8A9096'));
    expect(velvetMetal('#B76E79')).toHaveLength(5);
    expect(['#FFF8EC', '#2A1C13']).toContain(velvetMetalInk('#5C4033'));
  });
});

describe('Crossover (owner, 2026-12-01, from the bbukkstheebrand booking page)', () => {
  it('has its own top, crossing titles and icon policies, used by no other fixed style', () => {
    const crossover = getPageStyle('crossover');
    const own = { hero: 'crossoverTop', heading: 'crossCaps', policies: 'iconPairs' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(crossover[part as keyof typeof crossover]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'crossover')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    // Its hours and contact sit side by side (in outlined boxes), its About is spaced and signed.
    expect(crossover.pairedHoursContact).toBe(true);
    expect(crossover.spacedAbout).toBe(true);
    expect(crossover.signOff).toBe(true);
    expect(crossover.buttonShape).toBe('glowPill');
  });

  it('lets the provider pick the two photos in its circles', () => {
    expect(heroPhotoPickLimit(getPageStyle('crossover'))).toBe(2);
  });

  it('gives every section two words, capitals then a handwritten word', () => {
    expect(CROSSOVER_WORDS.policies).toEqual(['BOOKING', 'Policies']);
    expect(CROSSOVER_WORDS.hours).toEqual(['BUSINESS', 'Hours']);
    for (const [caps, script] of Object.values(CROSSOVER_WORDS)) {
      expect(caps).toBe(caps.toUpperCase());
      expect(script.length).toBeGreaterThan(0);
    }
  });

  it('splits a Custom section\'s own name, the last word handwritten', () => {
    expect(crossoverWords('custom', 'Before your appointment')).toEqual(['BEFORE YOUR', 'Appointment']);
    expect(crossoverWords('custom', 'Aftercare')).toEqual(['', 'Aftercare']);
    expect(crossoverWords('faq', null)).toEqual(['YOUR', 'Questions']);
  });
});

describe("Chrome Doll's script keeps its tails (owner, 2026-12-02: y and j cut off)", () => {
  it('leaves more room under the baseline than Parisienne’s 0.45 descenders', () => {
    expect(PARISIENNE_DESCENT).toBeGreaterThan(0.45);
  });
});

describe('Typeset and Serenade: no content area, straight to the point (owner, 2026-12-02)', () => {
  it('are the only styles with no content area, each opening on one line with the name', () => {
    // Spotlight (2026-12-04) has no content area either: its satin runs down the whole page. Outline (12-08) neither: owner, "I don't want content area backdrop".
    expect(PAGE_STYLES.filter(s => s.barePage).map(s => s.key)).toEqual(['monogramRows', 'typeset', 'serenade', 'spotlight', 'backdrop', 'letterhead', 'outline', 'statement', 'glam', 'haze', 'bentoBox', 'arc', 'blur', 'signpost', 'maison', 'tonal', 'mosaic', 'bulletin', 'blush', 'glaze', 'zebra', 'afterDark', 'plush', 'reel']);
    expect(PAGE_STYLES.filter(s => s.hero === 'nameLine').map(s => s.key)).toEqual(['typeset', 'serenade']);
    for (const key of ['typeset', 'serenade']) {
      const style = getPageStyle(key);
      expect(heroPhotoPickLimit(style)).toBe(0);
      // The stars and the rest sit in a row under the name, in the page's ink, not on a card.
      expect(detailsSideBySide(style)).toBe(true);
      expect(detailsSitOnCard(style)).toBe(false);
    }
  });

  it('gives Typeset Collage\'s sections', () => {
    const typeset = getPageStyle('typeset');
    const collage = getPageStyle('collage');
    for (const part of ['heading', 'cards', 'policies', 'serviceLayout', 'buttonShape', 'pairedHoursContact', 'tallPortrait', 'nameFontPickable'] as const) {
      expect(typeset[part]).toBe(collage[part]);
    }
  });

  it('gives Serenade script titles, Duet\'s policies, and a plain page with open services', () => {
    const serenade = getPageStyle('serenade');
    const duet = getPageStyle('duet');
    const velvet = getPageStyle('velvet');
    expect(serenade.heading).toBe('scriptTab');
    for (const other of PAGE_STYLES.filter(s => s.key !== 'serenade')) expect(other.heading).not.toBe('scriptTab');
    expect(serenade.policies).toBe(duet.policies);
    expect(serenade.logo).toBe(duet.logo);
    for (const part of ['cards', 'metalRows'] as const) {
      expect(serenade[part]).toBe(velvet[part]);
    }
    expect(serenade.curtainPage).toBeUndefined();
    expect(serenade.buttonShape).toBeUndefined();
    expect(boxesServices(serenade)).toBe(false);
  });

  it('colours both whole pages from the background choice, independent of the content-area colour', () => {
    for (const style of ['typeset', 'serenade'] as const) {
      const provider = (background: string, contentArea: string) => ({
        ...samplePageProvider(style),
        profileTheme: encodeThemeKey('app', contentArea, undefined, undefined, style),
        gradient: [background, contentArea],
        hasCustomGradient: true,
        backgroundImage: null,
      });
      const pale = buildProviderPagePalette(provider('#FAF7F2', '#1A1513') as never);
      expect(pale.OP.bg).toBe('#FAF7F2');
      expect(pale.heroText).toBe('#26201E');
      const dark = buildProviderPagePalette(provider('#1A1513', '#FAF7F2') as never);
      expect(dark.OP.bg).toBe('#1A1513');
      expect(dark.heroText).toBe('#FFFFFF');
    }
  });
});

describe('Typeset with Serenade\'s script titles (owner, 2026-12-02)', () => {
  it('saves the choice in the theme key on Typeset only, and reads it back', () => {
    const key = encodeThemeKey('app', undefined, undefined, undefined, 'typeset', undefined, undefined, undefined, true);
    expect(key.split('|')[6]).toBe('script');
    expect(parseThemeKey(key).styleExtra).toBe(true);
    expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'typeset')).styleExtra).toBe(false);
    // Any other style ignores it, and Monogram's letters are never read as it.
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'collage', undefined, undefined, undefined, true)).not.toContain('script');
    expect(parseThemeKey(`app|${SHEET_BG}|blend|rounded|monogram|melt|script`).styleExtra).toBe(false);
  });

  it('swaps Typeset\'s heavy caps for Serenade\'s script pill and leaves the rest of the page as it was', () => {
    const plain = getPageStyle('typeset');
    const script = getPageStyle('typeset', undefined, undefined, true);
    expect(plain.heading).toBe('heavyCaps');
    expect(script.heading).toBe(getPageStyle('serenade').heading);
    expect({ ...script, heading: plain.heading }).toEqual(plain);
    // Other styles keep their own titles whatever is passed.
    expect(getPageStyle('collage', undefined, undefined, true).heading).toBe('heavyCaps');
  });

  it('reaches the page through the palette', () => {
    const provider = { ...samplePageProvider('typeset'), profileTheme: encodeThemeKey('app', undefined, undefined, undefined, 'typeset', undefined, undefined, undefined, true) };
    expect(buildProviderPagePalette(provider as never).pageStyle.heading).toBe('scriptTab');
  });
});

describe('Headline (owner, 2026-12-04, from the "POV: I designed your booking site" videos)', () => {
  it('has its own top, titles and service rows, used by no other fixed style', () => {
    const headline = getPageStyle('headline');
    const own = { hero: 'headlineTop', heading: 'headlineCaps', serviceLayout: 'headlineTable' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(headline[part as keyof typeof headline]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'headline')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    // Its About is in the top.
    expect(headline.aboutInHero).toBe(true);
  });

  it('lets the provider pick the four photos that drift along its top', () => {
    expect(heroPhotoPickLimit(getPageStyle('headline'))).toBe(4);
  });

  it('writes all but the last word in script, the last in capitals with a full stop', () => {
    expect(headlineName("Stacy's Nails")).toEqual({ script: "Stacy's", caps: 'NAILS.' });
    expect(headlineName('Halo Lash & Brow')).toEqual({ script: 'Halo Lash &', caps: 'BROW.' });
    expect(headlineName('Halo')).toEqual({ script: '', caps: 'HALO.' });
    // No double full stop on a name that already ends in one.
    expect(headlineName('Lashes by Jo.')).toEqual({ script: 'Lashes by', caps: 'JO.' });
  });

  it('sizes the capitals to the page and keeps the script smaller', () => {
    const { capsSize, scriptSize } = headlineSizes("Stacy's Nails", 354);
    expect(capsSize * antonWidth('NAILS.')).toBeLessThanOrEqual(354);
    expect(scriptSize).toBeLessThan(capsSize);
    // A long last word shrinks rather than running off.
    const long = headlineSizes('Studio Extensions', 354);
    expect(long.capsSize * antonWidth('EXTENSIONS.')).toBeLessThanOrEqual(354);
    expect(headlineSizes('Halo', 354).scriptSize).toBe(0);
  });

  it('draws the pen line big, but never wider than the page (user, 12-04)', () => {
    // A short script part is drawn large, well past the old 84pt ceiling's share.
    expect(headlineSizes("Stacy's Nails", 354).scriptSize).toBeGreaterThanOrEqual(100);
    // A long one fits the width at the widest measured letters (0.365 of the size).
    const long = headlineSizes('Halo Lash & Brow', 354);
    expect(long.scriptSize * 'Halo Lash &'.length * 0.365).toBeLessThanOrEqual(354 * 0.99 - 12);
  });

  it('keeps the section pen readable over the black capitals it crosses (user, 12-04)', () => {
    // A black accent on a pale page would be black on black.
    const pen = headlinePenColour('#111111', '#F4F0EB', '#1C1A18');
    expect(contrastRatio(pen, '#1C1A18')).toBeGreaterThanOrEqual(2.5);
    // An accent that already reads on both is kept.
    expect(headlinePenColour('#C2185B', '#F4F0EB', '#1C1A18')).toBe('#C2185B');
  });

  it('writes a pen word across every section title but a Custom one', () => {
    for (const [section, word] of Object.entries(HEADLINE_SCRIPT_WORDS)) {
      if (section === 'custom') expect(word).toBe('');
      else expect(word.length).toBeGreaterThan(0);
    }
  });

  it('says what they do by appointment, and where', () => {
    expect(headlineEyebrow('NAILS', 'Hackney, London')).toBe('NAILS BY APPOINTMENT · HACKNEY, LONDON');
    expect(headlineEyebrow('LASHES · BROWS', '')).toBe('LASHES & BROWS BY APPOINTMENT');
    expect(headlineEyebrow('', 'Hackney')).toBe('BY APPOINTMENT · HACKNEY');
  });

  it('sets every title in capitals with one full stop', () => {
    expect(headlineTitle('Services')).toBe('SERVICES.');
    expect(headlineTitle('Before you come.')).toBe('BEFORE YOU COME.');
  });
});

describe('Spotlight (owner, 2026-12-04, from the Stella\'s booking site in the same videos)', () => {
  it('has its own top, titles, menu and Work rail, used by no other fixed style', () => {
    const spotlight = getPageStyle('spotlight');
    const own = { hero: 'spotlightTop', heading: 'spotlightScript', serviceLayout: 'satinMenu', photoLayout: 'spotlightRail' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(spotlight[part as keyof typeof spotlight]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'spotlight')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    // Satin down the whole page, with no content area over it.
    expect(spotlight.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.satinPage).map(s => s.key)).toEqual(['spotlight']);
    expect(spotlight.aboutInHero).toBe(true);
  });

  it('lets the provider pick the photo that lights its top', () => {
    expect(heroPhotoPickLimit(getPageStyle('spotlight'))).toBe(1);
  });

  it('writes the first word in script over the rest in capitals', () => {
    expect(spotlightName("Stella's Nails")).toEqual({ script: "Stella's", caps: 'NAILS' });
    expect(spotlightName('Halo Lash & Brow')).toEqual({ script: 'Halo', caps: 'LASH & BROW' });
    expect(spotlightName('Halo')).toEqual({ script: '', caps: 'HALO' });
  });

  it('sizes the capitals to fit, on two lines when they are long', () => {
    expect(spotlightCapsSize('NAILS', 354)).toBe(66);
    const long = spotlightCapsSize('LASH & BROW STUDIO', 354);
    expect(long).toBeGreaterThanOrEqual(30);
    expect(long * 'BROW STUDIO'.length * 0.7).toBeLessThanOrEqual(354);
  });

  it('gives every section a script word over capitals, a Custom section its own name', () => {
    expect(SPOTLIGHT_WORDS.services).toEqual(['the', 'MENU']);
    for (const words of Object.values(SPOTLIGHT_WORDS)) if (words) expect(words[1]).toBe(words[1].toUpperCase());
    // The reviews read on their own, untitled; a Custom section still gets its name.
    expect(spotlightWords('reviews', null)).toBeNull();
    expect(spotlightWords('custom', 'Before you come')).toEqual(['', 'BEFORE YOU COME']);
  });

  it('counts the rail and shows a photo\'s own price', () => {
    expect(spotlightCount(1, 12)).toBe('02 / 12');
    expect(spotlightCount(20, 12)).toBe('12 / 12');
    expect(spotlightPrice(110)).toBe('£110');
    expect(spotlightPrice(52.5)).toBe('£52.50');
    expect(spotlightPrice(null)).toBe('');
    expect(spotlightPrice(0)).toBe('');
  });
});

describe('Backdrop (owner, 2026-12-04, from "Nails by Nara" in the same videos)', () => {
  it('has its own top, titles and services rows, used by no other fixed style', () => {
    const backdrop = getPageStyle('backdrop');
    const own = { hero: 'backdropTop', heading: 'backdropRule', serviceLayout: 'backdropRows' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(backdrop[part as keyof typeof backdrop]).toBe(value);
      // Monogram Rows borrows Backdrop's rows on purpose (owner, 2026-12-04).
      for (const other of PAGE_STYLES.filter(s => s.key !== 'backdrop' && !(s.key === 'monogramRows' && part === 'serviceLayout'))) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    // A plain page the photo melts into: no content area, no satin.
    expect(backdrop.barePage).toBe(true);
    expect(backdrop.satinPage).toBeFalsy();
    expect(heroPhotoPickLimit(backdrop)).toBe(1);
  });

  it('sets the name on two lines with a small joining word beside the second', () => {
    expect(backdropName('Nails by Nara')).toEqual({ first: 'NAILS', joiner: 'BY', second: 'NARA' });
    expect(backdropName('Halo Lash & Brow')).toEqual({ first: 'HALO LASH', joiner: '&', second: 'BROW' });
    // No joining word: the last word is the second line.
    expect(backdropName('Studio Kemi')).toEqual({ first: 'STUDIO', joiner: '', second: 'KEMI' });
    expect(backdropName('Halo')).toEqual({ first: 'HALO', joiner: '', second: '' });
    // A joining word at either end isn't one.
    expect(backdropName('The Lash Room')).toEqual({ first: 'THE LASH', joiner: '', second: 'ROOM' });
  });

  it('fits the longer line to the page, between its smallest and largest size', () => {
    expect(backdropNameSize('Nails by Nara', 358)).toBe(64);
    const long = backdropNameSize('Extensions Atelier by Abigail', 358);
    expect(long).toBeGreaterThanOrEqual(30);
    expect(long).toBeLessThan(64);
  });

  it("splits the chosen group's services into up to four even rows, two or more a row", () => {
    const sizes = (n: number) => backdropRowSplit(Array.from({ length: n }, (_, i) => i)).map(r => r.length);
    expect(sizes(0)).toEqual([]);
    expect(sizes(1)).toEqual([1]);
    expect(sizes(2)).toEqual([2]);
    expect(sizes(5)).toEqual([2, 2, 1]);
    expect(sizes(10)).toEqual([3, 3, 2, 2]);
    expect(sizes(20)).toEqual([5, 5, 5, 5]);
    // In order, nothing dropped.
    expect(backdropRowSplit([1, 2, 3, 4, 5]).flat()).toEqual([1, 2, 3, 4, 5]);
  });

  it('says what they do and where on one line', () => {
    expect(backdropTagLine('Nail artistry', 'Hackney, London')).toBe('NAIL ARTISTRY · HACKNEY, LONDON');
    expect(backdropTagLine('', 'Peckham')).toBe('PECKHAM');
    expect(backdropTagLine('Lashes', '')).toBe('LASHES');
  });
});

describe('Letterhead (owner, 2026-12-04: "d should be a different branding template", Gallery sections)', () => {
  it('has its own top, titles and services tiles, used by no other fixed style', () => {
    const letterhead = getPageStyle('letterhead');
    const own = { hero: 'letterhead', heading: 'galleryBand', serviceLayout: 'galleryTiles' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(letterhead[part as keyof typeof letterhead]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'letterhead')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(letterhead.barePage).toBe(true);
    expect(heroPhotoPickLimit(letterhead)).toBe(0);
    expect(letterhead.custom).toMatchObject({ headingFont: 'GildaDisplay-Regular', textFont: 'HankenGrotesk-Medium' });
  });

  it('draws the monogram from the letters they type, as both Monogram styles do', () => {
    const parts = parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'letterhead', undefined, undefined, 'Ab'));
    expect(getPageStyle(parts.pageStyle, parts.custom, parts.monogram).monogramLetters).toBe('Ab');
  });

  it('sizes the name to fit beside the mark, within its limits', () => {
    const wide = letterheadNameSize('Halo Lash & Brow', 390, 0.8);
    expect(wide).toBeGreaterThanOrEqual(22);
    expect(wide).toBeLessThanOrEqual(46);
    // A longer line, or a wider mark, makes the name smaller.
    expect(letterheadNameSize('Halo Lash Extensions & Brow', 390, 0.8)).toBeLessThan(wide);
    expect(letterheadNameSize('Halo Lash & Brow', 390, 1.4)).toBeLessThan(wide);
  });

  it('scales the mark as one, every letter by the same amount', () => {
    const full = monogramLayout(['H', 'l']);
    const half = scaleMonogramLayout(full, 0.5);
    expect(half.width).toBeCloseTo(full.width / 2);
    expect(half.glyphs[1]!.left).toBeCloseTo(full.glyphs[1]!.left / 2);
    expect(half.glyphs[0]!.fontSize).toBeCloseTo(full.glyphs[0]!.fontSize / 2);
  });
});

describe('Outline (owner, 2026-12-08: the lash artist booking site)', () => {
  it('saves the selfie sign-off on any style as its own tenth part, and reads it back', () => {
    const on = (style: Parameters<typeof encodeThemeKey>[4]) =>
      encodeThemeKey('app', undefined, undefined, undefined, style, undefined, undefined, undefined, false, undefined, null, true);
    for (const style of ['classic', 'latte', 'outline', 'monogram'] as const) {
      expect(on(style).split('|')[9]).toBe('selfies');
      expect(parseThemeKey(on(style)).selfies).toBe(true);
      expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, style)).selfies).toBe(false);
    }
  });

  it('keeps every other part as it was when the sign-off is on', () => {
    const key = encodeThemeKey('app', '#222222', undefined, undefined, 'typeset', 'story', undefined, undefined, true, 'lava', 'asWritten', true);
    const parts = parseThemeKey(key);
    expect(parts).toEqual(expect.objectContaining({ sheet: '#222222', pageStyle: 'typeset', policyLook: 'story', styleExtra: true, motion: 'lava', nameCase: 'asWritten', selfies: true }));
    // Off, the key is exactly what it was before the sign-off existed.
    expect(encodeThemeKey('app', '#222222', undefined, undefined, 'typeset', 'story', undefined, undefined, true)).toBe(`app|#222222|blend|rounded|typeset|story|script`);
  });

  it('keeps the name\'s lettering in the ninth part whether or not the sign-off is on', () => {
    const both = parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'classic', undefined, undefined, undefined, false, undefined, 'lower', true));
    expect(both).toEqual(expect.objectContaining({ nameCase: 'lower', selfies: true }));
    const signOffOnly = encodeThemeKey('app', undefined, undefined, undefined, 'classic', undefined, undefined, undefined, false, undefined, null, true);
    expect(parseThemeKey(signOffOnly).nameCase).toBeNull();
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'classic', undefined, undefined, undefined, false, undefined, 'lower')).not.toContain('selfies');
  });

  it('still reads an Outline page saved with the sign-off before it went to every style', () => {
    const parts = parseThemeKey(`app|${SHEET_BG}|blend|rounded|outline|melt|selfies`);
    expect(parts.selfies).toBe(true);
    expect(parts.styleExtra).toBe(false);
    expect(parseThemeKey(`app|${SHEET_BG}|blend|rounded|typeset|melt|selfies`).selfies).toBe(false);
  });

  it('shows the sign-off on any style only when it is switched on', () => {
    for (const key of ['classic', 'latte', 'outline', 'typeset']) {
      expect(getPageStyle(key).selfieSignOff).toBeFalsy();
      expect(getPageStyle(key, undefined, undefined, false, null, true).selfieSignOff).toBe(true);
    }
    // Typeset's own extra is its script titles, never the sign-off.
    expect(getPageStyle('typeset', undefined, undefined, true).selfieSignOff).toBeFalsy();
    expect(getPageStyle('outline', undefined, undefined, true).selfieSignOff).toBeFalsy();
  });

  it('has no content area: the sections sit on the page\'s own colour', () => {
    expect(getPageStyle('outline').barePage).toBe(true);
  });

  it('is built from fine frames, tabbed titles, a row of policy circles and its own glowing top', () => {
    const outline = getPageStyle('outline');
    expect(outline).toMatchObject({
      heading: 'tabPair', cards: 'outline', policies: 'circleRow', hero: 'glowWelcome',
      framedHoursContact: true, shortLineBoxes: true, aboutInHero: false, separateAboutAndPolicies: true,
    });
    expect(PAGE_STYLES.filter(s => s.heading === 'tabPair').map(s => s.key)).toEqual(['outline']);
    expect(PAGE_STYLES.filter(s => s.hero === 'glowWelcome').map(s => s.key)).toEqual(['outline']);
  });
});
