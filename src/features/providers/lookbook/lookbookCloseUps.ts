/**
 * Branding → Get ideas: close-ups for the example pages' photos (the top,
 * the work, the menu), cut from the owner's own face photos (owner,
 * 2026-12-30: "use parts like the eyes etc or lips not the whole photo";
 * confirmed the photos are hers). Every example shows close-ups of an eye
 * or the lips, the two taken in turn, whatever the
 * example's trade (owner, 2026-12-31: "i think all should have eyes lips
 * mixture"; hair, brow, skin and nail crops read as "corners of stuff" in
 * Tonal's wide top). The originals are kept outside the repo, in
 * ~/Developer/cerviced-import/2026-12-30/faces.
 *
 * Each close-up is cut around the feature's measured position (face
 * landmarks), one eye or the lips in the middle with room all
 * round, because the page's cards crop to the centre in whatever shape they
 * are: a feature near an edge was cut off in a tall or wide card (owner,
 * 2026-12-31: "they need to be better positioned in the cards"). None takes
 * in a watermark, signature or mark from the originals.
 *
 * These are only ever shown on the made-up example pages: taking a look
 * never puts them on a provider's own page.
 */
import type { ImageSourcePropType } from 'react-native';

export type CloseUpPart = 'eyes' | 'lips';

/** A photo the example page shows. */
export interface LookbookPhoto {
  key: string;
  source: ImageSourcePropType;
}

export interface LookbookCloseUp extends LookbookPhoto {
  part: CloseUpPart;
}

export const LOOKBOOK_CLOSE_UPS: readonly LookbookCloseUp[] = [
  { key: '1-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/1-eyes.jpg') },
  { key: '1-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/1-lips.jpg') },
  { key: '2-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/2-eyes.jpg') },
  { key: '2-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/2-lips.jpg') },
  { key: '3-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/3-eyes.jpg') },
  { key: '3-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/3-lips.jpg') },
  { key: '4-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/4-eyes.jpg') },
  { key: '4-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/4-lips.jpg') },
  { key: '5-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/5-eyes.jpg') },
  { key: '5-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/5-lips.jpg') },
  { key: '6-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/6-eyes.jpg') },
  { key: '7-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/7-eyes.jpg') },
  { key: '7-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/7-lips.jpg') },
  { key: '8-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/8-eyes.jpg') },
  { key: '9-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/9-eyes.jpg') },
  { key: '9-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/9-lips.jpg') },
  { key: '10-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/10-eyes.jpg') },
  { key: '10-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/10-lips.jpg') },
  { key: '11-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/11-eyes.jpg') },
  { key: '11-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/11-lips.jpg') },
  { key: '12-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/12-eyes.jpg') },
  { key: '12-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/12-lips.jpg') },
  { key: '13-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/13-eyes.jpg') },
  { key: '13-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/13-lips.jpg') },
];

/** Every example's close-ups: an eye, the lips, an eye… */
function mixedCloseUps(): LookbookCloseUp[] {
  const eyes = LOOKBOOK_CLOSE_UPS.filter(c => c.part === 'eyes');
  const lips = LOOKBOOK_CLOSE_UPS.filter(c => c.part === 'lips');
  const out: LookbookCloseUp[] = [];
  for (let i = 0; i < Math.max(eyes.length, lips.length); i++) {
    if (eyes[i]) out.push(eyes[i]!);
    if (lips[i]) out.push(lips[i]!);
  }
  return out;
}

const MIXED_CLOSE_UPS = mixedCloseUps();

/** The photos one example page shows: `count` close-ups, eyes and lips in
 *  turn, starting somewhere different for each seed, so two looks side by
 *  side don't open on the same photo. */
export function closeUpsFor(seed: number, count = 4): LookbookCloseUp[] {
  const all = MIXED_CLOSE_UPS;
  const n = Math.min(count, all.length);
  const start = (Math.max(0, Math.floor(seed)) * 3) % all.length;
  return Array.from({ length: n }, (_, k) => all[(start + k) % all.length]!);
}

/** Cut-outs of the person, lifted off the white backgrounds of three of the
 *  owner's photos, for the templates that stand one in their top (Glaze,
 *  Zine, Billboard; owner, 2026-12-31: "zine for example should be a proper
 *  cut out"). Shown only on the example pages. */
export const LOOKBOOK_CUTOUTS: readonly LookbookPhoto[] = [
  { key: 'cutout-bun', source: require('../../../../assets/lookbook/cutouts/cutout-bun.png') },
  { key: 'cutout-bob', source: require('../../../../assets/lookbook/cutouts/cutout-bob.png') },
  { key: 'cutout-long-hair', source: require('../../../../assets/lookbook/cutouts/cutout-long-hair.png') },
];

/** The cut-out one example page shows. */
export function cutoutFor(seed: number): LookbookPhoto {
  return LOOKBOOK_CUTOUTS[Math.max(0, Math.floor(seed)) % LOOKBOOK_CUTOUTS.length]!;
}
