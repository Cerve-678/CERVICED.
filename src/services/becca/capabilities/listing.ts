// Becca on one business that isn't on CERVICED yet (a directory listing):
// "what does jaiistyledit offer", "tell me about Nails by Sarah", "what are
// their hours", "where are they", "how do I book them".
//
// She answers from exactly what the listing's own page shows
// (directoryListingService.getDirectoryListingDetail): what they do, where,
// their menu and prices as read from their booking page, their hours, when
// they put slots out, their Instagram. What a listing can't have here
// (reviews, free times, booking in the app) she says plainly she can't see,
// and every answer says they aren't on CERVICED, the way the listing page's
// notice does (listingNotice, Client Terms §6, LEGAL-COMPLIANCE-NOTES §29).

import { getDirectoryListingDetail, type DirectoryListingDetail, type ListingMenuService } from "../../directoryListingService";
import {
  listingCategoryLabel,
  listingInstagramUrl,
  listingLink,
  listingSpecialities,
} from "../../../features/providers/directoryListings";
import {
  listingAboutText,
  listingHours,
  listingMenuReadDate,
  listingPlaceLine,
  listingServiceDuration,
  listingServicePrice,
  listingSummaryLine,
} from "../../../features/providers/listing-page/listingPage";
import type { Provider } from "../../ProviderDataService";
import type { AnswerCardRow, Capability, CapabilityResult, ChatSuggestion, EntityBag } from "../types";
import { menuNeedles } from "../serviceCatalogue";
import { askChip, navChip, possessive } from "./shared";

/** What the ask is about, read from its words. */
export type ListingFocus = "free" | "reviews" | "hours" | "where" | "menu" | "book" | "overview";

/**
 * The one thing asked, so the answer leads with it. Checked in this order:
 * "when are they free" is about free times though it has "when"; "how much
 * to book" is about prices though it has "book".
 */
export function listingFocus(ask: string, entities: Pick<EntityBag, "service">): ListingFocus {
  const a = ask.toLowerCase();
  if (/\b(?:free|availability|available|slots? (?:left|open)|next (?:slot|opening|appointment))\b/.test(a)) return "free";
  if (/\b(?:reviews?|rated|rating|ratings|any good|what do people say|recommended)\b/.test(a)) return "reviews";
  if (/\b(?:hours|opening times|open|opens|close|closes|closing)\b/.test(a)) return "hours";
  if (/\b(?:menu|prices?|price list|cost|costs|charge|charges|how much|services|treatments|offer|offers|rates)\b|£/.test(a)) return "menu";
  if (entities.service && !/\bwhere\b/.test(a)) return "menu";
  if (/\b(?:where|whereabouts|address|located|location|based|postcode)\b/.test(a)) return "where";
  if (/\b(?:book|booking|contact|get in touch|message|dm|instagram|insta|website|link|on cerviced|on here|on the app)\b/.test(a)) return "book";
  return "overview";
}

/** How to book them, as their page says it. Mirrors listingNotice. */
function howToBook(l: DirectoryListingDetail): string {
  if (listingLink(l.website)) return "You book on their own page, which CERVICED doesn't run.";
  if (listingInstagramUrl(l.instagram)) return "To book, get in touch with them on Instagram.";
  return "I haven't got a link to book them.";
}

const NOT_HERE = "They're not on CERVICED yet, so you can't book them in the app.";

/** "£45", or "from £45" when their page says "from". */
function priceTag(s: ListingMenuService, currency: "GBP" | "EUR"): string | undefined {
  const price = listingServicePrice(s, currency);
  if (!price) return undefined;
  return s.priceFrom && s.price != null ? `from ${price}` : price;
}

/** "£45" or "£45–£180" across the menu's plain prices; null with none. */
function priceSpan(services: ListingMenuService[], currency: "GBP" | "EUR"): string | null {
  const prices = services.map((s) => s.price).filter((p): p is number => p != null && p > 0);
  if (prices.length === 0) return null;
  const at = (p: number) => listingServicePrice({ ...services[0]!, price: p }, currency)!;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? at(min) : `${at(min)}–${at(max)}`;
}

