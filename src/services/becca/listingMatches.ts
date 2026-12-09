// Directory listings for Becca: businesses not on CERVICED yet, which Search
// shows as "Not on CERVICED yet". Matched the way Search matches them (area,
// speciality, distance), so Becca and Search agree on who does what where.
//
// A listing is never a provider: it can't be booked in the app and has no
// prices, reviews, availability or audiences. So it only ever answers "who
// does X (where)", and never joins the providers a follow-up question
// ("when are they free?") is about.

import type { DirectoryListingRow } from "../databaseService";
import { listingSpecialities, listingSpecialityMatchText } from "../../features/providers/directoryListings";
import { matchesAnySpeciality } from "../../utils/fuzzyMatch";
import { relationToPlace, type AskPlace } from "./askPlace";

export interface ListingAsk {
  /** The named treatment's menu words ("volume lashes" and its synonyms). */
  needles?: string[];
  place?: AskPlace | null;
}

/**
 * The listings that answer an ask. With a treatment named, only those whose
 * imported service type names it. With a place, only those based there
 * (listings don't record areas they travel to).
 */
export function listingsFor(rows: DirectoryListingRow[], ask: ListingAsk): DirectoryListingRow[] {
  return rows.filter((row) => {
    if (ask.needles?.length) {
      const offers = listingSpecialityMatchText(listingSpecialities(row.custom_service_type));
      if (!offers.length || !matchesAnySpeciality(offers, ask.needles)) return false;
    }
    if (ask.place && relationToPlace({ location_text: row.location_text, service_locations: [] }, ask.place) == null) {
      return false;
    }
    return true;
  });
}
