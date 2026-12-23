import type { ServiceCategory } from '../types/database';
import { UK_CITIES } from '../constants/ukCities';
import { CITY_AREAS, COUNTY_TOWNS } from '../data/cityAreas';
import { normalizeTerm, editDistance, isTypoOf, typoDistance } from './fuzzyMatch';

// ─────────────────────────────────────────────────────────
// NATURAL-LANGUAGE SEARCH PARSING
//
// Splits a plain-English query like "almond nails, nail art in east
// manchester" into a service phrase ("almond nails, nail art"), a location
// phrase ("east manchester"), and (best-effort) a service-category hint —
// so free-text search can filter on location_text and broaden to a whole
// category even when the exact words typed don't literally appear in any
// service name/description. Pure string parsing — no network/DB access —
// so it's usable from databaseService.ts and directly from screens/tests.
// ─────────────────────────────────────────────────────────

export interface ParsedSearchQuery {
  /** Original query, trimmed. */
  raw: string;
  /** The portion before "in"/"near"/"around"/"close to", if any was found. */
  serviceText: string;
  /** serviceText split on commas/"and"/"&" into individual terms. */
  serviceTerms: string[];
  /** The portion after the last location preposition, e.g. "east manchester". */
  locationPhrase: string | null;
  /** Loosened match terms derived from locationPhrase (see buildLocationTerms). */
  locationTerms: string[];
  /** Best-effort service category detected from keywords anywhere in the query. */
  categoryHint: ServiceCategory | null;
  /** A budget the client typed ("under £50", "for £70", "70 pounds"), in £.
   *  Taken out of serviceText, so the money isn't searched for as a word. */
  maxPrice: number | null;
}

// "under £50", "for £70", "£35", "budget of £100", "70 pounds", "40 quid".
// Every form is read as a ceiling: a client who says "for £70" isn't shown a
// £90 service.
const PRICE = /(?:\b(?:under|below|less than|max(?:imum)?|up to|upto|for|around|about|budget(?: of)?)\s*)?(?:£\s?(\d+(?:\.\d+)?)|\b(\d+(?:\.\d+)?)\s*(?:pounds?|quid|gbp)\b)/i;

