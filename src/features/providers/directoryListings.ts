import { normalizeExternalBookingUrl } from './externalBookingLink';
import { knownBookingSite } from '../bookings/externalBookings';
import { filtersAllowLinkOnly, type LinkOnlyFilterInput } from './linkOnlySearch';
import { ALL_SERVICE_TYPE_OPTS } from '../business-details/options';
import { tr } from '../../i18n/translate';
import { nameMatchTier, parseSearchQuery } from '../../utils/searchQuery';
import { specialityWordLists, tokenize, tokensSimilar } from '../../utils/fuzzyMatch';

/**
 * Directory listings: businesses imported from public directories that
 * haven't joined CERVICED (providers.is_claimed = false). Clients find them
 * in Search as "Not on CERVICED yet" cards,
 * and each opens a read-only listing page whose buttons go to the business's
 * own page and Instagram. Nothing about them is bookable in the app, so they
 * carry no logo, rating or availability. Many have the service menu read
 * from their own booking page (listing_menus / listing_services), which the
 * Speciality and Price filters use; see listingMenuPhrases.
 */

/** The letter on a listing's grey placeholder logo: the first letter or
 *  digit of its name, so "_hdastyless" shows H rather than an underscore. */
export function listingInitial(name: string): string {
  const chars = Array.from(name.trim());
  const first = chars.find(c => /[a-z0-9]/i.test(c)) ?? chars[0];
  return first ? first.toUpperCase() : '?';
}

/**
 * Whether listings can show under the current Search filters: the ones a
 * link-only provider can (category, speciality, area), plus Price, Who It's
 * For and Hair Type, which a listing's menu answers (listingMenuFacets.ts).
 * Those are then judged card by card: speciality against its parsed
 * specialities (listingSpecialities) or its menu, price, audience and hair
 * type against its menu (a listing with no menu drops out, like a provider
 * with no prices), area against its text and map point. Rating,
 * availability and how they work stay artists-on-CERVICED only.
 */
export function filtersAllowDirectoryListings(filters: LinkOnlyFilterInput): boolean {
  const { priceRange: _priceRange, audience: _audience, hairType: _hairType, ...rest } = filters;
  return filtersAllowLinkOnly(rest);
}

/** Import words that name a trade or a kind of shop, not something done. */
const GENERIC_LISTING_ITEMS = new Set([
  'nail', 'nails', 'lash', 'lashes', 'brow', 'brows', 'eyebrows', 'hair', 'makeup', 'make up',
  'aesthetics', 'skin', 'beauty', 'salon', 'beauty salon', 'hair salon', 'nail salon',
  'nail bar', 'makeup artist', 'makeup artist services', 'hairstylist', 'hairdresser',
  'eyebrows & lashes', 'eyelash extensions & lash services', 'lash services', 'extensions',
  'gel', 'other',
]);

/**
 * What a listing does, as speciality labels, from the import's service type:
 * "Nails: Russian manicure, Gel nail extensions" → Russian manicure, Gel nail
 * extensions; "Brows: brow lamination & lashes — lash lift" → Brow
 * lamination, Lash lift. Trade words on their own ("Nails", "Beauty Salon")
 * are dropped, so a card never underlines what its category pill already
 * says. Feeds the card and Search's Speciality filter.
 */
export function listingSpecialities(customServiceType: string | null | undefined): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const chunk of (customServiceType ?? '').split(/\s+[—–]\s+|;/)) {
    // "Nails: …" — the short label before a colon is the trade, not an item.
    const body = chunk.replace(/^[^:,]{1,30}:\s*/, '');
    for (const raw of body.split(',')) {
      const item = raw
        .trim()
        // "brow lamination & lashes" — the import's way of saying "and they do lashes too".
        .replace(/\s*(?:&|and)\s*(?:lashes|brows|nails|lash services)$/i, '')
        .trim();
      const key = item.toLowerCase();
      if (item.length < 2 || item.length > 40 || GENERIC_LISTING_ITEMS.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push(item.charAt(0).toUpperCase() + item.slice(1));
    }
  }
  return out;
}

