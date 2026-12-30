// Business-name font choices for the provider Branding screen. Each key is
// stored in providers.brand_font. These fonts apply only to the provider's
// display name, never to body text or app chrome.
//
// Every fontFamily here must be loaded in App.tsx's useFonts, or the name
// silently falls back to the system font.

export type FontCollectionKey = 'editorial' | 'signature' | 'modern' | 'statement' | 'soft' | 'classics';

/** The picker shows the fonts in these groups, in this order. The five named
 *  collections hold the owner's picks from 2026-11-03
 *  (https://claude.ai/artifact/Fo89nJmKeBoM69qD2mVCL9); Classics holds the
 *  fonts that were here before them. */
export const FONT_COLLECTIONS: { key: FontCollectionKey; name: string; description: string }[] = [
  { key: 'editorial', name: 'Editorial', get description() { return tr('providerProfile.ui.magazineCoverSerifs'); } },
  { key: 'signature', name: 'Signature', get description() { return tr('providerProfile.ui.handwrittenScripts'); } },
  { key: 'modern',    name: 'Modern',    get description() { return tr('providerProfile.ui.cleanSansSerifsWithATwist'); } },
  { key: 'statement', name: 'Statement', get description() { return tr('providerProfile.ui.artDecoAndPosterFaces'); } },
  { key: 'soft',      name: 'Soft',      get description() { return tr('providerProfile.ui.roundedAndFriendly'); } },
  { key: 'classics',  name: 'Classics',  get description() { return tr('providerProfile.ui.theOriginalCervicedFonts'); } },
];

/** The fonts a link-only provider can pick: Classic, Chunky & Rounded,
 *  Smooth & Rounded and Bakbak (owner's call, 2026-11-03). The rest show
 *  locked. See LINK_ONLY_THEMES in providerThemes.ts. */
export const LINK_ONLY_FONTS: readonly string[] = ['default', 'baloo-2', 'varela-round', 'bakbak'];

import type { TranslationKey } from '../i18n/types';
import { tr } from '../i18n/translate';

export interface ProviderFontOption {
  key: string;
  name: string;
  fontFamily: string;
  collection: FontCollectionKey;
  /** Thin scripts read much smaller than a serif at the same point size, so
   *  they're drawn this much larger wherever the name is shown big. */
  sizeScale?: number;
  /** Line height as a multiple of the font size for the business name. Scripts
   *  loop high above the line (f, k, l), and a tighter line crops those tops. */
  nameLineRatio?: number;
}

export const DEFAULT_PROVIDER_FONT = 'default';

