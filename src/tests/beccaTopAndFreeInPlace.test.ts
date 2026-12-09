import { converse } from "../services/becca/engine";
import { placeInAsk } from "../services/becca/askPlace";
import {
  getDirectoryListings,
  getNewProviders,
  getProviders,
  getTopRatedProviders,
} from "../services/databaseService";
import { geocodeUkPlace } from "../services/ukGeocode";
import { AvailabilityService } from "../services/AvailabilityService";

/**
 * "best lash techs in Ealing" and "who's free in Ealing" name a place, the
 * same as "lash techs in Ealing" does. They used to drop it: the top-rated
 * list and the free times came from everyone, wherever they were, and the
 * businesses not on CERVICED yet never came up.
 */

jest.mock("../services/databaseService", () => ({
  getProviders: jest.fn(),
  getTopRatedProviders: jest.fn(),
  getNewProviders: jest.fn(async () => []),
  getDirectoryListings: jest.fn(),
  getProviderServiceFacets: jest.fn(async () => ({
    priceRanges: new Map(), services: new Map(), specialityText: new Map(), specialityLabels: new Map(), specialities: new Map(),
  })),
  searchProviders: jest.fn(async () => []),
  searchProvidersAndServices: jest.fn(async () => ({ providers: [], services: [], correctedQuery: null })),
  getBookmarkedProviders: jest.fn(async () => []),
}));
jest.mock("../services/ukGeocode", () => ({ geocodeUkPlace: jest.fn(async () => null) }));
jest.mock("../services/clientLocationService", () => ({
  resolveClientLocation: jest.fn(async () => ({ coords: null, source: "unknown", placeLabel: null, isCoarse: false })),
}));
jest.mock("../services/AvailabilityService", () => ({
  AvailabilityService: { resolveNextAvailableSlot: jest.fn() },
}));

type Rows = Awaited<ReturnType<typeof getProviders>>;
type Listings = Awaited<ReturnType<typeof getDirectoryListings>>;

const pro = (slug: string, name: string, location: string, extra: Record<string, unknown> = {}) => ({
  id: `id-${slug}`, slug, display_name: name, service_category: "LASHES", service_categories: ["LASHES"],
  location_text: location, service_locations: [], latitude: null, longitude: null, rating: 0, review_count: 0, ...extra,
});
const listing = (id: string, name: string, location: string) => ({
  id, display_name: name, service_category: "LASHES", location_text: location, logo_url: null,
  custom_service_type: "Lashes: Classic lashes", latitude: null, longitude: null,
});

const EALING = pro("ealing-lashes", "Ealing Lashes", "Ealing, London", { rating: 4.9, review_count: 12 });
const HACKNEY = pro("hackney-lashes", "Hackney Lashes", "Hackney, London", {
  rating: 5, review_count: 30, latitude: 51.545, longitude: -0.055,
});
const TRAVELS = pro("mobile-lashes", "Mobile Lashes", "Brixton, London", {
  rating: 4.7, review_count: 8, service_locations: ["Ealing, London"],
});
const MANCHESTER_ONE = listing("l1", "Ancoats Lash Co", "Ancoats, Manchester");
const MANCHESTER_TWO = listing("l2", "Lift Studio", "Didsbury, Manchester");

const mockedProviders = getProviders as jest.MockedFunction<typeof getProviders>;
const mockedTop = getTopRatedProviders as jest.MockedFunction<typeof getTopRatedProviders>;
const mockedNew = getNewProviders as jest.MockedFunction<typeof getNewProviders>;
const mockedListings = getDirectoryListings as jest.MockedFunction<typeof getDirectoryListings>;
const mockedGeocode = geocodeUkPlace as jest.Mock;
const mockedSlot = AvailabilityService.resolveNextAvailableSlot as jest.Mock;

