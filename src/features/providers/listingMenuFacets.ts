import type { ServiceAudienceKey } from './serviceTags';
import { hairTypeFamily } from '../../constants/hairTypes';

/**
 * How Search's Who It's For and Hair Type filters judge a "Not on CERVICED
 * yet" listing: by what its service menu (listing_services, read from its own
 * booking page) says, through listing_ids_matching_menu. Each phrase's words
 * must all start a word in one service's name or section. Owner's call,
 * 2026-12-21: answer from the menus rather than drop every listing.
 *
 * The matcher also tests each phrase with spaces and punctuation taken out,
 * anywhere in the name, so a phrase has to be one that can't turn up inside
 * other words that way (checked on live, 2026-12-21): "mens" is found in
 * "womens", "line up" in "jawline up to", "2a" in "2 areas", "girl" in
 * "It Girl infill", "fade" in "faded glitter". Men is answered from
 * treatments that are men's in themselves, never from the word "men", and
 * the curl codes (2A–4C) aren't matched on their own.
 */
// Kept short: listing_ids_matching_menu runs every phrase over every
// service, and 12 phrases timed out on live (2026-12-21); 8 take ~2.4s.
// "Loc re-twist" needs no phrase of its own: run together it holds "retwist".
const MEN_PHRASES: string[][] = [
  ['barber'], ['beard'], ['skin', 'fade'], ['taper'],
  ['retwist'], ['starter', 'loc'], ['interlock'], ['loc', 'maintenance'],
];

const KIDS_PHRASES: string[][] = [
  ['kids'], ['child'], ['toddler'], ['boys'],
];

// A listing counts for They/them only when its own menu says so.
const THEY_THEM_PHRASES: string[][] = [
  ['non', 'binary'], ['nonbinary'], ['gender', 'neutral'], ['genderless'],
];

/**
 * By hair type family. A bare "curl" is left out: it's mostly lash lift and
 * curl. "Natural hair" and "afro" count for curly and coily both, as most
 * UK menus use them for textured hair in general.
 */
const HAIR_FAMILY_PHRASES: Readonly<Record<string, string[][]>> = {
  Straight: [['straight', 'hair']],
  Wavy: [['wavy']],
  Curly: [['curly'], ['curls'], ['natural', 'hair'], ['afro']],
  Coily: [['coily'], ['coils'], ['type', '4'], ['natural', 'hair'], ['afro']],
};

/**
 * The menu phrases a listing must match for this Who It's For choice, or
 * null when the choice doesn't narrow listings at all: nearly every listing's
 * menu is for women, so Women keeps them all.
 */
export function listingAudiencePhrases(audience: ServiceAudienceKey | undefined): string[][] | null {
  if (audience === 'men') return MEN_PHRASES;
  if (audience === 'kids') return KIDS_PHRASES;
  if (audience === 'they_them') return THEY_THEM_PHRASES;
  return null;
}

/** The menu phrases for a Hair Type choice (a word type or a curl code), or null for none. */
export function listingHairTypePhrases(hairType: string | undefined): string[][] | null {
  if (!hairType) return null;
  return HAIR_FAMILY_PHRASES[hairTypeFamily(hairType)] ?? null;
}