function takePrice(query: string): { rest: string; maxPrice: number | null } {
  const m = PRICE.exec(query);
  if (!m) return { rest: query, maxPrice: null };
  const amount = Number(m[1] ?? m[2]);
  return {
    rest: `${query.slice(0, m.index)} ${query.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(),
    maxPrice: Number.isFinite(amount) && amount > 0 ? amount : null,
  };
}

// Matches the LAST "in"/"near"/"around"/"close to" in the query, so
// "nails in south london" and "almond nails, nail art in east manchester"
// both split at the right point even if "in" could theoretically appear
// earlier in a longer phrase.
const LOCATION_PREPOSITION = /\b(?:in|near|around|close to)\b\s+/gi;

// "near me" is the client's own position, which Search's Distance filter and
// Nearest sort already use. Read as a place it became the location "me", and
// matched only providers whose address happened to contain those two letters.
const NEAR_ME = /\b(?:near me|nearby|near by|close to me|close by|around me|around here|in my area|local to me)\b/gi;

// Directional qualifiers are useful when present but are often absent from a
// provider's stored city. Keep the full phrase first and offer one conservative
// fallback; never split a place into its individual words ("New York" must not
// also match every provider in York).
const LOCATION_QUALIFIERS = new Set(['north', 'south', 'east', 'west', 'central', 'greater', 'the']);
const COMPASS_WORDS = ['north', 'south', 'east', 'west', 'central'];

// Providers pick their location from CITY_AREAS, so it's stored as "Hackney,
// London": an area, then its city. Search reads places through the same data.
const AREA_CITIES = new Map<string, string[]>();
const REGION_AREAS = new Map<string, string[]>();
for (const { city, regions } of CITY_AREAS) {
  for (const { region, areas } of regions) {
    REGION_AREAS.set(region.toLowerCase(), areas);
    for (const area of areas) {
      const key = area.toLowerCase();
      AREA_CITIES.set(key, [...(AREA_CITIES.get(key) ?? []), city]);
    }
  }
}

// "kent" → its towns. Stored locations name the town, never the county.
const COUNTY_TOWNS_BY_KEY = new Map(Object.entries(COUNTY_TOWNS).map(([county, towns]) => [county.toLowerCase(), towns]));

// Every place name the app knows, lowercase → as providers see it.
const KNOWN_PLACES = new Map<string, string>();
for (const county of Object.keys(COUNTY_TOWNS)) KNOWN_PLACES.set(county.toLowerCase(), county);
for (const place of [...UK_CITIES, ...CITY_AREAS.map(c => c.city)]) KNOWN_PLACES.set(place.toLowerCase(), place);
for (const { regions } of CITY_AREAS) {
  for (const { region, areas } of regions) {
    KNOWN_PLACES.set(region.toLowerCase(), region);
    for (const area of areas) KNOWN_PLACES.set(area.toLowerCase(), area);
  }
}

/**
 * The known place a mistyped one most likely means ("hackny" → Hackney,
 * "lndon" → London), or null. Same first letter, one slip for a short name
 * and two for a long one; a name that's already known is left alone.
 */
function nearestPlace(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.length < 4 || KNOWN_PLACES.has(lower)) return null;
  const allowed = lower.length >= 7 ? 2 : 1;
  let best: { name: string; d: number } | null = null;
  for (const [key, name] of KNOWN_PLACES) {
    if (key[0] !== lower[0] || Math.abs(key.length - lower.length) > allowed) continue;
    const d = editDistance(lower, key);
    if (d <= allowed && (!best || d < best.d)) best = { name, d };
  }
  return best?.name ?? null;
}

// Areas long enough to recognise at the end of a query with no "in": short
// ones are often ordinary words too ("Idle", "Falls", "Penn").
const IMPLICIT_AREAS = [...AREA_CITIES.keys()].filter(area => area.length >= 6);

// What people call a city with a long official name: "newcastle" for
// Newcastle upon Tyne, "stoke" for Stoke-on-Trent. Stored places contain it,
// so it is searched as typed.
const CITY_SHORT_NAMES = UK_CITIES
  .map(city => city.split(/\s+upon\s+|-upon-|-on-|\s+on\s+/i)[0]!)
  .filter((short, i) => short !== UK_CITIES[i] && short.length >= 4);

// Build once, longest first so "Newcastle upon Tyne" wins over "Tyne".
const IMPLICIT_PLACES = [...new Set([
  ...UK_CITIES, ...CITY_SHORT_NAMES, ...IMPLICIT_AREAS, ...COUNTY_TOWNS_BY_KEY.keys(),
].map(place => place.toLowerCase()))].sort((a, b) => b.length - a.length);

/** "weat" → "west": one slip in a compass word, never in a place name. */
function fixCompassTypo(word: string): string {
  const lower = word.toLowerCase();
  if (lower.length < 4 || LOCATION_QUALIFIERS.has(lower)) return word;
  return COMPASS_WORDS.find(c => Math.abs(c.length - lower.length) <= 1 && editDistance(lower, c) === 1) ?? word;
}

const CATEGORY_KEYWORDS: [ServiceCategory, string[]][] = [
  ['NAILS', ['nail', 'nails', 'manicure', 'pedicure', 'acrylic', 'acrylics', 'gel nails', 'nail art', 'nail tech',
    'biab', 'shellac', 'builder gel', 'dip powder', 'gel toes']],
  ['HAIR', ['hair', 'hairstylist', 'hairdresser', 'hair stylist', 'braid', 'braids', 'braider', 'weave', 'wig', 'silk press',
    'blow dry', 'cornrow', 'locs', 'dreadlocks', 'retwist', 'twist', 'sew in', 'frontal', 'closure', 'barber', 'haircut',
    'fade', 'balayage', 'highlights', 'keratin']],
  ['LASHES', ['lash', 'lashes', 'eyelash', 'eyelashes']],
  ['BROWS', ['brow', 'brows', 'eyebrow', 'eyebrows', 'microblading', 'threading']],
  ['MUA', ['makeup', 'mua', 'glam', 'make up', 'make-up']],
  ['AESTHETICS', ['aesthetic', 'aesthetics', 'facial', 'facials', 'botox', 'filler', 'fillers', 'peel', 'skin',
    'microneedling', 'dermaplaning', 'hydrafacial', 'profhilo', 'anti wrinkle']],
];

/**
 * The words that say a business does this category, for matching free text
 * (a directory listing's imported service type), with any word already
 * covered by a shorter one dropped: "nail" covers "nails" and "nail art".
 */
export function categoryKeywords(category: string): string[] {
  const words = CATEGORY_KEYWORDS.find(([c]) => c === category)?.[1] ?? [];
  return words.filter(w => !words.some(other => other !== w && w.includes(other)));
}

/** Phrases holding a category's keyword that mean something else: laser
 *  hair removal isn't hair, permanent makeup (brows, lips) isn't a makeup
 *  artist, hair botox isn't aesthetics. */
const CATEGORY_FALSE_FRIENDS: Partial<Record<string, string[]>> = {
  HAIR: ['hair removal'],
  MUA: ['permanent makeup', 'permanent make-up', 'permanent make up'],
  AESTHETICS: ['hair botox'],
};

/** Whether free text (a listing's imported service type) says the business
 *  does this category: one of categoryKeywords, outside a false friend. */
export function textNamesCategory(text: string | null | undefined, category: string): boolean {
  let lower = (text ?? '').toLowerCase();
  for (const phrase of CATEGORY_FALSE_FRIENDS[category] ?? []) lower = lower.split(phrase).join(' ');
  // At the start of a word ("lash" in "lashes", "eyelash" in "eyelashes"),
  // never inside one; a keyword of three letters or fewer must be the whole
  // word ("mua", not "muay").
  const words = CATEGORY_KEYWORDS.find(([c]) => c === category)?.[1] ?? [];
  return words.some(k => new RegExp(`(^|[^a-z])${k}${k.length <= 3 ? '([^a-z]|$)' : ''}`).test(lower));
}

/**
 * The places to match, most specific first: the phrase as typed, then with a
 * mistyped compass word or place fixed ("weat london", "hackny"), then a
 * region's areas ("east
 * london" → Tower Hamlets, Newham…), then without the compass word, then the
 * city an area belongs to ("hackney" → London). Never splits a place into its
 * individual words ("New York" must not also match every provider in York).
 * Callers rank a provider by the first term it matches.
 */
export function buildLocationTerms(phrase: string): string[] {
  const { exact, core } = placeTermParts(phrase);
  return dedupeTerms([
    ...exact,
    core,
    ...(AREA_CITIES.get(core.toLowerCase()) ?? []),
    ...(COUNTY_TOWNS_BY_KEY.get(core.toLowerCase()) ?? []),
  ]);
}

/**
 * The place itself, without the city it belongs to: buildLocationTerms
 * minus the widening step, so "ealing" is Ealing and never all of London
 * (where Search's ranking would still put Ealing first, a "who's in Ealing?"
 * answer has no ranking to fall back on). A region is its own areas, never
 * the city without its compass word ("south london" isn't all of London).
 * Only places the app knows, so "in time for christmas" or "in a rush" is
 * never read as a place: [] then.
 */
export function knownPlaceTerms(phrase: string): string[] {
  const { exact, core, isRegion } = placeTermParts(phrase);
  const narrow = isRegion ? exact : dedupeTerms([...exact, core]);
  const known = narrow.some(term => KNOWN_PLACES.has(term.toLowerCase()))
    || COUNTY_TOWNS_BY_KEY.has(core.toLowerCase());
  return known ? narrow : [];
}

// Directory results for a named region should stay within its areas.
// Keep the wider city available for an explicit retry in the empty state.
export function directoryLocations(parsed: ParsedSearchQuery): string[] {
  const region = parsed.locationTerms.find(term => REGION_AREAS.has(term.toLowerCase()));
  if (!region) {
    const area = parsed.locationTerms.find(term => AREA_CITIES.has(term.toLowerCase()));
    if (area && parsed.locationPhrase && !COUNTY_TOWNS_BY_KEY.has(parsed.locationPhrase.toLowerCase())) {
      return knownPlaceTerms(parsed.locationPhrase);
    }
    return parsed.locationTerms;
  }
  const areas = REGION_AREAS.get(region.toLowerCase())!;
  return dedupeTerms([region, ...areas, ...(region.toLowerCase() === 'east london' ? ['Hackney'] : [])]);
}

function placeTermParts(phrase: string): { exact: string[]; core: string; isRegion: boolean } {
  const location = phrase.trim().replace(/\s+/g, ' ');
  if (!location) return { exact: [], core: '', isRegion: false };
  const fixedWords = location.split(' ').map(fixCompassTypo);
  const typed = fixedWords.join(' ');
  const fixed = nearestPlace(typed) ?? typed;
  const typedCore = fixed.split(' ').filter(word => !LOCATION_QUALIFIERS.has(word.toLowerCase())).join(' ');
  const core = nearestPlace(typedCore) ?? typedCore;
  const areas = REGION_AREAS.get(fixed.toLowerCase());
  return {
    exact: dedupeTerms([location, typed, fixed, ...(areas ?? [])]),
    core,
    isRegion: !!areas,
  };
}

function dedupeTerms(terms: string[]): string[] {
  const seen = new Set<string>();
  return terms.filter(term => {
    const key = term.toLowerCase();
    if (!term || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Words a client runs straight onto the category ("lashtech", "nailbar",
// "browlift"). Only these complete a joined word, so "lashing" or "skinny"
// never reads as a category.
const TRADE_SUFFIXES = [
  'tech', 'techs', 'technician', 'technicians', 'artist', 'artists', 'specialist', 'specialists',
  'stylist', 'stylists', 'studio', 'salon', 'bar', 'lift', 'lifts',
];

// Real words one slip from a category word, never read as a typo of it:
// "brown hair" isn't brows, "filter" isn't filler.
const NOT_TYPOS = new Set(['brown', 'browse', 'braws', 'brains', 'brands', 'eyewash', 'lasher', 'lasses', 'lashed', 'nailed']);

// The trade words worth reading through a typo. Others sit one slip from
// ordinary words ("threading" from "treading", "barber" from "barker").
const TYPO_KEYWORDS = new Set([
  'nail', 'nails', 'manicure', 'pedicure', 'acrylic', 'acrylics', 'hair', 'braids', 'braider', 'braiders', 'hairdresser', 'balayage',
  'lash', 'lashes', 'eyelash', 'eyelashes', 'brow', 'brows', 'eyebrow', 'eyebrows', 'microblading', 'makeup',
  'microneedling', 'dermaplaning',
]);

function namesKeyword(lower: string, words: Set<string>, keyword: string): boolean {
  const spaced = keyword.replace(/-/g, ' ');
  const joined = spaced.replace(/ /g, '');
  // As typed ("lash tech"), plural ("wigs", "cornrows"), run together
  // ("nailart"), or joined to a trade word ("lashtech").
  return lower.includes(` ${spaced} `)
    || words.has(joined) || words.has(`${joined}s`) || words.has(`${joined}es`)
    || TRADE_SUFFIXES.some(suffix => words.has(joined + suffix));
}

/** A slip of the keyboard for a one-word category keyword: "lahes", "nailz",
 *  "nial". Four-letter keywords only take two letters swapped ("nial" is
 *  nail, but "last" isn't lash); longer ones one slip, as isTypoOf allows. */
function typoOfKeyword(word: string, keyword: string): boolean {
  if (!TYPO_KEYWORDS.has(keyword) || NOT_TYPOS.has(word)) return false;
  if (keyword.length === 4) {
    return word.length === 4 && word !== keyword && typoDistance(word, keyword) === 1
      && [...word].sort().join('') === [...keyword].sort().join('');
  }
  return keyword.length >= 5 && word.length >= 5 && isTypoOf(word, keyword);
}

function detectCategory(query: string): ServiceCategory | null {
  const lower = ` ${query.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  const words = new Set(lower.trim().split(' '));
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    if (keywords.some(k => namesKeyword(lower, words, k))) return category;
  }
  // Only when nothing was spelled right, so a typo never outranks a real word.
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    if (keywords.some(k => [...words].some(w => typoOfKeyword(w, k)))) return category;
  }
  return null;
}

