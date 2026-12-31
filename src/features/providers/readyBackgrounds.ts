/**
 * Ready-made backgrounds: pictures a provider can put behind their page
 * without one of their own. Branding → Background image offers them all
 * ("Or pick one of ours"), and Get ideas shows a style over the ones that
 * suit its colours. Picking one uploads it as the provider's own background
 * photo, the same as choosing one from their phone.
 *
 * Two kinds. Textures and scenery photos, picked by the owner (2026-12-30;
 * no faces, no phone-maker wallpapers). And designed ones, drawn for
 * CERVICED in code (2026-12-31, owner: "could u add some background
 * images?", then "both"): silks, mists, marble, terrazzo, linen and so on,
 * so they belong to us outright.
 */
import type { ImageSourcePropType } from 'react-native';

export interface ReadyBackground {
  key: string;
  name: string;
  /** The picture's average colour, measured from the file, so a look can be
   *  given one of its own tone. */
  tone: string;
  source: ImageSourcePropType;
}

export const READY_BACKGROUNDS: readonly ReadyBackground[] = [
  // Designed for CERVICED.
  { key: 'champagne-silk', name: 'Champagne silk', tone: '#EADAC6', source: require('../../../assets/backgrounds/champagne-silk.jpg') },
  { key: 'rose-mist', name: 'Rose mist', tone: '#F4CCCA', source: require('../../../assets/backgrounds/rose-mist.jpg') },
  { key: 'lilac-haze', name: 'Lilac haze', tone: '#D7CFEE', source: require('../../../assets/backgrounds/lilac-haze.jpg') },
  { key: 'pearl', name: 'Pearl', tone: '#EDE8EB', source: require('../../../assets/backgrounds/pearl.jpg') },
  { key: 'petal-drift', name: 'Petal drift', tone: '#F6E2DE', source: require('../../../assets/backgrounds/petal-drift.jpg') },
  { key: 'marble', name: 'Marble', tone: '#E3DFDA', source: require('../../../assets/backgrounds/marble.jpg') },
  { key: 'terrazzo', name: 'Terrazzo', tone: '#EEE6DB', source: require('../../../assets/backgrounds/terrazzo.jpg') },
  { key: 'sage-linen', name: 'Sage linen', tone: '#AFB9A4', source: require('../../../assets/backgrounds/sage-linen.jpg') },
  { key: 'liquid-chrome', name: 'Liquid chrome', tone: '#BCBDC1', source: require('../../../assets/backgrounds/liquid-chrome.jpg') },
  { key: 'water-light', name: 'Water light', tone: '#7FBBC2', source: require('../../../assets/backgrounds/water-light.jpg') },
  { key: 'cocoa-ripple', name: 'Cocoa ripple', tone: '#6B4531', source: require('../../../assets/backgrounds/cocoa-ripple.jpg') },
  { key: 'velvet-night', name: 'Velvet night', tone: '#421A37', source: require('../../../assets/backgrounds/velvet-night.jpg') },
  // Textures and scenery.
  { key: 'orchid', name: 'Orchid', tone: '#BA9FA6', source: require('../../../assets/backgrounds/orchid.jpg') },
  { key: 'foil', name: 'Silver foil', tone: '#A8A398', source: require('../../../assets/backgrounds/foil.jpg') },
  { key: 'olive-wave', name: 'Olive wave', tone: '#49402F', source: require('../../../assets/backgrounds/olive-wave.jpg') },
  { key: 'spotted-lily', name: 'Spotted lily', tone: '#39373B', source: require('../../../assets/backgrounds/spotted-lily.jpg') },
  { key: 'stone-steps', name: 'Stone steps', tone: '#918D8A', source: require('../../../assets/backgrounds/stone-steps.jpg') },
  { key: 'white-cliffs', name: 'White cliffs', tone: '#909187', source: require('../../../assets/backgrounds/white-cliffs.jpg') },
  { key: 'cliff-at-dusk', name: 'Cliff at dusk', tone: '#403930', source: require('../../../assets/backgrounds/cliff-at-dusk.jpg') },
  { key: 'rose-quartz', name: 'Rose quartz', tone: '#B0817E', source: require('../../../assets/backgrounds/rose-quartz.jpg') },
  { key: 'silk', name: 'Silk', tone: '#A79499', source: require('../../../assets/backgrounds/silk.jpg') },
  { key: 'blossom', name: 'Blossom', tone: '#A9A7A4', source: require('../../../assets/backgrounds/blossom.jpg') },
  { key: 'berry-cream', name: 'Berry cream', tone: '#B6919D', source: require('../../../assets/backgrounds/berry-cream.jpg') },
  { key: 'brushed-steel', name: 'Brushed steel', tone: '#858177', source: require('../../../assets/backgrounds/brushed-steel.jpg') },
];
