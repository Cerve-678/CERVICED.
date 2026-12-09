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

/**
 * Room round a name in a handwritten script, for the loops that reach past
 * its letters: Pinyon Script's last "d" or "l" runs a third of the size past
 * its own width, and its capitals' loops above the line. A phone clips text
 * at its box, so the box gets that room as padding and gives it back as
 * negative margin: the name sits where it did, with nothing cut (owner,
 * 2026-12-09: "the pinyon script is cut off, n for example"). Null for any
 * other font.
 */
export function scriptNameBleed(
  key: string | null | undefined,
  fontSize: number | undefined,
): { paddingHorizontal: number; marginHorizontal: number; paddingVertical: number; marginVertical: number } | null {
  if (!fontSize || !isScriptFont(key)) return null;
  const across = Math.ceil(fontSize * 0.35);
  const down = Math.ceil(fontSize * 0.2);
  return { paddingHorizontal: across, marginHorizontal: -across, paddingVertical: down, marginVertical: -down };
}

/** Whether a font is a handwritten script (the Signature fonts), which reads
 *  badly in spaced capitals. */
export function isScriptFont(key: string | null | undefined): boolean {
  return PROVIDER_FONTS.find(font => font.key === key)?.collection === 'signature';
}
