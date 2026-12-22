// Turns fragments of a message into real app objects.
//
// This is what Becca fundamentally lacked: she could match the WORD "nails"
// but couldn't resolve "Lola" to a provider, "my nail appointment" to a
// specific booking row, or "next Tuesday" to a date. Every resolver here
// returns a confidence score, and ambiguity (two equally-good matches) is a
// real result the engine asks about rather than silently picking a winner.

import type { ConfirmedBooking } from "../../types/booking";
import { BookingStatus } from "../../types/booking";
import { dateToYMD, formatShortDate, DAY_NAMES_FULL } from "../../utils/dateUtils";
import {
  searchProviders,
  getBookmarkedProviders,
  getProviders,
  searchProvidersAndServices,
  findDirectoryListingsByName,
  getDirectoryListings,
  type DirectoryListingRow,
} from "../databaseService";
import { parseSearchQuery } from "../../utils/searchQuery";
import { typoDistance } from "../../utils/fuzzyMatch";
import type {
  AmbiguousEntity,
  DateRef,
  EntityBag,
  ListingRef,
  MoneyRef,
  ProviderRef,
  ResolvedEntity,
  ServiceRef,
  TimeOfDayRef,
} from "./types";
import { SERVICE_CATALOGUE } from "./serviceCatalogue";
import { placeInAsk } from "./askPlace";

// ==================== SERVICE ====================

/**
 * Words naming WHO a service is for, rather than what it is.
 *
 * These override longest-keyword matching because they reframe the entire
 * request: "my son needs a haircut" is a KIDS booking, but "haircut" (7 chars)
 * is longer than "my son" (6), so pure longest-match resolved it to HAIR and
 * sent a parent to adult salon stylists. Audience is a different axis from
 * service type, so it can't be settled by comparing keyword lengths on one
 * scale — it has to win outright.
 *
 * Deliberately narrow: only unambiguous audience phrases. A bare "kid" or
 * "men" is already in the catalogue as an ordinary keyword and still resolves
 * normally when nothing else matches.
 */