const now = new Date("2026-12-09T12:00:00Z");
const say = async (message: string) => (await converse({ message, hat: "client", bookings: [], now })).message;
const rows = (m: Awaited<ReturnType<typeof say>>) => (m.answer?.card?.rows ?? []).map((r) => `${r.title} | ${r.detail}`);
const asks = (m: Awaited<ReturnType<typeof say>>) => (m.suggestions ?? []).map((s) => String(s.data?.message ?? ""));
const checkedIds = () => mockedSlot.mock.calls.map((call) => call[0]);

beforeEach(() => {
  jest.clearAllMocks();
  mockedProviders.mockResolvedValue([HACKNEY, EALING, TRAVELS] as unknown as Rows);
  mockedTop.mockResolvedValue([HACKNEY, EALING, TRAVELS] as unknown as Rows);
  mockedNew.mockResolvedValue([] as unknown as Rows);
  mockedListings.mockResolvedValue([MANCHESTER_ONE, MANCHESTER_TWO] as unknown as Listings);
  mockedGeocode.mockResolvedValue(null);
  mockedSlot.mockResolvedValue({ date: "2026-12-12", time: "14:00" });
});

describe("a day after the place is not part of it", () => {
  it.each([
    "who's free in Ealing on Saturday",
    "lashes in Ealing this week",
    "lashes in Ealing tomorrow",
    "lashes in Ealing for my wedding",
  ])("%s", (ask) => {
    expect(placeInAsk(ask)?.label).toBe("Ealing");
  });

  it("keeps a town whose name has 'on' in it", () => {
    expect(placeInAsk("nails in Southend-on-Sea")?.label).toBe("Southend-on-Sea");
  });
});

describe("best rated in a place", () => {
  it("ranks only the artists in or travelling to Ealing", async () => {
    const m = await say("best lash techs in Ealing");
    expect(m.content).toMatch(/ in Ealing/);
    expect(rows(m)).toEqual([
      "Ealing Lashes | Ealing, London",
      "Mobile Lashes | Brixton, London · travels to Ealing",
    ]);
    expect((m.providerRecommendations ?? []).map((p) => p.name)).toEqual(["Ealing Lashes", "Mobile Lashes"]);
  });

  it("reads past the usual 12 when a place narrows the list", async () => {
    await say("best lash techs in Ealing");
    expect(mockedTop).toHaveBeenCalledWith(50, "LASHES");
  });

  it("shows who is in Ealing when none of them has enough reviews yet", async () => {
    const unrated = pro("new-in-ealing", "New In Ealing", "Ealing, London");
    mockedTop.mockResolvedValue([HACKNEY] as unknown as Rows);
    mockedProviders.mockResolvedValue([HACKNEY, unrated] as unknown as Rows);
    const m = await say("best lash techs in Ealing");
    expect(m.content).toBe(
      "No one for lashes in Ealing has built up enough reviews yet for a top-rated list. Here's who's on CERVICED there:",
    );
    expect(rows(m)).toEqual(["New In Ealing | Ealing, London"]);
  });

  it("shows the listings in a place nobody on CERVICED is in, and says it can't rate them", async () => {
    const m = await say("best lash techs in Manchester");
    expect(m.content).toBe(
      "Nobody on CERVICED does lashes in Manchester yet. These **2** aren't on CERVICED yet either, so I can't see reviews for them. You book them on their own page, which CERVICED doesn't run.",
    );
    expect(rows(m)).toEqual([
      "Ancoats Lash Co | Ancoats, Manchester · not on CERVICED yet",
      "Lift Studio | Didsbury, Manchester · not on CERVICED yet",
    ]);
    expect(m.providerRecommendations ?? []).toEqual([]);
  });

  it("gives the closest when nobody is there and the place is on the map", async () => {
    mockedListings.mockResolvedValue([] as unknown as Listings);
    mockedGeocode.mockResolvedValue({ latitude: 51.513, longitude: -0.305 });
    const m = await say("best lash techs in Acton");
    expect(m.content).toBe("Nobody on CERVICED does lashes in Acton yet. These are the closest, nearest first.");
    expect(rows(m)[0]).toMatch(/^Hackney Lashes \| Hackney, London · \d+(\.\d)? mi$/);
  });

  it("keeps 'anyone new' to the place too", async () => {
    mockedNew.mockResolvedValue([HACKNEY] as unknown as Rows);
    mockedProviders.mockResolvedValue([HACKNEY, EALING] as unknown as Rows);
    const m = await say("anyone new doing lashes in Ealing");
    expect(m.content).toBe("No one for lashes in Ealing has joined recently. Here's who's on CERVICED there:");
    expect(rows(m)).toEqual(["Ealing Lashes | Ealing, London"]);
  });

  it("without a place, is the list it always was and reads no listings", async () => {
    const m = await say("best lash techs");
    expect(rows(m).map((r) => r.split(" | ")[0])).toEqual(["Hackney Lashes", "Ealing Lashes", "Mobile Lashes"]);
    expect(mockedTop).toHaveBeenCalledWith(12, "LASHES");
    expect(mockedListings).not.toHaveBeenCalled();
  });
});

