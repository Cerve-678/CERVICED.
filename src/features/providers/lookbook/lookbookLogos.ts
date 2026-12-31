/**
 * Branding → Get ideas: the example artist's logo (owner, 2026-12-31:
 * "create a coco lashes and brows logo it can be used for some like after
 * dark", then "all three, by style"). Three badges drawn for Coco Lashes &
 * Brows in the app's own fonts: a glowing script for dark pages, a blush
 * script for pink ones and a monogram for the rest. Shown only: taking a
 * look never gives a provider this logo, which is the example's own, the
 * same as its name and photos.
 */
import type { ImageSourcePropType } from 'react-native';
import { isDarkColor } from '../../../constants/providerThemes';
import { hexToHsl } from './lookbookColours';

export type LookbookLogoKey = 'glow' | 'blush' | 'monogram';

export interface LookbookLogo {
  key: LookbookLogoKey;
  source: ImageSourcePropType;
}

export const LOOKBOOK_LOGOS: Record<LookbookLogoKey, LookbookLogo> = {
  glow: { key: 'glow', source: require('../../../../assets/lookbook/logos/coco-glow.png') },
  blush: { key: 'blush', source: require('../../../../assets/lookbook/logos/coco-blush.png') },
  monogram: { key: 'monogram', source: require('../../../../assets/lookbook/logos/coco-monogram.png') },
};

/** The badge that suits a page's colour: the glowing one on a dark page,
 *  the blush one on a pink, rose or peach one, the monogram on the rest. */
export function logoKeyFor(backdrop: string): LookbookLogoKey {
  if (isDarkColor(backdrop)) return 'glow';
  const { h, s } = hexToHsl(backdrop);
  const pinkish = s > 0.18 && (h >= 300 || h <= 25);
  return pinkish ? 'blush' : 'monogram';
}

export function logoFor(backdrop: string): LookbookLogo {
  return LOOKBOOK_LOGOS[logoKeyFor(backdrop)];
}
