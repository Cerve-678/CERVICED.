/**
 * Branding → Get ideas: background photos a style can be shown over, picked
 * by the owner (2026-12-30). Textures and scenery only (the faces are cut
 * into close-ups for the page's photos, lookbookCloseUps.ts), and no
 * phone-maker wallpapers. Taking a look with one uploads it as the
 * provider's own background photo, the same as choosing one from their phone.
 */
import type { ImageSourcePropType } from 'react-native';

export interface LookbookBackground {
  key: string;
  name: string;
  /** The photo's average colour, measured from the file (2026-12-30), so a
   *  look can be given a photo of its own tone. */
  tone: string;
  source: ImageSourcePropType;
}

export const LOOKBOOK_BACKGROUNDS: readonly LookbookBackground[] = [
  { key: 'orchid', name: 'Orchid', tone: '#BA9FA6', source: require('../../../../assets/lookbook/backgrounds/orchid.jpg') },
  { key: 'foil', name: 'Silver foil', tone: '#A8A398', source: require('../../../../assets/lookbook/backgrounds/foil.jpg') },
  { key: 'olive-wave', name: 'Olive wave', tone: '#49402F', source: require('../../../../assets/lookbook/backgrounds/olive-wave.jpg') },
  { key: 'spotted-lily', name: 'Spotted lily', tone: '#39373B', source: require('../../../../assets/lookbook/backgrounds/spotted-lily.jpg') },
  { key: 'stone-steps', name: 'Stone steps', tone: '#918D8A', source: require('../../../../assets/lookbook/backgrounds/stone-steps.jpg') },
  { key: 'white-cliffs', name: 'White cliffs', tone: '#909187', source: require('../../../../assets/lookbook/backgrounds/white-cliffs.jpg') },
  { key: 'cliff-at-dusk', name: 'Cliff at dusk', tone: '#403930', source: require('../../../../assets/lookbook/backgrounds/cliff-at-dusk.jpg') },
  { key: 'rose-quartz', name: 'Rose quartz', tone: '#B0817E', source: require('../../../../assets/lookbook/backgrounds/rose-quartz.jpg') },
  { key: 'silk', name: 'Silk', tone: '#A79499', source: require('../../../../assets/lookbook/backgrounds/silk.jpg') },
  { key: 'blossom', name: 'Blossom', tone: '#A9A7A4', source: require('../../../../assets/lookbook/backgrounds/blossom.jpg') },
  { key: 'berry-cream', name: 'Berry cream', tone: '#B6919D', source: require('../../../../assets/lookbook/backgrounds/berry-cream.jpg') },
  { key: 'brushed-steel', name: 'Brushed steel', tone: '#858177', source: require('../../../../assets/lookbook/backgrounds/brushed-steel.jpg') },
];
