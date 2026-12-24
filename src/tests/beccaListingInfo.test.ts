import { converse } from "../services/becca/engine";
import type { ConversationContext } from "../services/becca/types";
import { getDirectoryListingDetail, type DirectoryListingDetail } from "../services/directoryListingService";
import { listingFocus, withoutName } from "../services/becca/capabilities/listing";
import { menuPhrasesFor } from "../services/becca/listingMatches";

/**
 * 2026-12-21, owner: "becca should be aware of all non cerviced listings and
 * give any info about them". She already listed them by treatment and place
 * (#1152); now she knows each one by name and answers from what its page
 * has: what they do, where, their menu and prices, hours, when they put
 * slots out, Instagram. Every answer says they aren't on CERVICED, the way
 * the listing page does, and she never claims to see free times or reviews.
 */

const LIVE = [{ id: "p1", slug: "reeslashess", display_name: "Reeslashess", service_category: "LASHES" }];

const row = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id, display_name: name, service_category: "HAIR", location_text: "Croydon, London", logo_url: null,
  custom_service_type: "Hair: Wigs, Frontals", latitude: null, longitude: null, instagram: null, ...extra,
});

const JAII = row("l-jaii", "Jaiistyledit", { instagram: "jaiistyledit" });
const GLOW_A = row("l-ga", "Glow by Amara", { service_category: "NAILS", custom_service_type: "Nails" });
const GLOW_B = row("l-gb", "Glow by Amarachi", { service_category: "NAILS", custom_service_type: "Nails" });
const KNOTLESS = row("l-kq", "Knotless Queen", { custom_service_type: "Hair: Braids" });
const CROYDON_WIGS = row("l-cw", "Croydon Hair Lab", { custom_service_type: "Hair" });
const LISTINGS = [JAII, GLOW_A, GLOW_B, KNOTLESS, CROYDON_WIGS];

const JAII_PAGE: DirectoryListingDetail = {
  id: "l-jaii",
  displayName: "Jaiistyledit",
  serviceCategory: "HAIR",
  locationText: "Croydon, London",
  logoUrl: null,
  aboutText: null,
  instagram: "jaiistyledit",
  website: "https://jaiistyledit.square.site",
  customServiceType: "Hair: Wigs, Frontals",
  menu: {
    readAt: "2026-12-17T10:00:00Z",
    currency: "GBP",
    about: "Wig installs and frontals in Croydon. Book below.",
    openingHours: ["Monday 09:00-18:00", "Tuesday 09:00-18:00"],
    addOns: [],
    services: [
      { position: 1, section: "Installs", name: "Closure Install", description: null, price: 80, priceFrom: false, priceText: null, durationMin: 120 },
      { position: 2, section: "Installs", name: "Frontal Install", description: null, price: 120, priceFrom: true, priceText: null, durationMin: 180 },
      { position: 3, section: "Extras", name: "Wash & Style", description: null, price: 45, priceFrom: false, priceText: null, durationMin: 60 },
    ],
  },
  hoursInTheirWords: [],
  slotRelease: "1st of the month 7pm",
  hairTypes: null,
  postcodeDistrict: "CR0",
};

const mockFindByName = jest.fn(async (name: string) => {
  const t = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return LISTINGS.filter((l) =>
    l.display_name.toLowerCase().replace(/[^a-z0-9]/g, "").includes(t) ||
    (l.instagram ?? "").toLowerCase().includes(t));
});
const mockAllListings = jest.fn(async () => LISTINGS);
const mockMenuMatches = jest.fn(async () => new Set<string>());
const mockSearchProviders = jest.fn(async (q: string) =>
  LIVE.filter((p) => p.display_name.toLowerCase().includes(String(q).toLowerCase())));

