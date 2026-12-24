/**
 * Branding's full Preview jumps to the part of the page a change was made to
 * (owner, 2026-12-24: "if i change or add something in branding preview it
 * should jump to the place the change was made"). These say where that is;
 * ProfileStylePreview scrolls there.
 */
import type { CustomPartKey } from '../../../constants/customPageStyle';
import type { PolicyPictureLook } from '../../../constants/pageStyles';
import { policyPicturePlacement } from '../../../constants/pageStyles';
import { BLOCK_SECTIONS, type PageBlockKey } from './sectionOrder';
import type { PagePhotoPicks, PagePhotoSpot } from './pagePhotoPicks';
import type { RenamableSection, SectionTitles } from './sectionTitles';

/** Where on the page: the top, the start of the sections, one section, or
 *  the foot (the sign-off and Tag me). */
export type PreviewPlace = 'top' | 'sheet' | 'foot' | PageBlockKey;

/** One jump. `n` goes up with each, so the same place twice jumps twice. */
export interface PreviewJump {
  place: PreviewPlace;
  n: number;
}

/** The section that was moved in Order of your page, or null if nothing moved. */
export function movedBlock(before: readonly PageBlockKey[], after: readonly PageBlockKey[]): PageBlockKey | null {
  const added = after.find(key => !before.includes(key));
  if (added) return added;
  let first = 0;
  while (first < after.length && before[first] === after[first]) first += 1;
  if (first >= after.length) return null;
  let last = after.length - 1;
  while (last > first && before[last] === after[last]) last -= 1;
  // Dragged down: what was at the start of the changed run is now at its end.
  if (before[first] === after[last]) return before[first] ?? null;
  // Dragged up: it's now at the start.
  return after[first] ?? null;
}

/** The block a section is drawn in. */
export function blockOfSection(section: RenamableSection): PageBlockKey | null {
  const entry = (Object.entries(BLOCK_SECTIONS) as [PageBlockKey, readonly string[]][])
    .find(([, sections]) => sections.includes(section));
  return entry ? entry[0] : null;
}

/** The section whose own name was changed, or null. */
export function renamedBlock(before: SectionTitles | null, after: SectionTitles | null): PageBlockKey | null {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]) as Set<RenamableSection>;
  for (const key of keys) {
    if ((before?.[key] ?? '') !== (after?.[key] ?? '')) return blockOfSection(key);
  }
  return null;
}

const SPOT_PLACE: Record<PagePhotoSpot, PreviewPlace> = {
  tagMe: 'foot',
  about: 'about',
  policies: 'policies',
  menu: 'services',
};

/** Where the photos just picked further down the page sit. */
export function pickedSpotPlace(before: PagePhotoPicks | null, after: PagePhotoPicks | null): PreviewPlace | null {
  const spots = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]) as Set<PagePhotoSpot>;
  for (const spot of spots) {
    if ((before?.[spot] ?? []).join(',') !== (after?.[spot] ?? []).join(',')) return SPOT_PLACE[spot];
  }
  return null;
}

/** Policy pictures as story rings sit at the start of the sections; every
 *  other look is their own section. */
export function policyLookPlace(look: PolicyPictureLook): PreviewPlace {
  return policyPicturePlacement(look) === 'top' ? 'sheet' : 'policyPictures';
}

const PART_PLACE: Record<CustomPartKey, PreviewPlace> = {
  top: 'top',
  surface: 'sheet',
  headingStyle: 'sheet',
  services: 'services',
  photos: 'photos',
  policies: 'policies',
};

/** Where a part of Custom's Tap Your Page is. */
export function customPartPlace(part: CustomPartKey): PreviewPlace {
  return PART_PLACE[part];
}

/** The places measured inside the page's sheet, from its top. */
export type MeasuredPlace = Exclude<PreviewPlace, 'top' | 'sheet'>;

/** How far down to scroll for a place: its top, a little below the
 *  preview's own buttons. Null when it isn't on the page (keep still). */
export function scrollYFor(
  place: PreviewPlace,
  sheetTop: number | undefined,
  placeTops: Partial<Record<MeasuredPlace, number>>,
  headroom: number,
): number | null {
  if (place === 'top') return 0;
  if (sheetTop === undefined) return null;
  if (place === 'sheet') return Math.max(0, sheetTop - headroom);
  const placeTop = placeTops[place];
  if (placeTop === undefined) return null;
  return Math.max(0, sheetTop + placeTop - headroom);
}