/** The listing as a row that opens its page, with its logo. */
function listingRow(l: DirectoryListingDetail, place: string | null): AnswerCardRow {
  const provider: Provider = {
    // Its uuid, not a slug: ProviderProfile opens the listing page for it.
    id: l.id,
    name: l.displayName,
    service: l.serviceCategory,
    logo: l.logoUrl ? { uri: l.logoUrl } : null,
    ...(l.locationText != null ? { location: l.locationText } : {}),
  };
  return { title: l.displayName, detail: `${place ? `${place} · ` : ""}not on CERVICED yet`, provider };
}

/** Their hours as card rows, and when they put new slots out. */
function hoursRows(l: DirectoryListingDetail): AnswerCardRow[] {
  const { rows, ownWords } = listingHours(l.menu?.openingHours ?? [], l.hoursInTheirWords);
  return [
    ...rows.map((r) => ({ title: r.days, tag: r.times })),
    ...ownWords.map((w) => ({ title: w })),
  ];
}

function slotReleaseLine(l: DirectoryListingDetail): string {
  const words = l.slotRelease?.trim();
  return words ? ` When they put new slots out, in their words: “${words}”.` : "";
}

/** The first sentence of their own words, cut to a readable length. */
function shortAbout(text: string): string {
  const first = text.trim().split(/(?<=[.!?])\s+/)[0] ?? text.trim();
  return first.length > 160 ? `${first.slice(0, 157).trimEnd()}…` : first;
}

/**
 * The services the asked treatment names, by name or by section: by the
 * client's own word first ("frontal"), and only when none has it by the
 * treatment's wider words (a frontal is a wig install, but so is a closure).
 */
function namedServices(l: DirectoryListingDetail, entities: Pick<EntityBag, "service">): ListingMenuService[] {
  const service = entities.service;
  if (!service || !l.menu) return [];
  const has = (words: string[]) =>
    l.menu!.services.filter((s) => {
      const text = `${s.name} ${s.section ?? ""}`.toLowerCase();
      return words.some((w) => w.length > 0 && text.includes(w));
    });
  const typed = has([service.sourceText.toLowerCase().replace(/s$/, "")]);
  if (typed.length > 0 || !service.value.specific) return typed;
  return has(menuNeedles(service.value.category, service.value.specific).map((w) => w.toLowerCase()));
}

/** The ask with the business's name taken out, however it was typed. */
export function withoutName(ask: string, ...names: string[]): string {
  let rest = ask;
  for (const name of names) {
    const escaped = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (escaped) rest = rest.replace(new RegExp(escaped, "ig"), " ");
  }
  return rest.replace(/\s+/g, " ").trim();
}