/** What a typed search asks of a listing, worked out once per search. */
export interface ListingQueryTerms {
  /** The search with spaces, "@" and punctuation gone: "24looks". */
  compact: string;
  locations: string[];
  /** Service words that say what kind of thing, not the trade itself:
   *  "russian", "volume" from "russian volume lashes". */
  words: string[];
}

// Trade words every listing in a category already shares: matching them
// says nothing about which listing fits best.
const TRADE_WORDS = new Set([
  'nail', 'nails', 'lash', 'lashes', 'eyelash', 'eyelashes', 'brow', 'brows', 'eyebrow', 'eyebrows', 'hair',
  'makeup', 'make', 'up', 'mua', 'aesthetics', 'beauty', 'salon', 'studio', 'tech', 'technician', 'artist',
  'specialist', 'stylist', 'bar',
]);

// Far above any count of shared service words, so a name match always leads.
const NAME_MATCH_SCORE = { 1: 100, 2: 110, 3: 120 } as const;

export function listingQueryTerms(query: string): ListingQueryTerms | null {
  const typed = query.trim();
  if (!typed) return null;
  const { serviceText, locationTerms } = parseSearchQuery(typed);
  const compact = serviceText.normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const words = tokenize(serviceText).filter(w => w.length >= 3 && !TRADE_WORDS.has(w));
  return { compact, words, locations: locationTerms.map(place => place.toLowerCase()) };
}

/**
 * How well a listing fits what was typed, for ordering Search's listings best
 * first instead of A to Z: its name holding the whole search beats
 * everything, the whole name first, then a name starting with it ("mz" →
 * mzparlour, "24looks" → 24lookss), then one holding it anywhere
 * (donebydemz); after that, one point per service word its name or
 * specialities share, allowing for plurals and small typos ("russain
 * volume" still finds Russian volume).
 */
export function listingMatchScore(name: string, specialities: string[], terms: ListingQueryTerms, instagram?: string | null): number {
  const nameTier = nameMatchTier(name, terms.compact);
  const handleTier = instagram ? nameMatchTier(instagram, terms.compact) : 0;
  const tier = nameTier > handleTier ? nameTier : handleTier;
  if (tier) return NAME_MATCH_SCORE[tier];
  if (!terms.words.length) return 0;
  const hay = [name, ...specialities].flatMap(tokenize);
  return terms.words.filter(w => hay.some(h => tokensSimilar(h, w))).length;
}

/** Break relevance ties in favour of the requested area before its wider city. */
export function listingLocationRank(location: string, terms: ListingQueryTerms): number {
  const lower = location.toLowerCase();
  const index = terms.locations.findIndex(place => lower.includes(place));
  return index < 0 ? terms.locations.length : index;
}

/** Merge by evidence in Recommended only. Stable ordering preserves
 * the provider's service rank and favours bookable results on ties. */
export function mergeSearchListings<T extends {
  name: string; listingInstagram?: string | null; listingRelevance?: number; matchingServiceCount?: number; providerId?: string;
  discoveryHit?: { match_kind:string; boost:boolean } | undefined;
}>(
  providers: T[], listings: T[], terms: ListingQueryTerms | null, serviceMatches = new Set<string>(),
): T[] {
  if (!listings.length && !providers.some(card=>card.discoveryHit || card.matchingServiceCount)) return providers;
  if (!terms?.compact) return [...providers, ...listings];
  const ranked = [...providers, ...listings].map(card => {
    const tier = Math.max(nameMatchTier(card.name, terms.compact),
      nameMatchTier(card.listingInstagram ?? '', terms.compact));
    const evidence = card.listingRelevance ?? (card.discoveryHit?.match_kind === 'alias' ? 55
      : card.discoveryHit || (card.providerId && serviceMatches.has(card.providerId)) ? 40 : 0);
    return { card, rank: tier ? 3 + tier : evidence >= 50 ? 3 : evidence >= 40 ? 2 : evidence >= 30 ? 1 : 0 };
  });
  return ranked.sort((a, b) =>
    (b.card.matchingServiceCount ?? 0) - (a.card.matchingServiceCount ?? 0)
    || b.rank - a.rank
    || Number(!!b.card.discoveryHit?.boost) - Number(!!a.card.discoveryHit?.boost)
  ).map(item => item.card);
}