/** Only profile links identify a business. Drop shared-link tracking parameters. */
export function profileSearchText(raw: string): string {
  const match = /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(raw.trim());
  return match && !/^(?:p|reels?|stories|explore|accounts|direct)$/i.test(match[1]!) ? '@' + match[1] : raw;
}

// Strip only introductory wording. Keep names such as “Hair by I Am” intact.
const REQUEST = /^(?:(?:i am|i['’]?m|we are|we['’]?re) )?(?:looking for|searching for|find me|show me|find|i need|i want|where can i get|who does|who offers|can you find me|someone to) +/i;
const PROVIDER = /^(?:(?:a|an|the) )?(?:providers?|someone|braiders?|stylists?|salons?|studios?|business(?:es)?) (?:who |that |which )?(?:offers?|offeres|offering|does|do|provides?|providing|specialises? in) +/i;

function requestText(text: string): string {
  const request = text.replace(REQUEST, '').replace(/^someone to /i, '');
  // “a braider in Leeds who does small knotless” puts the place first.
  const placed = /^(?:(?:a|an|the) )?(?:provider|salon|braider|stylist|someone) ((?:in|near|around) .+?) (?:who|that) (?:does|offers|offeres|provides) (.+)$/i.exec(request);
  const rest = placed ? placed[2] + ' ' + placed[1] : request.replace(PROVIDER, '');
  if (rest === text) return text;
  const service = rest.replace(/^(?:a|an|good) +/i, '');
  return /\b(?:sew|sow) in$/i.test(service) ? service : service.replace(/ +in$/i, '');
}