/** The answer itself, from what was asked and what their page has. */
export function listingAnswer(
  l: DirectoryListingDetail,
  focus: ListingFocus,
  entities: Pick<EntityBag, "service">,
  now: Date = new Date(),
): Omit<CapabilityResult, "suggestions"> {
  const name = `**${l.displayName}**`;
  const names = `**${possessive(l.displayName)}**`;
  const place = listingPlaceLine(l.locationText, l.postcodeDistrict);
  // The kind of work is the card's "What they do" row, so the band says
  // only the trade and where.
  const summary = listingSummaryLine([listingCategoryLabel(l.serviceCategory), place]);
  const book = howToBook(l);
  const title = l.displayName.toUpperCase();
  const work = [`Opened ${possessive(l.displayName)} listing`];

  if (focus === "menu") {
    if (!l.menu) {
      return {
        text: `I haven't got ${names} prices. They're on their own page. ${NOT_HERE} ${book}`,
        card: { title, meta: summary, rows: [listingRow(l, place)] },
        work,
      };
    }
    const { services, currency, readAt } = l.menu;
    const named = namedServices(l, entities);
    const asked = entities.service?.sourceText.toLowerCase();
    const menu = [...named, ...services.filter((s) => !named.includes(s))];
    const n = services.length;
    const lead = asked
      ? named.length > 0
        ? `Yes, ${name} lists ${asked}.`
        : `I can't see ${asked} on ${names} menu. Here's what it lists.`
      : `${names} booking page lists **${n}** service${n === 1 ? "" : "s"}.`;
    const read = listingMenuReadDate(readAt, now);
    return {
      text: `${lead} Prices from their booking page on ${read}. They can change, so check on their page. ${NOT_HERE} ${book}`,
      card: {
        title: `${title} · MENU`,
        meta: `${n} service${n === 1 ? "" : "s"}`,
        rows: menu.slice(0, 6).map((s) => {
          const tag = priceTag(s, currency);
          const duration = listingServiceDuration(s.durationMin);
          return { title: s.name, ...(duration ? { detail: duration } : {}), ...(tag ? { tag } : {}) };
        }),
        ...(n > 6 ? { footer: `${n - 6} more on their page` } : {}),
      },
      work: [...work, `Read their menu: ${n} service${n === 1 ? "" : "s"}`],
    };
  }

  if (focus === "hours") {
    const rows = hoursRows(l);
    return {
      text: rows.length > 0
        ? `${names} opening hours, from their page.${slotReleaseLine(l)} ${NOT_HERE} ${book}`
        : `I haven't got ${names} opening hours.${slotReleaseLine(l)} ${NOT_HERE} ${book}`,
      card: rows.length > 0
        ? { title: `${title} · HOURS`, rows }
        : { title, meta: summary, rows: [listingRow(l, place)] },
      work,
    };
  }

  if (focus === "where") {
    return {
      text: place
        ? `${name} is in ${place}. ${NOT_HERE} ${book}`
        : `I haven't got where ${name} is. ${NOT_HERE} ${book}`,
      card: { title, meta: summary, rows: [listingRow(l, place)] },
      work,
    };
  }

  if (focus === "free" || focus === "reviews") {
    const cant = focus === "free"
      ? `I can't see when ${name} is free: they're not on CERVICED yet, so their diary isn't here.${slotReleaseLine(l)}`
      : `I can't see reviews for ${name}: they're not on CERVICED yet, so nobody has reviewed them here.`;
    const rows = focus === "free" ? hoursRows(l) : [];
    return {
      text: `${cant} ${book}`,
      card: rows.length > 0
        ? { title: `${title} · HOURS`, rows }
        : { title, meta: summary, rows: [listingRow(l, place)] },
      work,
    };
  }

  const handle = l.instagram?.trim().replace(/^@+/, "");
  if (focus === "book") {
    return {
      text: `You can't book ${name} in the app: they haven't joined CERVICED yet. ${book}${handle ? ` Their Instagram is @${handle}.` : ""}`,
      card: { title, meta: summary, rows: [listingRow(l, place)] },
      work,
    };
  }

  // Everything their page has, briefly.
  const does = listingSpecialities(l.customServiceType);
  const about = listingAboutText(l.menu?.about, l.aboutText);
  const span = l.menu ? priceSpan(l.menu.services, l.menu.currency) : null;
  const hours = hoursRows(l);
  const rows: AnswerCardRow[] = [
    listingRow(l, place),
    ...(does.length > 0 ? [{ title: "What they do", detail: does.join(", ") }] : []),
    ...(l.menu
      ? [{ title: "Menu", detail: `${l.menu.services.length} service${l.menu.services.length === 1 ? "" : "s"}`, ...(span ? { tag: span } : {}) }]
      : []),
    ...(hours[0] ? [{ title: "Hours", detail: hours.slice(0, 2).map((h) => (h.tag ? `${h.title} ${h.tag}` : h.title)).join(" · ") }] : []),
    ...(l.slotRelease?.trim() ? [{ title: "New slots", detail: l.slotRelease.trim() }] : []),
    ...(l.hairTypes?.trim() ? [{ title: "Hair types", detail: l.hairTypes.trim() }] : []),
    ...(handle ? [{ title: "Instagram", detail: `@${handle}` }] : []),
  ];
  const where = place ? ` They're in ${place}.` : "";
  const menuLine = l.menu
    ? ` Their booking page lists **${l.menu.services.length}** service${l.menu.services.length === 1 ? "" : "s"}${span ? `, ${span.includes("–") ? span.replace("–", " to ") : span}` : ""}.`
    : "";
  const words = about ? ` About them: “${shortAbout(about)}”` : "";
  return {
    text: `${name} isn't on CERVICED yet.${where}${menuLine}${words} ${book}`,
    card: { title, meta: summary, rows },
    work: l.menu ? [...work, `Read their menu: ${l.menu.services.length} services`] : work,
  };
}