/** The import's wording for things Search's Speciality chips name another
 *  way, which the chip matcher (every word of the chip must appear) can't
 *  bridge on its own: 604 listings say "Acrylic nails", the chip says
 *  "Acrylic sets". */
const LISTING_WORDING_ALIASES: [RegExp, string][] = [
  [/\bacrylics?\b/i, 'Acrylic sets'],
  [/^(?:gel nails|gel polish|shellac(?: manicure| nails)?)$/i, 'Gel manicure'],
];

/** Shop wording a chip doesn't use, for matching listings' menus: a menu
 *  says "Acrylic full set" or "Acrylic nails", the chip "Acrylic sets". */
const MENU_WORDING_ALIASES: Record<string, string[]> = {
  'acrylic sets': ['acrylic'],
  'gel manicure': ['gel polish', 'shellac', 'gel nails'],
};

/**
 * The chosen Speciality chips as the word lists listing_ids_matching_menu
 * looks for in listings' service menus: any list whose words all start words
 * in one service's name or section is a match.
 */
export function listingMenuPhrases(chips: string[]): string[][] {
  const out: string[][] = [];
  const seen = new Set<string>();
  for (const chip of chips) {
    const labels = [chip, ...(MENU_WORDING_ALIASES[chip.trim().toLowerCase()] ?? [])];
    for (const all of labels.flatMap(specialityWordLists)) {
      // The database reads at most 20 phrases of 6 words (40 letters each).
      const words = all.slice(0, MENU_PHRASE_MAX_WORDS).map(word => word.slice(0, MENU_WORD_MAX_LETTERS));
      const key = words.join(' ');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(words);
      if (out.length === MENU_MAX_PHRASES) return out;
    }
  }
  return out;
}

const MENU_MAX_PHRASES = 20;
const MENU_PHRASE_MAX_WORDS = 6;
const MENU_WORD_MAX_LETTERS = 40;

/** What Search's Speciality filter matches a listing against: its
 *  specialities, plus the app's own name for any the import words
 *  differently. Never shown. */
export function listingSpecialityMatchText(specialities: string[]): string[] {
  const extra = LISTING_WORDING_ALIASES
    .filter(([pattern]) => specialities.some(item => pattern.test(item)))
    .map(([, alias]) => alias);
  return extra.length ? [...specialities, ...extra] : specialities;
}

export interface ListingLink {
  label: string;
  url: string;
  /** Booking pages open in the in-app browser like a link-only provider's
   *  Book button; social and messaging links open in their own apps. */
  opensInApp: boolean;
}

/**
 * What a listing's website link really is, said plainly. The import took the
 * link from the business's Instagram bio or a directory: a booking system
 * (knownBookingSite), a Facebook page, a link page (Linktree), TikTok,
 * WhatsApp, or their own website. Only a booking system says "Book on their
 * page", without naming the system; anything else is named for what it is
 * (product owner, 2026-12-06).
 */
export function listingLink(raw: string | null | undefined): ListingLink | null {
  const url = normalizeExternalBookingUrl(raw);
  if (!url) return null;
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  const is = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (is('tiktok.com')) {
    return { label: tr('discover.page.openTheirTiktok'), url, opensInApp: false };
  }
  if (is('wa.me') || is('whatsapp.com')) {
    return { label: tr('discover.page.messageOnWhatsapp'), url, opensInApp: false };
  }
  if (is('facebook.com') || is('fb.com')) {
    return { label: tr('discover.page.seeThemOnFacebook'), url, opensInApp: false };
  }
  if (is('linktr.ee') || is('beacons.ai')) {
    return { label: tr('discover.page.seeTheirLinks'), url, opensInApp: true };
  }
  if (knownBookingSite(url)) {
    return { label: tr('discover.page.bookOnTheirPage'), url, opensInApp: true };
  }
  return { label: tr('discover.page.visitTheirWebsite'), url, opensInApp: true };
}

