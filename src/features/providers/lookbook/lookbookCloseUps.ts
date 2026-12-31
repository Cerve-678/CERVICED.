/**
 * Branding → Get ideas: close-ups for the example pages' photos (the top,
 * the work, the menu), cut from the owner's own face photos (owner,
 * 2026-12-30: "use parts like the eyes etc or lips not the whole photo";
 * confirmed the photos are hers). Each example shows its trade's kind of
 * close-up, so a lash tech sees lashes and a hairstylist sees hair. The
 * originals are kept outside the repo, in
 * ~/Developer/cerviced-import/2026-12-30/faces.
 *
 * Each close-up is cut around the feature's measured position (face
 * landmarks), one eye, one brow or the lips in the middle with room all
 * round, because the page's cards crop to the centre in whatever shape they
 * are: a feature near an edge was cut off in a tall or wide card (owner,
 * 2026-12-31: "they need to be better positioned in the cards"). None takes
 * in a watermark, signature or mark from the originals.
 *
 * These are only ever shown on the made-up example pages: taking a look
 * never puts them on a provider's own page.
 */
import type { ImageSourcePropType } from 'react-native';
import type { LookbookTrade } from './lookbookSamples';

export type CloseUpPart = 'eyes' | 'lashes' | 'brows' | 'lips' | 'skin' | 'hair' | 'nails';

/** A photo the example page shows. */
export interface LookbookPhoto {
  key: string;
  source: ImageSourcePropType;
}

export interface LookbookCloseUp extends LookbookPhoto {
  part: CloseUpPart;
}

export const LOOKBOOK_CLOSE_UPS: readonly LookbookCloseUp[] = [
  { key: '1-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/1-brows.jpg') },
  { key: '1-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/1-eyes.jpg') },
  { key: '1-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/1-hair.jpg') },
  { key: '1-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/1-lashes.jpg') },
  { key: '1-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/1-lips.jpg') },
  { key: '2-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/2-brows.jpg') },
  { key: '2-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/2-eyes.jpg') },
  { key: '2-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/2-lashes.jpg') },
  { key: '2-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/2-lips.jpg') },
  { key: '3-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/3-brows.jpg') },
  { key: '3-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/3-eyes.jpg') },
  { key: '3-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/3-hair.jpg') },
  { key: '3-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/3-lashes.jpg') },
  { key: '3-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/3-lips.jpg') },
  { key: '4-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/4-brows.jpg') },
  { key: '4-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/4-eyes.jpg') },
  { key: '4-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/4-lashes.jpg') },
  { key: '4-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/4-lips.jpg') },
  { key: '4-nails-left', part: 'nails', source: require('../../../../assets/lookbook/closeups/4-nails-left.jpg') },
  { key: '4-nails-right', part: 'nails', source: require('../../../../assets/lookbook/closeups/4-nails-right.jpg') },
  { key: '4-skin', part: 'skin', source: require('../../../../assets/lookbook/closeups/4-skin.jpg') },
  { key: '5-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/5-brows.jpg') },
  { key: '5-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/5-eyes.jpg') },
  { key: '5-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/5-hair.jpg') },
  { key: '5-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/5-lashes.jpg') },
  { key: '5-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/5-lips.jpg') },
  { key: '6-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/6-brows.jpg') },
  { key: '6-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/6-eyes.jpg') },
  { key: '6-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/6-hair.jpg') },
  { key: '6-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/6-lashes.jpg') },
  { key: '7-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/7-brows.jpg') },
  { key: '7-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/7-eyes.jpg') },
  { key: '7-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/7-lashes.jpg') },
  { key: '7-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/7-lips.jpg') },
  { key: '7-skin', part: 'skin', source: require('../../../../assets/lookbook/closeups/7-skin.jpg') },
  { key: '8-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/8-brows.jpg') },
  { key: '8-clips-left', part: 'hair', source: require('../../../../assets/lookbook/closeups/8-clips-left.jpg') },
  { key: '8-clips-right', part: 'hair', source: require('../../../../assets/lookbook/closeups/8-clips-right.jpg') },
  { key: '8-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/8-eyes.jpg') },
  { key: '8-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/8-lashes.jpg') },
  { key: '8-skin', part: 'skin', source: require('../../../../assets/lookbook/closeups/8-skin.jpg') },
  { key: '9-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/9-brows.jpg') },
  { key: '9-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/9-eyes.jpg') },
  { key: '9-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/9-hair.jpg') },
  { key: '9-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/9-lashes.jpg') },
  { key: '9-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/9-lips.jpg') },
  { key: '10-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/10-brows.jpg') },
  { key: '10-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/10-eyes.jpg') },
  { key: '10-hair', part: 'hair', source: require('../../../../assets/lookbook/closeups/10-hair.jpg') },
  { key: '10-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/10-lashes.jpg') },
  { key: '10-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/10-lips.jpg') },
  { key: '10-skin', part: 'skin', source: require('../../../../assets/lookbook/closeups/10-skin.jpg') },
  { key: '11-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/11-brows.jpg') },
  { key: '11-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/11-eyes.jpg') },
  { key: '11-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/11-lashes.jpg') },
  { key: '11-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/11-lips.jpg') },
  { key: '11-skin', part: 'skin', source: require('../../../../assets/lookbook/closeups/11-skin.jpg') },
  { key: '12-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/12-brows.jpg') },
  { key: '12-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/12-eyes.jpg') },
  { key: '12-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/12-lashes.jpg') },
  { key: '12-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/12-lips.jpg') },
  { key: '13-brows', part: 'brows', source: require('../../../../assets/lookbook/closeups/13-brows.jpg') },
  { key: '13-eyes', part: 'eyes', source: require('../../../../assets/lookbook/closeups/13-eyes.jpg') },
  { key: '13-lashes', part: 'lashes', source: require('../../../../assets/lookbook/closeups/13-lashes.jpg') },
  { key: '13-lips', part: 'lips', source: require('../../../../assets/lookbook/closeups/13-lips.jpg') },
];

/** The close-ups each trade's example shows, its own work first. There are
 *  only two of nails, so nail pages fill in with lips and eyes. */
export const TRADE_CLOSE_UP_PARTS: Record<LookbookTrade, readonly CloseUpPart[]> = {
  lashes: ['lashes', 'eyes'],
  brows: ['brows', 'eyes'],
  makeup: ['lips', 'eyes'],
  skin: ['skin', 'lips'],
  hair: ['hair'],
  nails: ['nails', 'lips', 'eyes'],
};

/** A trade's close-ups, its parts taken in turn (lashes, eyes, lashes…). */
function tradeCloseUps(trade: LookbookTrade): LookbookCloseUp[] {
  const byPart = TRADE_CLOSE_UP_PARTS[trade].map(p => LOOKBOOK_CLOSE_UPS.filter(c => c.part === p));
  const longest = Math.max(...byPart.map(list => list.length));
  const out: LookbookCloseUp[] = [];
  for (let i = 0; i < longest; i++) for (const list of byPart) if (list[i]) out.push(list[i]!);
  return out;
}

/** The photos one example page shows: `count` of its trade's close-ups,
 *  starting somewhere different for each seed, so two looks side by side
 *  don't open on the same photo. */
export function closeUpsFor(trade: LookbookTrade, seed: number, count = 4): LookbookCloseUp[] {
  const all = tradeCloseUps(trade);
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