// These phrases all describe the same request. Keep size, style and hair
// type in more specific searches rather than falling back to the whole trade.
const TREATMENT_WORDING: [RegExp, string[]][] = [
  [/^(?:hair )?braid(?:ers?|ing|s)?$/, ['braid']],
  [/^acrylics?(?: nails?)?$/, ['acrylic']],
  [/^(?:biam|biab|builder gel)(?: nails?)?$/, ['BIAB', 'builder gel']],
  [/^(?:lash|eyelash) lift$/, ['lash lift', 'eyelash lift']],
  [/^(?:blow ?dry|blowout)$/, ['blow dry', 'blowout']],
  [/^(?:my )?wig (?:laid|install|installation)$|^lay my wig$/, ['wig install', 'wig fitting']],
  [/^(?:frontal|fruntal) install?(?:ation)?$/, ['frontal install']],
  [/^(?:sew|sow) in(?: weave)?$/, ['sew in', 'sew-in']],
  [/^(?:locs?|dreadlocks?)$/, ['locs', 'dreadlocks', 'retwist', 'microlocs', 'sisterlocks']],
  [/^locs? (?:retwis|retwist|re twist)$/, ['loc retwist', 'locs retwist', 'loc re-twist']],
  [/^(?:fix (?:my |a )?(?:broken )?nail|nail repairs?)$/, ['nail repair']],
  [/^(?:natural looking|natural|classic) lashes$/, ['classic lashes', 'natural lashes', 'classic lash extensions']],
  [/^(?:lash|eyelash) tec(?:h|hnician)?$/, ['lashes', 'lash extensions']],
  [/^(?:mua|make ?up artist)$/, ['makeup artist', 'make up artist', 'MUA']],
  [/^4c(?: hair)?(?: specialist)?$/, ['4c', 'type 4c']],
  [/^(?:do my hair|my hair done)$/, ['hairdresser', 'hairstylist', 'hair stylist']],
  [/^(?:my )?hair done for (?:my |a )?(?:birthday|party)$/, ['occasion hair', 'party hair', 'hair styling']],
  [/^(?:natural looking nails|nails that look like my own)$/, ['natural nail overlay', 'BIAB', 'builder gel']],
];