jest.mock("../services/databaseService", () => new Proxy({}, {
  get: (_target, key) => {
    if (key === "__esModule") return false;
    const name = String(key);
    if (name === "findDirectoryListingsByName") return mockFindByName;
    if (name === "getDirectoryListings") return mockAllListings;
    if (name === "getListingIdsMatchingMenu") return mockMenuMatches;
    if (name === "searchProviders") return mockSearchProviders;
    if (name === "getProviders") return jest.fn(async () => LIVE);
    if (name === "getProviderBySlug") {
      return jest.fn(async (slug: string) => {
        const p = LIVE.find((r) => r.slug === slug);
        return p ? { ...p, services: [{ id: "s1", name: "Classic Set", price: 45, duration_minutes: 90 }] } : null;
      });
    }
    if (name.includes("Facets")) {
      return jest.fn(async () => ({
        priceRanges: new Map(), services: new Map(), specialityText: new Map(),
        specialityLabels: new Map(), specialities: new Map(),
      }));
    }
    if (name.includes("Ranges")) return jest.fn(async () => new Map());
    if (name === "getMobileProviderDisplayNames") return jest.fn(async () => new Set());
    if (name === "getProviderLocationsByDisplayNames") return jest.fn(async () => ({}));
    return jest.fn(async () => []);
  },
}));
jest.mock("../services/directoryListingService", () => ({ getDirectoryListingDetail: jest.fn() }));
jest.mock("../services/ukGeocode", () => ({ geocodeUkPlace: jest.fn(async () => null) }));
jest.mock("../services/clientLocationService", () => ({
  resolveClientLocation: jest.fn(async () => ({ coords: null, source: "unknown", placeLabel: null, isCoarse: false })),
}));
jest.mock("../services/AvailabilityService", () => ({
  AvailabilityService: new Proxy({}, { get: () => jest.fn(async () => null) }),
}));

const mockedDetail = getDirectoryListingDetail as jest.MockedFunction<typeof getDirectoryListingDetail>;
const now = new Date("2026-12-21T12:00:00Z");
const turn = (message: string, conversation?: ConversationContext) =>
  converse({ message, hat: "client", bookings: [], now, ...(conversation ? { conversation } : {}) });
const say = async (message: string) => (await turn(message)).message;
const rows = (m: Awaited<ReturnType<typeof say>>) =>
  (m.answer?.card?.rows ?? []).map((r) => [r.title, r.detail, r.tag].filter(Boolean).join(" | "));

beforeEach(() => {
  jest.clearAllMocks();
  mockedDetail.mockImplementation(async (id: string) => (id === "l-jaii" ? JAII_PAGE : null));
});

