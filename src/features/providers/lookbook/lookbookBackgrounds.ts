/**
 * Branding → Get ideas: background photos a style can be shown over, picked
 * by the owner (2026-12-30). Textures and scenery only: no faces, and no
 * phone-maker wallpapers. Taking a look with one uploads it as the
 * provider's own background photo, the same as choosing one from their phone.
 */
import type { ImageSourcePropType } from 'react-native';

export interface LookbookBackground {
  key: string;
  name: string;
  source: ImageSourcePropType;
}

export const LOOKBOOK_BACKGROUNDS: readonly LookbookBackground[] = [
  { key: 'orchid', name: 'Orchid', source: require('../../../../assets/lookbook/backgrounds/orchid.jpg') },
  { key: 'foil', name: 'Silver foil', source: require('../../../../assets/lookbook/backgrounds/foil.jpg') },
  { key: 'olive-wave', name: 'Olive wave', source: require('../../../../assets/lookbook/backgrounds/olive-wave.jpg') },
  { key: 'spotted-lily', name: 'Spotted lily', source: require('../../../../assets/lookbook/backgrounds/spotted-lily.jpg') },
  { key: 'stone-steps', name: 'Stone steps', source: require('../../../../assets/lookbook/backgrounds/stone-steps.jpg') },
  { key: 'white-cliffs', name: 'White cliffs', source: require('../../../../assets/lookbook/backgrounds/white-cliffs.jpg') },
  { key: 'cliff-at-dusk', name: 'Cliff at dusk', source: require('../../../../assets/lookbook/backgrounds/cliff-at-dusk.jpg') },
  { key: 'rose-quartz', name: 'Rose quartz', source: require('../../../../assets/lookbook/backgrounds/rose-quartz.jpg') },
  { key: 'silk', name: 'Silk', source: require('../../../../assets/lookbook/backgrounds/silk.jpg') },
  { key: 'blossom', name: 'Blossom', source: require('../../../../assets/lookbook/backgrounds/blossom.jpg') },
  { key: 'berry-cream', name: 'Berry cream', source: require('../../../../assets/lookbook/backgrounds/berry-cream.jpg') },
  { key: 'brushed-steel', name: 'Brushed steel', source: require('../../../../assets/lookbook/backgrounds/brushed-steel.jpg') },
];
