// The place an ask names ("lash techs in Ealing", "braids near Brixton"),
// read with Search's own parser and matched with Search's City filter, so
// Becca and Search agree on who is "in Ealing".

import { knownPlaceTerms, parseSearchQuery } from "../../utils/searchQuery";
import { cityFilterKeys, matchesCityFilter, placeForLocation } from "../../utils/providerCity";
import { geocodeUkPlace, type Coords } from "../ukGeocode";
import { getDistanceKm } from "../../utils/distance";

export interface AskPlace {
  /** The place as the client wrote it, capitalised for a sentence. */
  label: string;
  /** The place and, for a region ("south london"), its areas. Never the
   *  city an area sits in: "Ealing" is not all of London. */
  terms: string[];
}

/**
 * When the ask is for, said after the place: "free in Ealing on Saturday",
 * "lashes in Ealing this week", "in Ealing for my wedding". Search's parser
 * reads everything after "in" as the place, which made "Ealing on Saturday"
 * a place nobody is in. A town with "on" in it ("Southend-on-Sea") is
 * hyphenated, so it never matches.
 */
const WHEN_AFTER_PLACE = new RegExp(
  String.raw`\s+(?:this|next|tomorrow|today|tonight|soon|asap|at the weekend|before|after|between` +
    String.raw`|(?:on\s+)?(?:mon|tue|tues|wed|wednes|thu|thur|thurs|fri|sat|satur|sun)(?:day)?s?` +
    String.raw`|on the \d|at \d|from \d|by \d|around \d|for (?:a|an|my|the|me|tomorrow|today|next|this))\b.*$`,
  "i",
);

/** The place phrase an ask names, with any "when" after it trimmed off;
 *  null when there's none, or it's too short to be one ("me"). */
export function askedPlacePhrase(message: string): string | null {
  const phrase = parseSearchQuery(message.replace(/[?!.,]+\s*$/g, "")).locationPhrase
    ?.replace(WHEN_AFTER_PLACE, "")
    .trim();
  return phrase && phrase.length >= 3 ? phrase : null;
}

/** The known UK place an ask names after "in"/"near", or at its end; null
 *  when it names none ("near me" is not a place, "in a rush" isn't one). */
export function placeInAsk(message: string): AskPlace | null {
  const phrase = askedPlacePhrase(message);
  if (!phrase) return null;
  const terms = knownPlaceTerms(phrase);
  if (terms.length === 0) return null;
  return { label: sentenceCase(phrase), terms };
}

/**
 * placeInAsk, or failing that a place the app's lists don't have but where
 * someone actually is: "lashes in Dublin" (19 listings there) is a place
 * because a location says Dublin. "in a rush" names no one's location, so
 * it still isn't one.
 */
export function placeInAskOrLocations(message: string, locations: (string | null)[]): AskPlace | null {
  const known = placeInAsk(message);
  if (known) return known;
  const phrase = askedPlacePhrase(message);
  if (!phrase) return null;
  const word = new RegExp(`\\b${escapeRegExp(phrase.toLowerCase())}\\b`);
  return locations.some((where) => !!where && word.test(where.toLowerCase()))
    ? { label: sentenceCase(phrase), terms: [phrase] }
    : null;
}

/** "south london" → "South London"; anything with a capital is left as typed. */
function sentenceCase(phrase: string): string {
  if (phrase !== phrase.toLowerCase()) return phrase;
  return phrase.replace(/\b([a-z])([a-z]*)/g, (word, first: string, rest: string) =>
    ["and", "upon", "on", "the", "in"].includes(word) ? word : first.toUpperCase() + rest);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface PlacedProvider {
  location_text: string | null;
  service_locations?: string[] | null;
}

/**
 * How a provider stands to a place: based there, travelling there (one of
 * their "Areas you cover", or a whole town they cover), or neither. Search's
 * City filter decides, plus the place's name as a whole word in where they
 * are, which catches "Kensington" in "Kensington and Chelsea, London".
 */
export function relationToPlace(provider: PlacedProvider, place: AskPlace): "based" | "travels" | null {
  const picks = place.terms.map((term) => {
    const found = placeForLocation(term);
    return found ? (found.area ? `${found.area}, ${found.town}` : found.town) : term;
  });
  const named = (text: string | null | undefined) =>
    !!text && place.terms.some((term) => new RegExp(`\\b${escapeRegExp(term.toLowerCase())}\\b`).test(text.toLowerCase()));

  if (matchesCityFilter(picks, cityFilterKeys(provider.location_text, [])) || named(provider.location_text)) {
    return "based";
  }
  const covers = provider.service_locations ?? [];
  if (matchesCityFilter(picks, cityFilterKeys(null, covers)) || covers.some(named)) return "travels";
  return null;
}

/**
 * Providers nearest a place first, each with its distance, or null when the
 * place can't be put on the map (no geocoder on this device, or no answer).
 * Never throws: a list sorted some other way is still an answer.
 */
export async function nearestToPlace<T extends { latitude: number | null; longitude: number | null }>(
  providers: T[],
  place: AskPlace,
): Promise<{ provider: T; km: number | null }[] | null> {
  let here: Coords | null = null;
  try {
    here = await geocodeUkPlace(place.label);
  } catch {
    here = null;
  }
  if (!here) return null;
  const centre = here;
  return providers
    .map((provider) => ({
      provider,
      km: provider.latitude != null && provider.longitude != null
        ? getDistanceKm(centre.latitude, centre.longitude, provider.latitude, provider.longitude)
        : null,
    }))
    .sort((a, b) => (a.km == null ? (b.km == null ? 0 : 1) : b.km == null ? -1 : a.km - b.km));
}

export interface PlaceNarrowing<T> {
  /** Those based in the place, then those travelling there. When nobody
   *  is, the same rows nearest the place first, or as they came when the
   *  place can't be put on the map. */
  rows: T[];
  /** Nobody is based in or travels to the place. */
  nobodyThere: boolean;
  /** Nobody is there, and the place was put on the map to sort by. */
  sortedByDistance: boolean;
  /** Slugs of those who travel there rather than being based there. */
  travels: Set<string>;
  /** Distance from the place by slug, when nobody is there. */
  kmFrom: Map<string, number>;
}

/**
 * Narrows providers to a place, the way discover.find, discover.top and
 * discover.available all read one: based there first, then travelling
 * there. Nobody there is an answer too, with the closest when the place
 * can be put on the map.
 */
export async function narrowToPlace<
  T extends PlacedProvider & { slug: string; latitude: number | null; longitude: number | null },
>(rows: T[], place: AskPlace): Promise<PlaceNarrowing<T>> {
  const there = rows
    .map((row) => ({ row, relation: relationToPlace(row, place) }))
    .filter((entry) => entry.relation != null)
    .sort((a, b) => (a.relation === b.relation ? 0 : a.relation === "based" ? -1 : 1));
  if (there.length > 0) {
    return {
      rows: there.map((entry) => entry.row),
      nobodyThere: false,
      sortedByDistance: false,
      travels: new Set(there.filter((entry) => entry.relation === "travels").map((entry) => entry.row.slug)),
      kmFrom: new Map(),
    };
  }
  const kmFrom = new Map<string, number>();
  const nearest = rows.length > 0 ? await nearestToPlace(rows, place) : null;
  for (const entry of nearest ?? []) if (entry.km != null) kmFrom.set(entry.provider.slug, entry.km);
  return {
    rows: nearest ? nearest.map((entry) => entry.provider) : rows,
    nobodyThere: true,
    sortedByDistance: nearest != null,
    travels: new Set(),
    kmFrom,
  };
}