const AUDIENCE_OVERRIDES: { pattern: RegExp; category: string; audience: "men" | "kids" }[] = [
  { pattern: /\b(?:my (?:son|daughter|kid|child|little one)|for (?:my )?(?:kids?|children|a child)|toddler|childrens?|children's)\b/i, category: "KIDS", audience: "kids" },
  { pattern: /\b(?:my (?:husband|boyfriend|partner|son)'?s? (?:hair|cut|beard)|for (?:my )?(?:husband|boyfriend)|mens?|men's|for men)\b/i, category: "MALE", audience: "men" },
];

/**
 * Longest keyword wins, so "gel manicure" beats a bare "manicure" and
 * resolves to the specific service rather than only the category. The old
 * implementation returned on first match in object order, which made results
 * depend on declaration order rather than specificity.
 *
 * An audience phrase (see above) overrides the category that longest-match
 * picked, while keeping the specific service when it belongs to that audience.
 */
export function resolveService(
  message: string,
): ResolvedEntity<"service", ServiceRef> | undefined {
  const lower = message.toLowerCase();
  let best: { kw: string; cat: string; specific?: string } | null = null;

  for (const [category, entries] of Object.entries(SERVICE_CATALOGUE)) {
    for (const entry of entries) {
      for (const kw of entry.keywords) {
        if (!containsPhrase(lower, kw)) continue;
        if (!best || kw.length > best.kw.length) {
          best = { kw, cat: category, ...(entry.specific ? { specific: entry.specific } : {}) };
        }
      }
    }
  }

  // "my son needs a haircut" — the audience decides the category, not the
  // longest service word. Applied after matching so a message with no service
  // word at all ("something for my son") still resolves to the category.
  const audienceMatch = AUDIENCE_OVERRIDES.find((a) => a.pattern.test(lower));
  if (audienceMatch && best?.cat !== audienceMatch.category) {
    // The specific service was matched under a DIFFERENT category ("haircut"
    // under HAIR), so it doesn't describe anything in the audience's own list.
    // Keep the category only — "kids haircut" is the honest resolution, and
    // claiming a specific that isn't in that category would search for a
    // service row that can't exist.
    best = { kw: audienceMatch.category.toLowerCase(), cat: audienceMatch.category };
  }

  if (!best) return undefined;

  // audience is attached whenever the phrase was detected, independent of
  // whether it also drove the category override above — a HAIR provider's
  // individual audience='men' service ("men's haircut" staying under HAIR
  // because "haircut" resolved there first) still needs this signal to
  // narrow by services.audiences downstream.
  const value: ServiceRef = {
    category: best.cat,
    ...(best.specific ? { specific: best.specific } : {}),
    ...(audienceMatch ? { audience: audienceMatch.audience } : {}),
  };

  return {
    kind: "service",
    value,
    // A specific service named outright is a stronger signal than a bare
    // category word, which often appears incidentally ("my nails are a mess").
    confidence: best.specific ? 0.95 : 0.75,
    sourceText: best.kw,
    label: best.specific ?? best.cat.toLowerCase(),
  };
}

// ==================== MONEY (£, not $) ====================

/**
 * The old parser hardcoded `$` in both parsing and output, in a £ app.
 * Accepts £ or a bare number; "$" is tolerated on input only because people
 * type it out of habit — Becca always REPLIES in £.
 */
export function resolveMoney(
  message: string,
): ResolvedEntity<"money", MoneyRef> | undefined {
  const lower = message.toLowerCase();
  const cur = "[£$]?";

  const between = lower.match(
    new RegExp(`between\\s*${cur}(\\d+)\\s*(?:and|-|to)\\s*${cur}(\\d+)`),
  );
  if (between?.[1] && between[2]) {
    return money(
      { min: +between[1], max: +between[2] },
      between[0],
      `£${between[1]}–£${between[2]}`,
    );
  }

  const range = lower.match(new RegExp(`${cur}(\\d+)\\s*-\\s*${cur}(\\d+)`));
  if (range?.[1] && range[2]) {
    return money({ min: +range[1], max: +range[2] }, range[0], `£${range[1]}–£${range[2]}`);
  }

  const under = lower.match(
    new RegExp(`(?:under|below|less than|cheaper than|max|up to)\\s*${cur}(\\d+)`),
  );
  if (under?.[1]) return money({ max: +under[1] }, under[0], `under £${under[1]}`);

  const over = lower.match(
    new RegExp(`(?:over|above|more than|at least|from)\\s*${cur}(\\d+)`),
  );
  if (over?.[1]) return money({ min: +over[1] }, over[0], `over £${over[1]}`);

  // "around £40" → a ±25% band. People rarely mean exactly 40.
  const around = lower.match(new RegExp(`(?:around|about|roughly|~)\\s*${cur}(\\d+)`));
  if (around?.[1]) {
    const n = +around[1];
    return money(
      { min: Math.floor(n * 0.75), max: Math.ceil(n * 1.25) },
      around[0],
      `around £${n}`,
    );
  }

  return undefined;
}

function money(
  value: MoneyRef,
  sourceText: string,
  label: string,
): ResolvedEntity<"money", MoneyRef> {
  return { kind: "money", value, confidence: 0.9, sourceText, label };
}

// ==================== DATE ====================

/**
 * Resolves relative day language to a concrete YYYY-MM-DD range.
 *
 * `now` is injected rather than read from the clock so this is testable and
 * so a capability can't accidentally disagree with the engine about "today".
 * Ranges (weekend, "this week") carry an endYmd; single days repeat `ymd`.
 */
export function resolveDate(
  message: string,
  now: Date,
): ResolvedEntity<"date", DateRef> | undefined {
  const lower = message.toLowerCase();
  const day = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return d;
  };
  const single = (d: Date, label: string, src: string, conf = 0.95) =>
    dateEntity(dateToYMD(d), dateToYMD(d), label, src, conf);

  if (containsPhrase(lower, "today")) return single(now, "today", "today");
  if (containsPhrase(lower, "tomorrow")) return single(day(1), "tomorrow", "tomorrow");
  if (containsPhrase(lower, "tonight")) return single(now, "tonight", "tonight");

  // Weekend = upcoming Sat–Sun. On a Sunday, "this weekend" means today.
  if (containsPhrase(lower, "weekend")) {
    const dow = now.getDay();
    const sat = day(dow === 0 ? 0 : 6 - dow);
    const sun = day(dow === 0 ? 0 : 7 - dow);
    return dateEntity(
      dateToYMD(sat),
      dateToYMD(sun),
      "this weekend",
      "weekend",
      0.85,
    );
  }

  // Named weekday, optionally prefixed with this/next.
  for (let i = 0; i < DAY_NAMES_FULL.length; i++) {
    const name = (DAY_NAMES_FULL[i] ?? "").toLowerCase();
    if (!name || !containsPhrase(lower, name)) continue;

    const isNext = new RegExp(`next\\s+${name}`).test(lower);
    let delta = (i - now.getDay() + 7) % 7;
    // Bare weekday name meaning today is almost always the NEXT one.
    if (delta === 0) delta = 7;
    if (isNext && delta <= 7) delta += 7;

    return single(day(delta), isNext ? `next ${name}` : name, name, 0.85);
  }

  if (containsPhrase(lower, "this week")) {
    return dateEntity(dateToYMD(now), dateToYMD(day(6 - now.getDay())), "this week", "this week", 0.8);
  }
  if (containsPhrase(lower, "next week")) {
    const start = day(7 - now.getDay());
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return dateEntity(dateToYMD(start), dateToYMD(end), "next week", "next week", 0.8);
  }

  return undefined;
}

function dateEntity(
  ymd: string,
  endYmd: string,
  label: string,
  sourceText: string,
  confidence: number,
): ResolvedEntity<"date", DateRef> {
  return {
    kind: "date",
    value: { ymd, endYmd, label },
    confidence,
    sourceText,
    label,
  };
}

// ==================== TIME OF DAY ====================

export function resolveTimeOfDay(
  message: string,
): ResolvedEntity<"timeOfDay", TimeOfDayRef> | undefined {
  const lower = message.toLowerCase();
  const bands: Record<TimeOfDayRef["band"], [number, number]> = {
    morning: [6, 12],
    afternoon: [12, 17],
    evening: [17, 22],
  };
  for (const [band, [startHour, endHour]] of Object.entries(bands)) {
    if (containsPhrase(lower, band)) {
      return {
        kind: "timeOfDay",
        value: { band: band as TimeOfDayRef["band"], startHour, endHour },
        confidence: 0.9,
        sourceText: band,
        label: band,
      };
    }
  }
  return undefined;
}

// ==================== BOOKING ====================

/**
 * Resolves "my nail appointment", "Friday's booking", "the one with Lola"
 * against bookings already in memory (no refetch).
 *
 * Returns candidates when several match equally well — the engine turns that
 * into a "which one?" question instead of guessing. Scoping to UPCOMING by
 * default is deliberate: "my nail appointment" almost always means the one
 * that hasn't happened yet.
 */
export function resolveBooking(
  message: string,
  bookings: ConfirmedBooking[],
  now: Date,
  hints: { service?: ServiceRef; date?: DateRef; providerName?: string },
): {
  resolved?: ResolvedEntity<"booking", ConfirmedBooking>;
  ambiguous?: AmbiguousEntity<"booking">;
} {
  const lower = message.toLowerCase();
  const upcoming = bookings
    .filter((b) => b.status === BookingStatus.UPCOMING)
    .sort((a, b) =>
      a.bookingDate === b.bookingDate
        ? a.bookingTime.localeCompare(b.bookingTime)
        : a.bookingDate.localeCompare(b.bookingDate),
    );
  if (upcoming.length === 0) return {};

  const scored = upcoming
    .map((b) => {
      let score = 0;
      if (hints.providerName && b.providerName.toLowerCase().includes(hints.providerName.toLowerCase())) {
        score += 0.5;
      }
      if (hints.service) {
        const hay = `${b.serviceName} ${b.providerService}`.toLowerCase();
        if (hints.service.specific && hay.includes(hints.service.specific.toLowerCase())) score += 0.45;
        else if (hay.includes(hints.service.category.toLowerCase())) score += 0.3;
      }
      if (hints.date && b.bookingDate >= hints.date.ymd && b.bookingDate <= hints.date.endYmd) {
        score += 0.4;
      }
      if (containsPhrase(lower, b.providerName.toLowerCase())) score += 0.5;
      return { booking: b, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const label = (b: ConfirmedBooking) =>
    `${b.serviceName} with ${b.providerName}, ${formatShortDate(b.bookingDate)}`;

  // "Next" is a real distinguishing instruction: the upcoming list is
  // chronological, so "my next appointment" always means its first record.
  // Only genuinely generic booking references need a chooser with several.
  if (scored.length === 0) {
    const next = /\bnext\b.*\b(booking|appointment|appt)\b|\b(booking|appointment|appt)\b.*\bnext\b/.test(lower);
    if (next) {
      const first = upcoming[0]!;
      return {
        resolved: {
          kind: "booking",
          value: first,
          confidence: 0.95,
          sourceText: "your next appointment",
          label: label(first),
        },
      };
    }

    const generic = /\b(my|next|upcoming|the)\b.*\b(booking|appointment|appt)\b/.test(lower);
    if (!generic) return {};

    const only = upcoming[0]!;
    if (upcoming.length === 1) {
      return {
        resolved: {
          kind: "booking",
          value: only,
          confidence: 0.9,
          sourceText: "your booking",
          label: label(only),
        },
      };
    }

    return {
      ambiguous: {
        kind: "booking",
        sourceText: message,
        candidates: upcoming.slice(0, 4).map((b) => ({
          kind: "booking" as const,
          value: b,
          confidence: 0.4,
          sourceText: message,
          label: label(b),
        })),
      },
    };
  }

  const top = scored[0]!;
  const rivals = scored.filter((s) => s.score >= top.score - 0.05);

  // A near-tie is genuine ambiguity — ask rather than pick.
  if (rivals.length > 1) {
    return {
      ambiguous: {
        kind: "booking",
        sourceText: message,
        candidates: rivals.slice(0, 4).map((r) => ({
          kind: "booking" as const,
          value: r.booking,
          confidence: r.score,
          sourceText: message,
          label: label(r.booking),
        })),
      },
    };
  }

  return {
    resolved: {
      kind: "booking",
      value: top.booking,
      confidence: Math.min(0.95, 0.55 + top.score),
      sourceText: message,
      label: label(top.booking),
    },
  };
}

// ==================== PROVIDER ====================

/**
 * Resolves a provider by name, or "my usual" / "the one I saw last".
 *
 * Goes through databaseService (never Supabase directly) so `has_gone_live`
 * gating stays server-enforced — searchProviders already applies it.
 */
export async function resolveProvider(
  message: string,
  bookings: ConfirmedBooking[],
  service?: ResolvedEntity<"service", ServiceRef>,
  options: ResolveOptions = {},
): Promise<{
  resolved?: ResolvedEntity<"provider", ProviderRef>;
  ambiguous?: AmbiguousEntity<"provider">;
}> {
  const lower = message.toLowerCase();

  // "my usual" / "my regular" → most-booked provider in history.
  if (/\b(my usual|my regular|the usual|my go[- ]?to)\b/.test(lower)) {
    const counts = new Map<string, number>();
    for (const b of bookings) {
      counts.set(b.providerName, (counts.get(b.providerName) ?? 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top) {
      const match = await lookupProviderByName(top[0]);
      if (match) {
        return {
          resolved: { ...match, confidence: 0.8, sourceText: "my usual", label: top[0] },
        };
      }
    }
    // Fall through: bookmarks are the next-best read of "my usual".
    try {
      const marks = await getBookmarkedProviders();
      const first = marks[0];
      if (marks.length === 1 && first) {
        return {
          resolved: {
            kind: "provider",
            value: { slug: first.slug, dbId: first.id, displayName: first.display_name },
            confidence: 0.7,
            sourceText: "my usual",
            label: first.display_name,
          },
        };
      }
    } catch {
      // Bookmarks are a nicety here; failing to read them shouldn't break
      // provider resolution overall.
    }
  }

  // Names already known from booking history — cheapest and most reliable.
  for (const b of bookings) {
    if (containsPhrase(lower, b.providerName.toLowerCase())) {
      const match = await lookupProviderByName(b.providerName);
      if (match) {
        return {
          resolved: { ...match, confidence: 0.9, sourceText: b.providerName, label: b.providerName },
        };
      }
    }
  }

  const { candidates, askedName } = nameCandidates(message, service, options);
  for (const cand of candidates) {
    try {
      const found = await searchProviders(cand);
      // searchProviders also matches menus and about text. For a name read
      // out of "what does X offer", only a name match counts.
      const rows = cand === askedName ? found.filter((r) => byName(r.display_name, cand)) : found;
      if (rows.length === 1 && rows[0]) {
        const r = rows[0];
        return {
          resolved: {
            kind: "provider",
            value: { slug: r.slug, dbId: r.id, displayName: r.display_name },
            confidence: 0.85,
            sourceText: cand,
            label: r.display_name,
          },
        };
      }
      if (rows.length > 1) {
        return {
          ambiguous: {
            kind: "provider",
            sourceText: cand,
            candidates: rows.slice(0, 4).map((r) => ({
              kind: "provider" as const,
              value: { slug: r.slug, dbId: r.id, displayName: r.display_name },
              confidence: 0.5,
              sourceText: cand,
              label: r.display_name,
            })),
          },
        };
      }
    } catch {
      // A failed name lookup just means "couldn't resolve a provider" — the
      // capability layer decides how to degrade, per the databaseService
      // contract that callers own degradation.
    }
  }

  // Nothing has that name exactly, so it may be misspelt: "reesselashes"
  // for Reeslashess. Read against every live provider's name.
  if (askedName) {
    try {
      const near = nearestProviderNames(askedName, await getProviders());
      if (near.length === 1 && near[0]) {
        const r = near[0];
        return {
          resolved: {
            kind: "provider",
            value: { slug: r.slug, dbId: r.id, displayName: r.display_name },
            confidence: 0.75,
            sourceText: askedName,
            label: r.display_name,
          },
        };
      }
      if (near.length > 1) {
        return {
          ambiguous: {
            kind: "provider",
            sourceText: askedName,
            candidates: near.slice(0, 4).map((r) => ({
              kind: "provider" as const,
              value: { slug: r.slug, dbId: r.id, displayName: r.display_name },
              confidence: 0.5,
              sourceText: askedName,
              label: r.display_name,
            })),
          },
        };
      }
    } catch {
      // Same as above: no provider resolved, the capability degrades.
    }
  }

  return {};
}

// ==================== LISTING ====================

/**
 * A business not on CERVICED yet, named where no live provider has that
 * name: "what does jaiistyledit offer", "tell me about Nails by Sarah". Run
 * only after resolveProvider found nobody, so a live provider's name always
 * wins.
 *
 * How sure the name has to be depends on where it came from:
 *  - from a name frame ("what does X offer") or the reply to "which one?",
 *    the listing's name or handle has to contain it, and a misspelling is
 *    read against every listing's name, as for providers;
 *  - from a capitalised word or "find X", it has to BE the name or handle
 *    ("Knotless" finds no listing called "Knotless Queen"), so a treatment
 *    word is never mistaken for a business.
 * A name that's also the treatment asked about ("tell me about lash lifts")
 * has to be the whole name too.
 */
export async function resolveListing(
  message: string,
  service?: ResolvedEntity<"service", ServiceRef>,
  options: ResolveOptions = {},
): Promise<{
  resolved?: ResolvedEntity<"listing", ListingRef>;
  ambiguous?: AmbiguousEntity<"listing">;
}> {
  const { candidates, askedName, reply } = nameCandidates(message, service, options);
  const treatment = service ? compactName(service.value.specific ?? service.sourceText) : "";
  // One read per candidate, together; then judged in order, first fit wins.
  const reads = await Promise.all(
    candidates.map(async (cand): Promise<DirectoryListingRow[] | null> => {
      try {
        return await findDirectoryListingsByName(cand);
      } catch {
        return null;
      }
    }),
  );
  for (const [i, cand] of candidates.entries()) {
    // A failed read is the same as a failed provider lookup: nothing
    // resolved, and the capability degrades.
    const rows = reads[i];
    if (!rows) continue;
    const explicit = cand === askedName || cand === reply;
    const strict = !explicit || (treatment.length > 0 && compactName(cand).includes(treatment));
    const same = rows.filter((r) => sameListingName(r, cand));
    const hits = strict ? same : rows.filter((r) => listingByName(r, cand));
    const pick = same.length === 1 ? same : hits;
    if (pick.length === 1 && pick[0]) return { resolved: listingEntity(pick[0], cand, 0.85) };
    if (pick.length > 1) {
      return {
        ambiguous: {
          kind: "listing",
          sourceText: cand,
          candidates: pick.slice(0, 4).map((r) => listingEntity(r, cand, 0.5)),
        },
      };
    }
  }

  // Misspelt: "jaistyledit" for Jaiistyledit. Read against every listing's
  // name, the way nearestProviderNames reads live providers'.
  const typed = reply ?? askedName;
  // Short words are never compared (nearestProviderNames needs five letters),
  // so they don't cost a read of every listing.
  if (
    typed &&
    compactName(typed).length >= 5 &&
    !(treatment.length > 0 && compactName(typed).includes(treatment))
  ) {
    try {
      const near = nearestProviderNames(typed, await getDirectoryListings(""));
      if (near.length === 1 && near[0]) return { resolved: listingEntity(near[0], typed, 0.75) };
      if (near.length > 1) {
        return {
          ambiguous: {
            kind: "listing",
            sourceText: typed,
            candidates: near.slice(0, 4).map((r) => listingEntity(r, typed, 0.5)),
          },
        };
      }
    } catch {
      // As above.
    }
  }
  return {};
}

function listingEntity(r: DirectoryListingRow, sourceText: string, confidence: number): ResolvedEntity<"listing", ListingRef> {
  return {
    kind: "listing",
    value: { id: r.id, displayName: r.display_name },
    confidence,
    sourceText,
    label: r.display_name,
  };
}

/** Is `typed` the listing's whole name or Instagram handle, spaces aside? */
function sameListingName(r: DirectoryListingRow, typed: string): boolean {
  const t = compactName(typed.replace(/^@+/, ""));
  return t.length >= 3 && (compactName(r.display_name) === t || compactName(r.instagram ?? "") === t);
}

/** Is `typed` part of the listing's name or Instagram handle? */
function listingByName(r: DirectoryListingRow, typed: string): boolean {
  return byName(r.display_name, typed) || byName(r.instagram ?? "", typed.replace(/^@+/, ""));
}

/** Words that sit where a name goes but are never one: a provider search
 *  for them would return a category, not a person. */
const GENERIC_SEARCH_TERMS = new Set([
  "someone", "anyone", "provider", "beautician", "stylist", "salon",
  "nail", "nails", "hair", "makeup", "lashes", "brows", "aesthetics",
]);

/**
 * The words in a message that might be a provider's (or a listing's) name,
 * in the order to try them, plus the two that come from an unmistakable name
 * frame: the name in "what does X offer" (`askedName`) and the whole reply to
 * "Which provider do you mean?" (`reply`).
 */
function nameCandidates(
  message: string,
  service: ResolvedEntity<"service", ServiceRef> | undefined,
  options: ResolveOptions,
): { candidates: string[]; askedName?: string; reply?: string } {
  // Capitalised words remain useful, but people
  // do not reliably capitalise names in chat ("i'm looking for lola studio").
  // Pull the object of an explicit provider-search phrase as a second,
  // multi-word candidate so natural lowercase requests reach the same live,
  // has_gone_live-gated database lookup.
  //
  // A place is never a provider's name: "lash techs in Ealing" searched
  // "Ealing", which matched the one provider based there (an aesthetician),
  // and "nail techs in London" matched so many it asked which one was meant.
  const placeWords = new Set(placeInAsk(message)?.label.toLowerCase().split(/\s+/) ?? []);
  const candidates = (message.match(/\b[A-Z][a-zA-Z'’&]{2,}\b/g) ?? []).filter(
    (w) => !SENTENCE_OPENERS.has(w.toLowerCase().replace(/['’]s$/, "")) && !placeWords.has(w.toLowerCase()),
  );
  const searchObject = message.match(
    /\b(?:looking for|search(?:ing)? for|find(?: me)?|show me)\s+([^?!.,]{2,80})/i,
  )?.[1];
  // "find me a nail tech in Ealing": the place clause goes, leaving the
  // service, which the check below then recognises as not a name.
  const namedSearch = (placeWords.size > 0 ? searchObject?.replace(/\s+(?:in|near|around|close to)\s+.*$/i, "") : searchObject)
    ?.trim()
    .replace(/^(?:a|an|the)\s+/i, "")
    .replace(/^(?:provider\s+)?(?:called|named)\s+/i, "")
    .replace(/^(?:provider|beautician|stylist|salon)\s+/i, "")
    .replace(/\s+(?:provider|beautician|stylist|salon)$/i, "")
    .trim();
  const genericSearchTerms = GENERIC_SEARCH_TERMS;
  if (
    namedSearch &&
    namedSearch.split(/\s+/).length <= 6 &&
    !genericSearchTerms.has(namedSearch.toLowerCase()) &&
    namedSearch.toLowerCase() !== service?.sourceText.toLowerCase()
  ) {
    candidates.push(namedSearch);
  }

  // "what does reeslashess offer", "how much does lola studio charge",
  // "kai brows menu": the words in the name's place, typed in any case. Only
  // ever matched against providers' NAMES (see byName below), never their
  // menus, so "what does a lash lift do" can't turn into a provider.
  const asked = nameInAsk(message);
  const askedName = asked && !genericSearchTerms.has(asked.toLowerCase()) ? asked : undefined;
  if (askedName && askedName.toLowerCase() !== service?.sourceText.toLowerCase()) {
    candidates.push(askedName);
  }

  // Becca just asked "Which provider do you mean?", so the reply itself is
  // the name — typed in lower case or not. Tried FIRST: searching "Lola" on
  // its own can match several providers when "Lola Studio" was typed, which
  // sent a tapped "Lola Studio" option straight back to "which did you mean?".
  let reply: string | undefined;
  if (options.expectingProvider) {
    const typed = message
      .trim()
      .replace(/[?!.,]+$/g, "")
      .replace(/^(?:it'?s|its|the one called|called)\s+/i, "")
      .replace(/\s+please$/i, "")
      .trim();
    if (
      typed.length >= 2 &&
      !genericSearchTerms.has(typed.toLowerCase()) &&
      typed.toLowerCase() !== service?.sourceText.toLowerCase()
    ) {
      candidates.unshift(typed);
      reply = typed;
    }
  }

  const unique = [...new Set(candidates.map((value) => value.trim()).filter(Boolean))];
  return { candidates: unique, ...(askedName ? { askedName } : {}), ...(reply ? { reply } : {}) };
}

/** Letters and digits only, lower case: "Lola Studio" → "lolastudio". */
function compactName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Is `typed` part of the provider's name, spaces or not? */
function byName(displayName: string, typed: string): boolean {
  const name = compactName(displayName);
  const t = compactName(typed);
  return t.length >= 3 && name.includes(t);
}

// Words that sit in a name's place but are never one.
const NOT_A_NAME = new Set([
  "they", "she", "he", "you", "u", "it", "them", "her", "him", "we", "i",
  "this", "that", "this one", "that one", "this provider", "that provider",
  "this place", "that place", "people", "most people",
]);

/**
 * The ways people ask about one business by name, with the name in the
 * first group. Tried in order; the first that fits wins.
 */
const NAME_FRAMES: RegExp[] = [
  // "what does X offer", "how much does X charge", "what services does X have"
  /\b(?:what|how much)\s+(?:services?\s+|treatments?\s+)?(?:does|do|did|is|are)\s+(.{2,60}?)\s+(?:offer|offering|do|doing|have|charge|charging|cost|sell|provide|on offer)\b/i,
  // "what are X's hours", "what's X's instagram"
  /\bwhat(?:'s|’s| is| are)\s+(.{2,60}?)(?:'s|’s)\s+(?:opening hours|opening times|hours|instagram|insta|website|address|location|menu|prices|price list|services|rates)$/i,
  // "X's menu", "X prices", "X opening hours", "X instagram"
  /^(.{3,60}?)(?:'s|’s)?\s+(?:menu|prices|price list|services|rates|opening hours|opening times|hours|instagram|insta|website|location)$/i,
  // "tell me about X", "what do you know about X", "more info on X"
  /\b(?:tell me (?:more )?about|what do you know about|(?:more )?(?:info|information|details) (?:on|about)|anything (?:on|about))\s+(.{2,60})$/i,
  // "where is X", "where's X based"
  /\b(?:where(?:'s|’s| is| are)|whereabouts is)\s+(.{2,60}?)(?:\s+(?:based|located|from))?$/i,
  // "when is X open", "when does X open"
  /\bwhen(?:'s|’s| is| are| does| do)\s+(.{2,60}?)\s+open$/i,
  // "is X on CERVICED", "can I book X on here"
  /\b(?:is|are)\s+(.{2,60}?)\s+(?:on cerviced|on here|on the app|bookable)\b/i,
  // "how do I book X", "can I book with X"
  /\b(?:how (?:do|can) i|can i|where (?:do|can) i)\s+book(?:\s+in)?(?:\s+with|\s+at)?\s+(.{2,60})$/i,
  // "who is X"
  /^who(?:'s|’s| is| are)\s+(.{2,60})$/i,
];

/** A name never starts with these: "where is my booking", "can I book for
 *  Saturday", "who is free tomorrow", and "what are their hours" read
 *  whole by the "X hours" frame. */
const NOT_A_NAME_START =
  /^(?:my|your|our|their|his|her|for|on|in|at|to|this|next|tomorrow|today|tonight|free|available|open|best|good|near|nearest|closest|cheapest|someone|anyone|somebody|anybody|what|whats|what's|how|when|where|who|which|why|do|does|can|could|is|are|i|i'm|im|show|tell|give|find)\b/i;

/**
 * The name in "what does X offer", "how much does X charge", "X's menu",
 * "tell me about X", "where is X", "what are X's hours", "is X on CERVICED",
 * "how do I book X". Lower case or not, with a stray article dropped ("what
 * does reeslashess a offer"). Undefined when there's no such frame or the
 * words are a pronoun.
 */
export function nameInAsk(message: string): string | undefined {
  const ask = message.trim().replace(/[?!.]+$/, "").trim();
  let asked: string | undefined;
  for (const frame of NAME_FRAMES) {
    asked = ask.match(frame)?.[1];
    if (asked) break;
  }
  const name = asked
    ?.replace(/^(?:a|an|the)\s+/i, "")
    .replace(/\s+(?:a|an|the)$/i, "")
    .replace(/\s+(?:please|on here|on cerviced)$/i, "")
    .trim();
  if (!name || name.length < 3 || name.split(/\s+/).length > 5) return undefined;
  if (NOT_A_NAME.has(name.toLowerCase()) || NOT_A_NAME_START.test(name)) return undefined;
  return name;
}

/**
 * Live providers whose name is a slip or two from what was typed. The slips
 * allowed grow with the length (one up to seven letters, two up to ten,
 * three beyond), the first letter has to match, and only the closest count:
 * two equally close come back together, for Becca to ask which.
 *
 * Names only, never slugs: a slug can be short and unrelated to the name
 * (Styledbyarii's is "styled", so "what does styles cost" found her).
 */
function nearestProviderNames<T extends { display_name: string }>(
  typed: string,
  providers: T[],
): T[] {
  const t = compactName(typed);
  if (t.length < 5) return [];
  const allowed = t.length <= 7 ? 1 : t.length <= 10 ? 2 : 3;
  let best = Infinity;
  let nearest: T[] = [];
  for (const p of providers) {
    const name = compactName(p.display_name);
    if (name[0] !== t[0]) continue;
    const d = typoDistance(t, name);
    if (d > allowed) continue;
    if (d < best) {
      best = d;
      nearest = [p];
    } else if (d === best) {
      nearest.push(p);
    }
  }
  return nearest;
}

async function lookupProviderByName(
  name: string,
): Promise<Omit<ResolvedEntity<"provider", ProviderRef>, "confidence" | "sourceText" | "label"> | null> {
  try {
    const rows = await searchProviders(name);
    const exact = rows.find(
      (r) => r.display_name.toLowerCase() === name.toLowerCase(),
    ) ?? rows[0];
    if (!exact) return null;
    return {
      kind: "provider",
      value: { slug: exact.slug, dbId: exact.id, displayName: exact.display_name },
    };
  } catch {
    return null;
  }
}

// Capitalised words that open an ask, never a provider's name. Read as a name
// they go to the typo-tolerant search: "Rebook" corrects to "book" and
// matches every provider whose service descriptions say "book", so Becca's
// own "Rebook my last appointment" chip asked "which provider did you mean?".
// Every opening word of Becca's own ask chips belongs here
// (beccaChipOpenersNotProviders.test.ts checks them). "What's" and the like
// are read as "what".
const SENTENCE_OPENERS = new Set([
  "find", "show", "book", "cancel", "when", "what", "where", "who", "how",
  "can", "could", "would", "i", "my", "is", "are", "do", "does", "the",
  "hi", "hey", "hello", "becca", "please", "help", "any", "give", "tell",
  "rebook", "rebooking", "reschedule", "change", "move", "browse", "which",
  "compare", "cheapest", "highest", "most", "sort", "paid", "part", "not", "add",
]);

// "who does lip filler", "is there anyone that does facials", "where can i
// get a hydra peel": the treatment is whatever follows. Only these frames,
// which unmistakably ask for a person who does a THING, reach the live menus.
const TREATMENT_ASK_RE =
  /\b(?:who (?:does|do|can do|offers?)|(?:any|some)(?:one|body) (?:who|that) (?:does|do|can do|offers?)|where can i (?:get|find|book))\s+(.{3,60})$/i;

/** A search rank this good means the words are on a menu, not just near
 *  one ("brazilian blowout" ranks "Classic Bob Cut" at 0.45). */
const MENU_MATCH_RANK = 0.9;

/**
 * A treatment the catalogue doesn't know, read off the live menus: "lip
 * filler" is on Aestheticsby N's menu, so the ask is an aesthetics search for
 * lip filler, not "what are you after?". Uses Search's own gated,
 * typo-tolerant service search, so only live providers' active services
 * count. discover.find then checks each provider's menu for the words.
 */
async function resolveServiceFromMenus(
  message: string,
): Promise<ResolvedEntity<"service", ServiceRef> | undefined> {
  const asked = message.trim().replace(/[?!.]+$/, "").match(TREATMENT_ASK_RE)?.[1];
  if (!asked) return undefined;
  const treatment = parseSearchQuery(asked.replace(NEAR_ME_WORDS_RE, " ")).serviceText
    .replace(/^(?:a|an|the|some|my)\s+/i, "")
    .trim()
    .toLowerCase();
  if (treatment.length < 3 || treatment.split(/\s+/).length > 4 || /^(?:it|that|this|them|one)$/.test(treatment)) {
    return undefined;
  }
  try {
    const { services } = await searchProvidersAndServices(treatment);
    const strong = services.filter((s) => s.rank >= MENU_MATCH_RANK);
    if (strong.length === 0) return undefined;
    const counts = new Map<string, number>();
    for (const s of strong) if (s.category) counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    const category = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!category) return undefined;
    return {
      kind: "service",
      value: { category, specific: treatment },
      confidence: 0.7,
      sourceText: treatment,
      label: treatment,
    };
  } catch {
    // An unreadable menu search is the same as no match: the engine then
    // asks what they're after, exactly as it did before this lookup.
    return undefined;
  }
}

const NEAR_ME_WORDS_RE = /\b(?:near me|nearby|close to me|around me|in my area)\b/gi;

// ==================== ORCHESTRATION ====================

/** Resolves every entity in one message. Ordering matters: service/date/provider feed booking resolution. */
/** What the conversation tells the resolver to expect. */
export interface ResolveOptions {
  /**
   * Becca has just asked which provider: read the whole (short) reply as a
   * name, not only its capitalised words. Set by the engine, never guessed.
   */
  expectingProvider?: boolean;
}

export async function resolveEntities(
  message: string,
  bookings: ConfirmedBooking[],
  now: Date,
  options: ResolveOptions = {},
): Promise<EntityBag> {
  const service = resolveService(message) ?? await resolveServiceFromMenus(message);
  const date = resolveDate(message, now);
  const money = resolveMoney(message);
  const timeOfDay = resolveTimeOfDay(message);

  // Provider hits the network; everything above is pure. Run it once and
  // reuse the result for booking disambiguation.
  const providerResult = await resolveProvider(message, bookings, service, options);
  // Nobody live has the name: it may be a business not on CERVICED yet.
  const listingResult = providerResult.resolved || providerResult.ambiguous
    ? {}
    : await resolveListing(message, service, options);

  const bookingResult = resolveBooking(message, bookings, now, {
    ...(service ? { service: service.value } : {}),
    ...(date ? { date: date.value } : {}),
    ...(providerResult.resolved
      ? { providerName: providerResult.resolved.value.displayName }
      : {}),
  });

  const ambiguous: AmbiguousEntity[] = [];
  if (providerResult.ambiguous) ambiguous.push(providerResult.ambiguous);
  if (listingResult.ambiguous) ambiguous.push(listingResult.ambiguous);
  if (bookingResult.ambiguous) ambiguous.push(bookingResult.ambiguous);

  return {
    ...(service ? { service } : {}),
    ...(date ? { date } : {}),
    ...(money ? { money } : {}),
    ...(timeOfDay ? { timeOfDay } : {}),
    ...(providerResult.resolved ? { provider: providerResult.resolved } : {}),
    ...(listingResult.resolved ? { listing: listingResult.resolved } : {}),
    ...(bookingResult.resolved ? { booking: bookingResult.resolved } : {}),
    ...(ambiguous.length > 0 ? { ambiguous } : {}),
  };
}

// ==================== SHARED ====================

/**
 * Word-boundary-aware containment.
 *
 * Plain `.includes()` matched "mani" inside "manicure" and, worse, "tint"
 * inside "maintenance" — the kind of silent mismatch that made the old
 * matcher unpredictable. Multi-word phrases still match as a unit.
 */
export function containsPhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(haystack);
}