// Keep the literal spelling for business names, but also search menus by
// treatment. Only acrylic gets a second slip for a swap plus a wrong key.
export function treatmentTerms(term: string): string[] {
  if (term.startsWith('@')) return [term];
  const corrected = term.replace(/\bknotles\b/gi, 'knotless').replace(/\bbrades\b/gi, 'braids').replace(/\b[a-z]+\b/gi, typed => {
    const word = typed.toLowerCase();
    if (word === 'braid' || TYPO_KEYWORDS.has(word)) return typed;
    if (word.startsWith('a') && word.length === 7 && typoDistance(word, 'acrylic') <= 2) return 'acrylic';
    return [...TYPO_KEYWORDS].find(keyword => typoOfKeyword(word, keyword)) ?? typed;
  });
  const terms = new Set([term, corrected]);
  const key = normalizeTerm(corrected);
  const wording = TREATMENT_WORDING.find(([pattern]) => pattern.test(key));
  for (const label of wording?.[1] ?? []) terms.add(label);
  if (/^(?:(?:small|medium|large|jumbo|boho|extra small) )?knotless(?: braids?)?$/.test(key)) {
    const style = key.replace(/ braids?$/, '');
    terms.add(style + ' braids');
    terms.add(style);
  }
  return [...terms];
}

