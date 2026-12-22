// Directory listings for Becca: businesses not on CERVICED yet, which Search
// shows as "Not on CERVICED yet". Matched the way Search matches them (area,
// speciality, distance), so Becca and Search agree on who does what where.
//
// A listing is never a provider: it can't be booked in the app and has no
// reviews, availability or audiences here. So in a list it only ever answers
// "who does X (where)", and never joins the providers a follow-up question
// ("when are they free?") is about. One listing asked about by name is
// capabilities/listing.ts.

import type { DirectoryListingRow } from "../databaseService";
import { listingSpecialities, listingSpecialityMatchText } from "../../features/providers/directoryListings";
import { matchesAnySpeciality } from "../../utils/fuzzyMatch";
import { relationToPlace, type AskPlace } from "./askPlace";

export interface ListingAsk {
  /** The named treatment's menu words ("volume lashes" and its synonyms). */
  needles?: string[];
  /** Listings with a service on their menu that the needles name (from
   *  listing_ids_matching_menu, as Search's Speciality filter reads them). */
  menuIds?: ReadonlySet<string>;
  place?: AskPlace | null;
}

/** The database reads at most 20 phrases of 6 words (40 letters each). */
const MENU_MAX_PHRASES = 20;
const MENU_PHRASE_MAX_WORDS = 6;
const MENU_WORD_MAX_LETTERS = 40;

/**
 * The needles as listing_ids_matching_menu phrases: every word of one has to
 * start a word in a service's name or section ("russian volume" → Russian
 * Volume Full Set).
 */
export function menuPhrasesFor(needles: string[]): string[][] {
  const out: string[][] = [];
  const seen = new Set<string>();
  for (const needle of needles) {
    const words = needle
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .slice(0, MENU_PHRASE_MAX_WORDS)
      .map((w) => w.slice(0, MENU_WORD_MAX_LETTERS));
    const key = words.join(" ");
    if (words.length === 0 || seen.has(key)) continue;
    seen.add(key);
    out.push(words);
    if (out.length === MENU_MAX_PHRASES) break;
  }
  return out;
}

/**
 * The listings that answer an ask. With a treatment named, only those whose
 * imported service type names it, or whose menu has it. With a place, only
 * those based there (listings don't record areas they travel to).
 */
export function listingsFor(rows: DirectoryListingRow[], ask: ListingAsk): DirectoryListingRow[] {
  return rows.filter((row) => {
    if (ask.needles?.length && !ask.menuIds?.has(row.id)) {
      const offers = listingSpecialityMatchText(listingSpecialities(row.custom_service_type));
      if (!offers.length || !matchesAnySpeciality(offers, ask.needles)) return false;
    }
    if (ask.place && relationToPlace({ location_text: row.location_text, service_locations: [] }, ask.place) == null) {
      return false;
    }
    return true;
  });
}