export const PROVIDER_FONTS: ProviderFontOption[] = [
  { key: 'playfair-display', name: 'Playfair Display', fontFamily: 'PlayfairDisplay_700Bold', collection: 'editorial' },
  { key: 'italiana',         name: 'Italiana',         fontFamily: 'Italiana_400Regular',     collection: 'editorial' },
  { key: 'great-vibes',      name: 'Great Vibes',      fontFamily: 'GreatVibes_400Regular',   collection: 'signature', sizeScale: 1.2, nameLineRatio: 1.7 },
  { key: 'pinyon-script',    name: 'Pinyon Script',    fontFamily: 'PinyonScript_400Regular', collection: 'signature', sizeScale: 1.2, nameLineRatio: 1.7 },
  { key: 'sacramento',       name: 'Sacramento',       fontFamily: 'Sacramento_400Regular',   collection: 'signature', sizeScale: 1.3, nameLineRatio: 1.7 },
  { key: 'syne',             name: 'Syne',             fontFamily: 'Syne_700Bold',            collection: 'modern' },
  { key: 'josefin-sans',     name: 'Josefin Sans',     fontFamily: 'JosefinSans_600SemiBold', collection: 'modern' },
  { key: 'tenor-sans',       name: 'Tenor Sans',       fontFamily: 'TenorSans_400Regular',    collection: 'modern' },
  { key: 'poiret-one',       name: 'Poiret One',       fontFamily: 'PoiretOne_400Regular',    collection: 'statement' },
  { key: 'limelight',        name: 'Limelight',        fontFamily: 'Limelight_400Regular',    collection: 'statement' },
  { key: 'shrikhand',        name: 'Shrikhand',        fontFamily: 'Shrikhand_400Regular',    collection: 'statement', nameLineRatio: 1.5 },
  { key: 'bebas-neue',       name: 'Bebas Neue',       fontFamily: 'BebasNeue_400Regular',    collection: 'statement' },
  { key: 'fredoka',          name: 'Fredoka',          fontFamily: 'Fredoka_600SemiBold',     collection: 'soft' },
  { key: 'comfortaa',        name: 'Comfortaa',        fontFamily: 'Comfortaa_700Bold',       collection: 'soft' },
  { key: 'pacifico',         name: 'Pacifico',         fontFamily: 'Pacifico_400Regular',     collection: 'soft', nameLineRatio: 1.6 },
  // 2026-12-01, from the owner's Acuity templates.
  { key: 'bodoni-moda',      name: 'Bodoni',           fontFamily: 'BodoniModa-Regular',      collection: 'editorial' },
  { key: 'cormorant',        name: 'Cormorant',        fontFamily: 'CormorantGaramond-Light', collection: 'editorial', sizeScale: 1.1 },
  { key: 'cormorant-italic', name: 'Cormorant Italic', fontFamily: 'CormorantGaramond-MediumItalic', collection: 'editorial', sizeScale: 1.05 },
  { key: 'allura',           name: 'Allura',           fontFamily: 'Allura-Regular',          collection: 'signature', sizeScale: 1.25, nameLineRatio: 1.7 },
  { key: 'parisienne',       name: 'Parisienne',       fontFamily: 'Parisienne-Regular',      collection: 'signature', sizeScale: 1.1, nameLineRatio: 1.7 },
  { key: 'bricolage',        name: 'Bricolage',        fontFamily: 'BricolageGrotesque-ExtraBold', collection: 'modern', sizeScale: 0.95 },
  // 2026-12-11: the heavy capitals Typeset and Collage use for their titles, so a
  // provider can letter their name in it anywhere (owner: "is that a font if not add it").
  { key: 'archivo',          name: 'Archivo',          fontFamily: 'Archivo-ExtraBold',       collection: 'modern', sizeScale: 0.95 },
  // 2026-12-20, the owner's picks for a script with big looping capitals.
  { key: 'ballet',           name: 'Ballet',           fontFamily: 'Ballet-Regular',          collection: 'signature', sizeScale: 1.15, nameLineRatio: 1.9 },
  { key: 'mea-culpa',        name: 'Mea Culpa',        fontFamily: 'MeaCulpa-Regular',        collection: 'signature', sizeScale: 1.3, nameLineRatio: 1.7 },
  // 2026-12-29, the owner's picks from a round of fonts unlike the rest:
  // curled ironwork, a fat glossy serif and an ultra-wide display (all OFL;
  // Moirai One cut to its Latin letters, Kalnia a static Bold instance).
  // Asset runs nearly twice as wide as Bungee, so it's drawn at 0.55.
  { key: 'moirai-one',       name: 'Moirai One',       fontFamily: 'MoiraiOne-Regular',       collection: 'statement' },
  { key: 'kalnia',           name: 'Kalnia',           fontFamily: 'Kalnia-Bold',             collection: 'editorial' },
  { key: 'asset',            name: 'Asset',            fontFamily: 'Asset-Regular',           collection: 'statement', sizeScale: 0.55 },
  // 2026-12-29, the owner's second set from the same rounds (all OFL; Splash
  // and Hurricane cut to their Latin letters, Codystar as published).
  { key: 'gajraj-one',       name: 'Gajraj One',       fontFamily: 'GajrajOne-Regular',       collection: 'statement' },
  { key: 'bruno-ace-sc',     name: 'Bruno Ace',        fontFamily: 'BrunoAceSC-Regular',      collection: 'modern', sizeScale: 0.95 },
  { key: 'codystar',         name: 'Codystar',         fontFamily: 'Codystar-Regular',        collection: 'statement' },
  { key: 'hurricane',        name: 'Hurricane',        fontFamily: 'Hurricane-Regular',       collection: 'signature', sizeScale: 1.25, nameLineRatio: 1.7 },
  { key: 'splash',           name: 'Splash',           fontFamily: 'Splash-Regular',          collection: 'signature', nameLineRatio: 1.7 },
  { key: 'lavishly-yours',   name: 'Lavishly Yours',   fontFamily: 'LavishlyYours-Regular',   collection: 'signature', sizeScale: 1.25, nameLineRatio: 1.7 },
  // 2026-12-30, the rest of the owner's picks from those rounds: C3, C17, E4,
  // E14 and E15 (all OFL).
  { key: 'cherry-bomb-one',  name: 'Cherry Bomb',      fontFamily: 'CherryBombOne-Regular',   collection: 'soft' },
  { key: 'climate-crisis',   name: 'Climate Crisis',   fontFamily: 'ClimateCrisis-Regular',   collection: 'statement' },
  { key: 'hachi-maru-pop',   name: 'Hachi Maru Pop',   fontFamily: 'HachiMaruPop-Regular',    collection: 'soft' },
  { key: 'fraunces-soft',    name: 'Fraunces',         fontFamily: 'Fraunces-SoftWonkBlack',  collection: 'editorial' },
  { key: 'sour-gummy',       name: 'Sour Gummy',       fontFamily: 'SourGummy-ExtraBold',     collection: 'soft' },
  { key: 'default', name: 'Classic', fontFamily: 'Prata-Regular', collection: 'classics' },
  { key: 'lobster', name: 'Rounded Script', fontFamily: 'Lobster_400Regular', collection: 'classics', nameLineRatio: 1.55 },
  { key: 'dancing-script', name: 'Elegant Script', fontFamily: 'DancingScript_700Bold', collection: 'classics', nameLineRatio: 1.55 },
  { key: 'bungee', name: 'Bold Display', fontFamily: 'Bungee_400Regular', collection: 'classics' },
  { key: 'righteous', name: 'Confident', fontFamily: 'Righteous_400Regular', collection: 'classics' },
  { key: 'sniglet', name: 'Bubbly', fontFamily: 'Sniglet_800ExtraBold', collection: 'classics' },
  { key: 'baloo-2', name: 'Chunky & Rounded', fontFamily: 'Baloo2_700Bold', collection: 'classics' },
  { key: 'varela-round', name: 'Smooth & Rounded', fontFamily: 'VarelaRound_400Regular', collection: 'classics' },
  { key: 'bakbak', name: 'Bakbak', fontFamily: 'BakbakOne-Regular', collection: 'classics' },
];

const DEFAULT_FONT_FAMILY = 'Prata-Regular';

export function resolveProviderFontFamily(key: string | null | undefined): string {
  return PROVIDER_FONTS.find(font => font.key === key)?.fontFamily ?? DEFAULT_FONT_FAMILY;
}

/** How much larger than the usual size to draw the name in this font: 1 for
 *  everything but the thin scripts. */
/** The business name's line height for this font at this size. Never tighter
 *  than 1.4×, and higher for the looping scripts, so tall letters keep their tops. */
export function resolveProviderNameLineHeight(key: string | null | undefined, fontSize: number): number {
  const ratio = PROVIDER_FONTS.find(font => font.key === key)?.nameLineRatio ?? 1.4;
  return Math.ceil(fontSize * ratio);
}

export function resolveProviderFontScale(key: string | null | undefined): number {
  return PROVIDER_FONTS.find(font => font.key === key)?.sizeScale ?? 1;
}

/** Whether a font is a handwritten script (the Signature fonts), which reads
 *  badly in spaced capitals. */
export function isScriptFont(key: string | null | undefined): boolean {
  return PROVIDER_FONTS.find(font => font.key === key)?.collection === 'signature';
}