/** What to ask next: whichever parts of their page this answer didn't show. */
function nextAsks(l: DirectoryListingDetail, focus: ListingFocus): ChatSuggestion[] {
  const chips: ChatSuggestion[] = [
    navChip("page", "See their page", "ProviderProfile", { providerId: l.id, source: "becca" }),
  ];
  if (focus !== "menu" && l.menu) chips.push(askChip("prices", "Their prices", `What does ${l.displayName} charge?`));
  const hasHours = hoursRows(l).length > 0;
  if (focus !== "hours" && focus !== "free" && hasHours) {
    chips.push(askChip("hours", "Their hours", `What are ${possessive(l.displayName)} hours?`));
  }
  if (focus !== "where" && focus !== "overview" && l.locationText) {
    chips.push(askChip("where", "Where are they?", `Where is ${l.displayName}?`));
  }
  chips.push(askChip("on-cerviced", "Someone on CERVICED", `Find ${listingCategoryLabel(l.serviceCategory).toLowerCase()}`));
  return chips.slice(0, 4);
}

export const listingInfo: Capability = {
  id: "discover.listing",
  hat: "client",
  describe:
    "Everything known about a business not on CERVICED yet: what it does, its menu and prices, its hours, where it is and how to book it",
  thinking: ({ entities }) => [
    entities.listing ? `Opening ${possessive(entities.listing.value.displayName)} listing…` : "Opening their listing…",
  ],
  // The same asks people make about a provider, which they make about a
  // listing too. Only ever wins with a listing named (or carried from the
  // turn before), since it needs one.
  phrases: [
    "tell me about", "more about", "what do you know about", "who are they",
    "what do they offer", "what do they do", "their services", "their prices",
    "how much do they charge", "what do they charge", "price list", "menu",
    "what does * offer", "what does * do", "what does * charge", "what does * have",
    "how much does * charge", "what services does * offer",
    "prices", "price", "services", "rates", "cost",
    "opening hours", "their hours", "hours", "when are they open", "when do they open",
    "where are they", "where is", "where are they based", "address", "location",
    "instagram", "website", "how do i book", "can i book", "book with them",
    "is * on cerviced", "on cerviced",
    "when are they free", "availability", "next available",
    "reviews", "what do people say",
  ],
  needs: [{ kind: "listing", required: true }],
  answersBare: "listing",
  // Its phrases are the provider questions' too: with no listing named,
  // "what are the reviews like" has to ask which provider, not tie here.
  onlyWith: "listing",
  async run({ now, entities, rawMessage }): Promise<CapabilityResult> {
    const ref = entities.listing!.value;
    const listing = await getDirectoryListingDetail(ref.id);
    if (!listing) {
      return {
        text: `I can't find ${ref.displayName} any more. They may have joined CERVICED, or been taken down.`,
        suggestions: [askChip("search", "Search for them", `Find ${ref.displayName}`)],
      };
    }
    // Read the ask without the business's own name: "Open Nails" isn't a
    // question about opening hours, and the "lash" in "Lash Lounge" isn't
    // a treatment asked about.
    const rest = withoutName(rawMessage, entities.listing!.sourceText, ref.displayName);
    const service = entities.service && rest.toLowerCase().includes(entities.service.sourceText.toLowerCase())
      ? { service: entities.service }
      : {};
    const focus = listingFocus(rest, service);
    return { ...listingAnswer(listing, focus, service, now), suggestions: nextAsks(listing, focus) };
  },
};
