/**
 * The standout templates' looks, picked by hand rather than worked out by
 * rule (owner, 2026-12-31: "Rules + hand-tuned"). Each is built around what
 * that template is for: Zine's riso posters, Glaze's glossy shop colours,
 * Afterglow's dusk tones, Billboard's loud capitals, Linen's quiet naturals,
 * Parlour's printed forms and Reel's film colours. Every other template keeps
 * the looks lookbookVariations.ts works out.
 *
 * A look names its idea (its label comes from the approved list in
 * lookbookVariations.ts), its colours, the name font, the sections it moves
 * to the front, and anything moving behind the name.
 */
import type { PageStyleKey, StyleColours } from '../../../constants/pageStyles';
import type { HeroMotion } from '../../../constants/providerThemes';
import type { NameCase } from '../../../constants/nameCase';
import type { PageBlockKey } from '../page/sectionOrder';
import type { LookIdea } from './lookbookVariations';

export interface TunedLook {
  idea: LookIdea;
  colours: StyleColours;
  /** A key from PROVIDER_FONTS. */
  font: string;
  nameCase: NameCase | null;
  /** The sections moved to the front, in order; the rest keep the template's. */
  front: readonly PageBlockKey[];
  motion?: HeroMotion;
  /** The template's whole point is the cut-out, so its looks keep one. */
  showsCutout?: boolean;
}

const set = (backdrop: string, card: string, accent: string): StyleColours => ({ backdrop, card, accent, sheet: backdrop });