describe("free in a place", () => {
  it("checks only the artists in or travelling to Ealing", async () => {
    const m = await say("who's free for lashes in Ealing");
    expect(checkedIds().sort()).toEqual(["id-ealing-lashes", "id-mobile-lashes"]);
    expect(m.content).toMatch(/in Ealing/);
    expect(rows(m)).toContain("Mobile Lashes | Soonest at 2:00pm · travels to Ealing");
  });

  it("reads the place when a day follows it", async () => {
    await say("who's free for lashes in Ealing on Saturday");
    expect(checkedIds().sort()).toEqual(["id-ealing-lashes", "id-mobile-lashes"]);
  });

  it("shows the listings in a place nobody on CERVICED is in, without checking anyone's diary", async () => {
    const m = await say("who's free for lashes in Manchester");
    expect(m.content).toBe(
      "Nobody on CERVICED does lashes in Manchester yet. These **2** aren't on CERVICED yet either, so I can't see when they're free. You book them on their own page, which CERVICED doesn't run.",
    );
    expect(rows(m)).toHaveLength(2);
    expect(mockedSlot).not.toHaveBeenCalled();
  });

  it("checks the closest when nobody is there and the place is on the map", async () => {
    mockedListings.mockResolvedValue([] as unknown as Listings);
    mockedGeocode.mockResolvedValue({ latitude: 51.513, longitude: -0.305 });
    const m = await say("who's free for lashes in Acton");
    expect(m.content).toMatch(/^Nobody on CERVICED does lashes in Acton yet\. Here's who's free closest to Acton\.\n\n/);
    expect(rows(m)).toContainEqual(expect.stringMatching(/^Hackney Lashes \| Soonest at 2:00pm · \d+(\.\d)? mi$/));
  });

  it("says so plainly when nobody is there and it can't be put on the map", async () => {
    mockedListings.mockResolvedValue([] as unknown as Listings);
    const m = await say("who's free for lashes in Acton");
    expect(m.content).toBe("Nobody on CERVICED does lashes in Acton yet.");
    expect(mockedSlot).not.toHaveBeenCalled();
  });

  it("without a place, reads no listings", async () => {
    await say("who's free for lashes this week");
    expect(mockedListings).not.toHaveBeenCalled();
  });
});

describe("the next question keeps the place", () => {
  it("offers free times and the best rated in Hackney after 'lash techs in Hackney'", async () => {
    mockedListings.mockResolvedValue([] as unknown as Listings);
    const m = await say("lash techs in Hackney");
    expect(asks(m)).toEqual(expect.arrayContaining([
      "Which lashes providers are free this week in Hackney?",
      "Who are the best rated lashes providers in Hackney?",
    ]));
  });

  it("answers that free-times chip inside Hackney", async () => {
    await say("Which lashes providers are free this week in Hackney?");
    expect(checkedIds()).toEqual(["id-hackney-lashes"]);
  });
});