/**
 * Whether to ask "Did you book?" when the client comes back from a listing's
 * link: only after a page that opened in the in-app browser (a booking site,
 * their website, a link page), the same moment a link-only provider's profile
 * asks. Instagram, Facebook, WhatsApp and TikTok open another app, so the
 * return can't be told apart from leaving.
 */
export function listingAsksDidYouBook(link: ListingLink | null, viewerCanSave: boolean): boolean {
  return viewerCanSave && link?.opensInApp === true;
}

/** Whether this viewer can save a "Did you book?" note on a listing: signed
 *  in, and wearing the client hat (a provider account has no Bookings tab).
 *  A listing page doesn't load the profile viewer context, so the caller
 *  passes the session's own user id. */
export function listingViewerCanSave(userId: string | null | undefined, activeHat: string): boolean {
  return !!userId && activeHat !== 'provider';
}

/** "What are you having" choices for a listing's "Did you book?" sheet: what
 *  it says it does, or its trade when it names nothing more specific. */
export function listingDidYouBookServices(customServiceType: string | null | undefined, category: string): string[] {
  const specialities = listingSpecialities(customServiceType);
  return specialities.length > 0 ? specialities : [listingCategoryLabel(category)];
}

/** A listing's Instagram profile URL, or null if the handle isn't one. */
export function listingInstagramUrl(handle: string | null | undefined): string | null {
  const clean = handle?.trim().replace(/^@+/, '');
  if (!clean || !/^[a-z0-9._]+$/i.test(clean)) return null;
  return `https://instagram.com/${clean}`;
}

/** A listing's category as the app writes it elsewhere ("MUA" → "Makeup"),
 *  or the raw value for one the app doesn't know. */
export function listingCategoryLabel(category: string): string {
  return ALL_SERVICE_TYPE_OPTS.find(opt => opt.value === category)?.label ?? category;
}

/** What the business says it does ("Wigs"), from the import's service type,
 *  or null when it only repeats the category ("Lashes" on a LASHES listing). */
export function listingServiceKind(customServiceType: string | null | undefined, category: string): string | null {
  const kind = customServiceType?.trim();
  if (!kind) return null;
  const same = (a: string) => a.toLowerCase() === kind.toLowerCase();
  return same(category) || same(listingCategoryLabel(category)) ? null : kind;
}

/**
 * The notice on a listing's page. Legal-adjacent: it mirrors Client Terms §6
 * on cerviced.co/legal (not partnered, not bookable in the app, their booking
 * page isn't run by CERVICED, details may be out of date, claim or email to
 * correct or remove). Wording is the product owner's (2026-11-24); see
 * LEGAL-COMPLIANCE-NOTES §29 before changing it.
 */
export function listingNotice(hasLink: boolean): string {
  return [
    "This business hasn't joined or partnered with CERVICED, so you can't book it in the app.",
    hasLink
      ? "You book on their own page, which CERVICED doesn't run."
      : 'To book, get in touch with them on Instagram.',
    'Details come from public directories and may be out of date.',
    "If it's your business, claim it below, or email support@cerviced.co to have it corrected or removed.",
    'We list beauty businesses so beauty lovers can find them in one place.',
    'Press Nudge if you want them on the app.',
  ].join(' ');
}

/** The line an owner sees on the claim screen, or null with no nudges yet. */
export function listingNudgeLine(people: number): string | null {
  if (!Number.isFinite(people) || people < 1) return null;
  return people === 1
    ? '1 beauty lover has nudged you to join CERVICED.'
    : `${Math.floor(people)} beauty lovers have nudged you to join CERVICED.`;
}