export const HAND_TUNED_LOOKS: Partial<Record<PageStyleKey, readonly TunedLook[]>> = {
  // A cut-and-paste poster: printed in two inks, the cut-out always stuck on.
  zine: [
    { idea: 'cutout', colours: set('#ECE6D6', '#F6F1E4', '#D7261E'), font: 'bebas-neue', nameCase: 'upper', front: ['services', 'photos', 'reviews'], showsCutout: true },
    { idea: 'menu', colours: set('#F3D23B', '#FBE98A', '#141414'), font: 'climate-crisis', nameCase: 'upper', front: ['services', 'reviews', 'photos'], showsCutout: true },
    { idea: 'work', colours: set('#1F3FBF', '#2A4DD0', '#FFD3E6'), font: 'shrikhand', nameCase: 'upper', front: ['photos', 'services', 'reviews'], showsCutout: true },
    { idea: 'reviews', colours: set('#F7C6D9', '#FCE1EB', '#1C3FAA'), font: 'cherry-bomb-one', nameCase: 'lower', front: ['reviews', 'services', 'photos'], showsCutout: true },
    { idea: 'motion', colours: set('#141416', '#1E1E21', '#C6FF3D'), font: 'bungee', nameCase: 'upper', front: ['services', 'about', 'photos'], motion: 'sparkle', showsCutout: true },
  ],
  // A pink shop: soft glossy type, product colours, the photo in front.
  glaze: [
    { idea: 'cutout', colours: set('#FBE3D6', '#FFF1E9', '#C2362F'), font: 'sour-gummy', nameCase: 'lower', front: ['services', 'photos', 'reviews'], showsCutout: true },
    { idea: 'menu', colours: set('#E6DDF6', '#F3EEFB', '#4B2C7A'), font: 'fredoka', nameCase: 'lower', front: ['services', 'reviews', 'photos'], showsCutout: true },
    { idea: 'work', colours: set('#FBF0C9', '#FFF8E2', '#8A4B12'), font: 'cherry-bomb-one', nameCase: 'lower', front: ['photos', 'services', 'reviews'], showsCutout: true },
    { idea: 'name', colours: set('#D8EFE4', '#EEF8F3', '#1F5A46'), font: 'pacifico', nameCase: null, front: ['about', 'services', 'photos'], showsCutout: true },
    { idea: 'motion', colours: set('#2A1A2E', '#36243B', '#F7A8C8'), font: 'comfortaa', nameCase: 'lower', front: ['services', 'photos', 'about'], motion: 'bubbles', showsCutout: true },
  ],
  // Warm lowercase and glowing handwriting: dusk, wine and night colours.
  afterglow: [
    { idea: 'work', colours: set('#3A2340', '#46304C', '#F2B5C9'), font: 'fraunces-soft', nameCase: 'lower', front: ['photos', 'about', 'services'] },
    { idea: 'story', colours: set('#F4D9C6', '#F9E8DC', '#B34A2A'), font: 'kalnia', nameCase: 'lower', front: ['about', 'photos', 'services'] },
    { idea: 'motion', colours: set('#12172B', '#1C2238', '#FFD27A'), font: 'cormorant-italic', nameCase: 'lower', front: ['services', 'about', 'photos'], motion: 'bokeh' },
    { idea: 'reviews', colours: set('#DDE3D3', '#ECF0E6', '#4F5E3B'), font: 'bricolage', nameCase: 'lower', front: ['reviews', 'photos', 'services'] },
    { idea: 'name', colours: set('#4A1420', '#5A1E2B', '#F6C59A'), font: 'moirai-one', nameCase: 'lower', front: ['about', 'reviews', 'services'] },
  ],
  // Loud wide capitals: safety orange, concrete, ink, blue and acid.
  billboard: [
    { idea: 'cutout', colours: set('#FF6B1A', '#FFF3E8', '#1A1A1A'), font: 'bebas-neue', nameCase: 'upper', front: ['services', 'photos', 'reviews'], showsCutout: true },
    { idea: 'menu', colours: set('#CFCFCB', '#EDEDEA', '#C8102E'), font: 'archivo', nameCase: 'upper', front: ['services', 'reviews', 'photos'], showsCutout: true },
    { idea: 'work', colours: set('#161616', '#222222', '#F2F0EA'), font: 'gajraj-one', nameCase: 'upper', front: ['photos', 'services', 'reviews'], showsCutout: true },
    { idea: 'reviews', colours: set('#DCE6F5', '#F3F7FC', '#0B3D91'), font: 'syne', nameCase: 'upper', front: ['reviews', 'services', 'photos'], showsCutout: true },
    { idea: 'name', colours: set('#E9F57A', '#F7FBD0', '#1A1A1A'), font: 'climate-crisis', nameCase: 'upper', front: ['about', 'services', 'photos'], showsCutout: true },
  ],
  // Quiet naturals and light serifs: oat, stone, blush, olive, espresso.
  linen: [
    { idea: 'work', colours: set('#F3ECE2', '#E8DCCB', '#9A5B3C'), font: 'cormorant', nameCase: 'upper', front: ['photos', 'services', 'about'] },
    { idea: 'menu', colours: set('#EEF0F0', '#DDE3E4', '#4A5F6B'), font: 'italiana', nameCase: 'upper', front: ['services', 'photos', 'about'] },
    { idea: 'story', colours: set('#F7EEEC', '#EEDDD9', '#8C4E55'), font: 'bodoni-moda', nameCase: 'normal', front: ['about', 'photos', 'services'] },
    { idea: 'motion', colours: set('#EEEFE6', '#E1E3D3', '#5E6241'), font: 'tenor-sans', nameCase: 'upper', front: ['services', 'about', 'photos'], motion: 'butterfly' },
    { idea: 'name', colours: set('#2E2420', '#3A2E29', '#E8D9C4'), font: 'parisienne', nameCase: null, front: ['about', 'reviews', 'services'] },
  ],
  // A beautifully printed form: ivory, sage, powder, navy and lavender stock.
  parlour: [
    { idea: 'menu', colours: set('#F4EFE6', '#FBF8F2', '#6B2E2E'), font: 'poiret-one', nameCase: 'upper', front: ['services', 'policies', 'photos'] },
    { idea: 'reviews', colours: set('#E3E8E1', '#F1F4EF', '#36503F'), font: 'josefin-sans', nameCase: 'upper', front: ['reviews', 'services', 'photos'] },
    { idea: 'story', colours: set('#F1E1E3', '#F9EFF0', '#5B3A4A'), font: 'italiana', nameCase: 'upper', front: ['about', 'services', 'photos'] },
    { idea: 'motion', colours: set('#1C2333', '#252D40', '#D9C9A8'), font: 'cormorant', nameCase: 'upper', front: ['services', 'about', 'photos'], motion: 'sparkle' },
    { idea: 'name', colours: set('#E6E3F0', '#F2F0F8', '#463F6B'), font: 'pinyon-script', nameCase: null, front: ['about', 'reviews', 'services'] },
  ],
  // Script over film: black stock, cream and red, cinema blue, peach, lime.
  reel: [
    { idea: 'work', colours: set('#121212', '#1C1C1C', '#FF4FA3'), font: 'great-vibes', nameCase: null, front: ['photos', 'services', 'reviews'] },
    { idea: 'menu', colours: set('#F6EFE3', '#FFF9F0', '#C0262D'), font: 'sacramento', nameCase: null, front: ['services', 'photos', 'reviews'] },
    { idea: 'motion', colours: set('#0F1B33', '#18264A', '#F4D35E'), font: 'allura', nameCase: null, front: ['photos', 'about', 'services'], motion: 'bokeh' },
    { idea: 'reviews', colours: set('#FBE3D3', '#FFF1E8', '#A63D40'), font: 'hurricane', nameCase: null, front: ['reviews', 'photos', 'services'] },
    { idea: 'name', colours: set('#EAF5C8', '#F5FBE3', '#2F4A12'), font: 'lavishly-yours', nameCase: null, front: ['about', 'reviews', 'services'] },
  ],
};
