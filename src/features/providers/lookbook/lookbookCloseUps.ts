/**
 * Branding → Get ideas: close-ups for the example pages' photos (the top,
 * the work, the menu), cut from the owner's own face photos (owner,
 * 2026-12-30: "use parts like the eyes etc or lips not the whole photo";
 * confirmed the photos are hers). Every example shows lashes and brows, the
 * two taken in turn (owner, 2026-12-31: "no lips, just lash and brows in the
 * images"; hair, skin and nail crops read as "corners of stuff" in Tonal's
 * wide top). The originals are kept outside the repo, in
 * ~/Developer/cerviced-import/2026-12-30/faces.
 *
 * Each close-up is cut around the feature's measured position (face
 * landmarks), one eye's lashes or one brow in the middle with room all
 * round, because the page's cards crop to the centre in whatever shape they
 * are: a feature near an edge was cut off in a tall or wide card (owner,
 * 2026-12-31: "they need to be better positioned in the cards"). None takes
 * in a watermark, signature or mark from the originals.
 *
 * These are only ever shown on the made-up example pages: taking a look
 * never puts them on a provider's own page.
 */
import type { ImageSourcePropType } from 'react-native';

export type CloseUpPart = 'lashes' | 'brows';

/** A photo the example page shows. */
export interface LookbookPhoto {
  key: string;
  source: ImageSourcePropType;
}

export interface LookbookCloseUp extends LookbookPhoto {
  part: CloseUpPart;
}

export const LOOKBOOK_CLOSE_UPS: readonly LookbookCloseUp[] = [
  { key: '1-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/1-lashes.jpg') },
  { key: '1-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/1-brows.jpg') },
  { key: '2-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/2-lashes.jpg') },
  { key: '2-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/2-brows.jpg') },
  { key: '3-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/3-lashes.jpg') },
  { key: '3-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/3-brows.jpg') },
  { key: '4-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/4-lashes.jpg') },
  { key: '4-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/4-brows.jpg') },
  { key: '5-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/5-lashes.jpg') },
  { key: '5-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/5-brows.jpg') },
  { key: '6-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/6-lashes.jpg') },
  { key: '6-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/6-brows.jpg') },
  { key: '7-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/7-lashes.jpg') },
  { key: '7-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/7-brows.jpg') },
  { key: '8-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/8-lashes.jpg') },
  { key: '8-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/8-brows.jpg') },
  { key: '9-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/9-lashes.jpg') },
  { key: '9-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/9-brows.jpg') },
  { key: '10-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/10-lashes.jpg') },
  { key: '10-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/10-brows.jpg') },
  { key: '11-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/11-lashes.jpg') },
  { key: '11-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/11-brows.jpg') },
  { key: '12-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/12-lashes.jpg') },
  { key: '12-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/12-brows.jpg') },
  { key: '13-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/13-lashes.jpg') },
  { key: '13-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/13-brows.jpg') },
];

/** Every example's close-ups: lashes, a brow, lashes… */
function mixedCloseUps(): LookbookCloseUp[] {
  const lashes = LOOKBOOK_CLOSE_UPS.filter(c => c.part === 'lashes');
  const brows = LOOKBOOK_CLOSE_UPS.filter(c => c.part === 'brows');
  const out: LookbookCloseUp[] = [];
  for (let i = 0; i < Math.max(lashes.length, brows.length); i++) {
    if (lashes[i]) out.push(lashes[i]!);
    if (brows[i]) out.push(brows[i]!);
  }
  return out;
}

const MIXED_CLOSE_UPS = mixedCloseUps();

/** The photos one example page shows: `count` close-ups, lashes and brows in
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