export function parseSearchQuery(raw: string): ParsedSearchQuery {
  const original = profileSearchText(raw).trim().replace(/\s+/g, ' ');
  const { rest: priced, maxPrice } = takePrice(original);
  const cleaned = requestText(priced.replace(NEAR_ME, ' ').replace(/\s+/g, ' ').trim().replace(/[?!.,]+$/, '').trim());

  const q = cleaned.replace(/\bwestfield stratford(?: city)?$/i, 'Stratford')
    .replace(/\b([a-z]{1,2}\d\d?[a-z]?)\s+\d[a-z]{2}$/i, '$1');
  let lastMatch: RegExpExecArray | null = null;
  let m: RegExpExecArray | null;
  LOCATION_PREPOSITION.lastIndex = 0;
  while ((m = LOCATION_PREPOSITION.exec(q)) !== null) {
    if (/\b(?:sew|sow) $/i.test(q.slice(0, m.index)) && /^weave\b/i.test(q.slice(m.index + m[0].length))) continue;
    lastMatch = m;
  }

  // A missing n in “in” only counts before a recognisable place.
  if (!lastMatch) {
    const slip = /\bi +/i.exec(q);
    if (slip && slip.index > 0 && knownPlaceTerms(q.slice(slip.index + slip[0].length)).length) lastMatch = slip;
  }

  // Clients commonly omit "in" ("nail art Nottingham"). Recognise only a
  // city from the same curated list providers use for service coverage, so a
  // normal final service word is never misread as a location.
  // Areas count the same way ("braids hackney"), and a search that is only an
  // area of any length is a place ("soho").
  const lower = q.toLowerCase();
  const district = /(?:^|\s)([a-z]{1,2}\d\d?[a-z]?)$/i.exec(q)?.[1];
  const place = lastMatch ? null : district ?? IMPLICIT_PLACES.find(candidate =>
    lower.endsWith(candidate) && (q.length === candidate.length || /[\s,]/.test(q.charAt(q.length - candidate.length - 1)))
  ) ?? (AREA_CITIES.has(lower) ? q : undefined);
  // "acrylic nails south london": the compass word belongs to the place.
  const before = place ? q.slice(0, q.length - place.length).trim().split(' ').pop() ?? '' : '';
  const compass = place && COMPASS_WORDS.includes(fixCompassTypo(before).toLowerCase()) ? before : '';
  const implicitCity = place && compass ? `${compass} ${place}` : place;
  const locationPhrase = lastMatch
    ? q.slice(lastMatch.index + lastMatch[0].length).trim() || null
    // As typed, so a lowercase area key never replaces the client's spelling.
    : implicitCity ? q.slice(q.length - implicitCity.length) : null;
  const serviceText = (lastMatch
    ? q.slice(0, lastMatch.index)
    : implicitCity ? q.slice(0, q.length - implicitCity.length) : q).trim().replace(/,+$/, '').trim();

  const serviceTerms = serviceText
    .split(/,|&|\band\b/i)
    .map(t => t.trim())
    .filter(Boolean);

  return {
    raw: original,
    serviceText,
    serviceTerms,
    locationPhrase,
    locationTerms: locationPhrase ? buildLocationTerms(locationPhrase) : [],
    categoryHint: detectCategory(serviceText) ?? detectCategory(serviceTerms.flatMap(treatmentTerms).join(' ')),
    maxPrice,
  };
}

/** Lower case, accents off, spaces and punctuation gone: "Amélie's Nails" → "ameliesnails". */
function plainLetters(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * How well a business name fits what was typed, for putting the one being
 * looked for first: 3 the whole name, 2 the name or one of its words starts
 * with it ("mz" → mzparlour, "amz" → Hair by Amzz), 1 it's somewhere inside
 * the name (donebydemz), 0 not at all. Spaces, "@", punctuation and accents
 * don't count, so "face by jen" fits FacebyJen. Short searches are where this
 * matters most: two letters match a lot of names, and A to Z would bury the
 * one that starts with them.
 */
export function nameMatchTier(name: string, typed: string): 0 | 1 | 2 | 3 {
  const q = plainLetters(typed).replace(/[^a-z0-9]+/g, '');
  if (!q) return 0;
  const plainName = plainLetters(name);
  const compactName = plainName.replace(/[^a-z0-9]+/g, '');
  if (compactName === q) return 3;
  if (compactName.startsWith(q) || plainName.split(/[^a-z0-9]+/).some(w => w.startsWith(q))) return 2;
  return compactName.includes(q) ? 1 : 0;
}