describe("a listing asked about by name", () => {
  it.each([
    "what does jaiistyledit offer",
    "what does Jaiistyledit charge?",
    "jaiistyledit prices",
    "how much does jaii styled it charge",
  ])("'%s' gives their menu from their own page", async (ask) => {
    const m = await say(ask);
    expect(m.understood?.capabilityId).toBe("discover.listing");
    expect(m.content).toBe(
      "**Jaiistyledit’s** booking page lists **3** services. Prices from their booking page on 17 Dec. " +
      "They can change, so check on their page. They're not on CERVICED yet, so you can't book them in the app. " +
      "You book on their own page, which CERVICED doesn't run.",
    );
    expect(rows(m)).toEqual([
      "Closure Install | 2h | £80",
      "Frontal Install | 3h | from £120",
      "Wash & Style | 1h | £45",
    ]);
  });

  it("puts the treatment asked about first", async () => {
    const m = await say("does jaiistyledit do frontals? how much does jaiistyledit charge for a frontal");
    expect(m.content).toMatch(/^Yes, \*\*Jaiistyledit\*\* lists frontals?\./);
    expect(rows(m)[0]).toMatch(/^Frontal Install/);
  });

  it("'tell me about' gives everything their page has, briefly", async () => {
    const m = await say("tell me about jaiistyledit");
    expect(m.content).toBe(
      "**Jaiistyledit** isn't on CERVICED yet. They're in Croydon, London · CR0. " +
      "Their booking page lists **3** services, £45 to £120. " +
      "About them: “Wig installs and frontals in Croydon.” You book on their own page, which CERVICED doesn't run.",
    );
    expect(m.answer?.card?.meta).toBe("Hair · Croydon, London · CR0");
    expect(rows(m)).toEqual([
      "Jaiistyledit | Croydon, London · CR0 · not on CERVICED yet",
      "What they do | Wigs, Frontals",
      "Menu | 3 services | £45–£120",
      expect.stringMatching(/^Hours \| Mon – Tue /),
      "New slots | 1st of the month 7pm",
      "Instagram | @jaiistyledit",
    ]);
  });

  it("opens their page from the card and from a chip, by the listing's id", async () => {
    const m = await say("tell me about jaiistyledit");
    expect(m.answer?.card?.rows?.[0]?.provider?.id).toBe("l-jaii");
    const page = (m.suggestions ?? []).find((s) => s.text === "See their page");
    expect(page?.data).toMatchObject({ screen: "ProviderProfile", params: { providerId: "l-jaii" } });
  });

  it("gives their hours, with when they put slots out", async () => {
    const m = await say("what are jaiistyledit's hours");
    expect(m.content).toMatch(/^\*\*Jaiistyledit’s\*\* opening hours, from their page\. When they put new slots out, in their words: “1st of the month 7pm”\./);
    expect(m.answer?.card?.rows?.[0]?.title).toBe("Mon – Tue");
  });

  it("says where they are", async () => {
    const m = await say("where is jaiistyledit based?");
    expect(m.content).toMatch(/^\*\*Jaiistyledit\*\* is in Croydon, London · CR0\. They're not on CERVICED yet/);
  });

  it("says plainly they can't be booked in the app", async () => {
    const m = await say("is jaiistyledit on cerviced");
    expect(m.content).toBe(
      "You can't book **Jaiistyledit** in the app: they haven't joined CERVICED yet. " +
      "You book on their own page, which CERVICED doesn't run. Their Instagram is @jaiistyledit.",
    );
  });

  it("never claims to see their free times or reviews, even as a follow-up", async () => {
    const first = await turn("tell me about jaiistyledit");
    const free = await turn("when are they free?", first.context);
    expect(free.message.understood?.capabilityId).toBe("discover.listing");
    expect(free.message.content).toMatch(/^I can't see when \*\*Jaiistyledit\*\* is free: they're not on CERVICED yet, so their diary isn't here\./);
    const reviews = (await turn("what are their reviews like?", free.context)).message;
    expect(reviews.content).toMatch(/^I can't see reviews for \*\*Jaiistyledit\*\*: they're not on CERVICED yet/);
  });

  it("reads a misspelt name against every listing's name", async () => {
    const m = await say("what does jaistyledit offer");
    expect(mockAllListings).toHaveBeenCalledWith("");
    expect(m.content).toMatch(/^\*\*Jaiistyledit’s\*\* booking page lists/);
  });

  it("asks which one when two listings have the name", async () => {
    const m = await say("tell me about glow by ama");
    expect(m.content).toMatch(/I found a few matches — which one did you mean\?$/);
    expect((m.suggestions ?? []).map((s) => s.text)).toEqual(["Glow by Amara", "Glow by Amarachi", "None of these"]);
  });

  it("takes the whole name over one that only starts with it", async () => {
    const m = await say("tell me about glow by amara");
    expect(m.content).toBe("I can't find Glow by Amara any more. They may have joined CERVICED, or been taken down.");
  });

  it("says so when the listing has since gone", async () => {
    mockedDetail.mockResolvedValue(null);
    const m = await say("tell me about jaiistyledit");
    expect(m.content).toBe("I can't find Jaiistyledit any more. They may have joined CERVICED, or been taken down.");
  });
});

describe("a listing never takes a live provider's place", () => {
  it("answers about the live provider when the name is theirs", async () => {
    const m = await say("what does reeslashess offer");
    expect(m.understood?.capabilityId).toBe("discover.provider_services");
    expect(mockFindByName).not.toHaveBeenCalled();
  });

  it("never reads a treatment word as a listing's name", async () => {
    const m = await say("Knotless braids in Croydon");
    expect(m.understood?.capabilityId).not.toBe("discover.listing");
  });
});

describe("listings matched by their menus", () => {
  it("finds a listing whose menu has the treatment, though its type doesn't say so", async () => {
    mockMenuMatches.mockResolvedValue(new Set(["l-cw"]));
    const m = await say("who does wig installs in Croydon");
    expect(rows(m)).toContain("Croydon Hair Lab | Croydon, London · not on CERVICED yet");
  });
});

describe("pieces", () => {
  it.each([
    ["when are they free", "free"],
    ["what do people say about them", "reviews"],
    ["are they open on sunday", "hours"],
    ["how much is a frontal", "menu"],
    ["where are they", "where"],
    ["how do i book them", "book"],
    ["tell me about them", "overview"],
  ])("reads '%s' as %s", (ask, focus) => {
    expect(listingFocus(ask, {})).toBe(focus);
  });

  it("takes the business's name out before reading the ask", () => {
    expect(listingFocus(withoutName("tell me about open nails", "open nails"), {})).toBe("overview");
  });

  it("turns menu words into the database's phrases", () => {
    expect(menuPhrasesFor(["Russian volume", "russian volume", "lace front"])).toEqual([
      ["russian", "volume"],
      ["lace", "front"],
    ]);
  });
});

it.each(["client", "provider"] as const)("reads a directory business after a spelling correction in %s", async hat => {
  const first = await converse({ hat, bookings: [], message: "whcat does le lasheresss do" });
  const { message } = await converse({ hat, bookings: [], conversation: first.context, message: "jaiistyledit" });
  expect(message.content).toContain("Jaiistyledit");
  if (hat === "provider") expect(JSON.stringify(message)).not.toContain("ProviderProfile");
});
