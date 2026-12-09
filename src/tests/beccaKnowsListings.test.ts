import { converse } from "../services/becca/engine";
import { getDirectoryListings, getProviders, getProviderServiceFacets } from "../services/databaseService";
import { resolveClientLocation } from "../services/clientLocationService";

/**
 * Becca knows the directory listings Search shows as "Not on CERVICED yet":
 * 1,914 businesses against 19 live artists, so for most "lash techs in
 * Manchester" asks they are the only real answer. She never offers them as
 * bookable here, and never lets a follow-up ("when are they free?") land on
 * one.
 */

jest.mock("../services/databaseService", () => ({
  getProviders: jest.fn(),
  getDirectoryListings: jest.fn(),
  getProviderServiceFacets: jest.fn(async () => ({
    priceRanges: new Map(), services: new Map(), specialityText: new Map(), specialityLabels: new Map(), specialities: new Map(),
  })),
  searchProviders: jest.fn(async () => []),
  searchProvidersAndServices: jest.fn(async () => ({ providers: [], services: [], correctedQuery: null })),
  getBookmarkedProviders: jest.fn(async () => []),
}));
jest.mock("../services/ukGeocode", () => ({ geocodeUkPlace: jest.fn(async () => null) }));
jest.mock("../services/clientLocationService", () => ({ resolveClientLocation: jest.fn() }));

type Rows = Awaited<ReturnType<typeof getProviders>>;
type Listings = Awaited<ReturnType<typeof getDirectoryListings>>;

const pro = (slug: string, name: string, category: string, location: string, extra: Record<string, unknown> = {}) => ({
  id: `id-${slug}`, slug, display_name: name, service_category: category, service_categories: [category],
  location_text: location, service_locations: [], latitude: null, longitude: null, rating: 0, review_count: 0, ...extra,
});
const listing = (id: string, name: string, category: string, location: string, type: string | null = null, point?: [number, number]) => ({
  id, display_name: name, service_category: category, location_text: location, logo_url: null,
  custom_service_type: type, latitude: point?.[0] ?? null, longitude: point?.[1] ?? null,
});

const HACKNEY_LASHES = pro("lash-lab", "Lash Lab", "LASHES", "Hackney, London");
const MANCHESTER_VOLUME = listing("l1", "Ancoats Lash Co", "LASHES", "Ancoats, Manchester", "Lashes: Russian volume, Classic lashes", [53.484, -2.226]);
const MANCHESTER_LIFT = listing("l2", "Lift Studio", "LASHES", "Didsbury, Manchester", "Lashes: Lash lift");
const HACKNEY_LISTING = listing("l3", "Mare Street Lashes", "LASHES", "Hackney, London", "Lashes: Classic lashes", [51.545, -0.055]);
const LEEDS_LISTING = listing("l4", "Leeds Lashes", "LASHES", "Leeds", "Lashes", [53.8, -1.55]);

const mockedProviders = getProviders as jest.MockedFunction<typeof getProviders>;
const mockedListings = getDirectoryListings as jest.MockedFunction<typeof getDirectoryListings>;
const mockedFacets = getProviderServiceFacets as jest.Mock;
const mockedLocation = resolveClientLocation as jest.Mock;

const now = new Date("2026-12-09T12:00:00Z");
const say = async (message: string) => (await converse({ message, hat: "client", bookings: [], now })).message;
const rows = (m: Awaited<ReturnType<typeof say>>) => (m.answer?.card?.rows ?? []).map((r) => `${r.title} | ${r.detail}`);

beforeEach(() => {
  jest.clearAllMocks();
  mockedProviders.mockResolvedValue([HACKNEY_LASHES] as unknown as Rows);
  mockedListings.mockResolvedValue([MANCHESTER_VOLUME, MANCHESTER_LIFT, HACKNEY_LISTING, LEEDS_LISTING] as unknown as Listings);
  mockedLocation.mockResolvedValue({ coords: null, source: "unknown", placeLabel: null, isCoarse: false });
});

describe("a place nobody on CERVICED is in", () => {
  it("answers 'lash techs in Manchester' with the listings there, said plainly", async () => {
    mockedProviders.mockResolvedValue([] as unknown as Rows);
    const m = await say("lash techs in Manchester");
    expect(mockedListings).toHaveBeenCalledWith("", "LASHES");
    expect(m.content).toBe(
      "Nobody on CERVICED does lashes in Manchester yet. These **2** aren't on CERVICED yet either. You book them on their own page, which CERVICED doesn't run.",
    );
    expect(rows(m)).toEqual([
      "Ancoats Lash Co | Ancoats, Manchester · not on CERVICED yet",
      "Lift Studio | Didsbury, Manchester · not on CERVICED yet",
    ]);
  });

  it("opens a listing's own page from its row, by its id", async () => {
    mockedProviders.mockResolvedValue([] as unknown as Rows);
    const m = await say("lash techs in Manchester");
    expect(m.answer?.card?.rows?.[0]?.provider?.id).toBe("l1");
  });

  it("narrows listings to the treatment named", async () => {
    mockedProviders.mockResolvedValue([] as unknown as Rows);
    const m = await say("who does russian volume lashes in Manchester");
    expect(rows(m)).toEqual(["Ancoats Lash Co | Ancoats, Manchester · not on CERVICED yet"]);
  });
});

describe("a place the app's lists don't know", () => {
  const DUBLIN = listing("l5", "Temple Bar Lashes", "LASHES", "Temple Bar, Dublin", "Lashes: Classic lashes");

  it("reads 'in Dublin' as a place because listings are there, and shows only them", async () => {
    mockedListings.mockResolvedValue([DUBLIN, MANCHESTER_LIFT] as unknown as Listings);
    const m = await say("lash techs in Dublin");
    expect(m.content).toMatch(/^Nobody on CERVICED does lashes in Dublin yet\. This one isn't on CERVICED yet either\./);
    expect(rows(m)).toEqual(["Temple Bar Lashes | Temple Bar, Dublin · not on CERVICED yet"]);
  });

  it("still ignores a phrase nobody's location names", async () => {
    const m = await say("who does lashes in a rush");
    expect(rows(m)).toEqual(["Lash Lab | Hackney, London"]);
    expect(m.content).not.toMatch(/Nobody on CERVICED/);
  });
});

describe("listings after the people bookable here", () => {
  it("lists the live artist first, then the listings in the same place", async () => {
    const m = await say("lash techs in Hackney");
    expect(rows(m)).toEqual([
      "Lash Lab | Hackney, London",
      "Mare Street Lashes | Hackney, London · not on CERVICED yet",
    ]);
    expect(m.content).toMatch(/\*\*1\*\* more in Hackney isn't on CERVICED yet\. You book it on their own page, which CERVICED doesn't run\.$/);
  });

  it("never puts a listing among the providers a follow-up is about", async () => {
    const m = await say("lash techs in Hackney");
    expect((m.providerRecommendations ?? []).map((p) => p.name)).toEqual(["Lash Lab"]);
  });

  it("without a place, gives a count and an offer rather than a list", async () => {
    const m = await say("who does lashes");
    expect(rows(m)).toEqual(["Lash Lab | Hackney, London"]);
    expect(m.content).toMatch(/\*\*4\*\* more aren't on CERVICED yet\. Tell me an area and I'll show you the ones there\.$/);
  });

  it("near me shows only listings within 10 miles, with the distance", async () => {
    mockedLocation.mockResolvedValue({ coords: { latitude: 51.54, longitude: -0.06 }, source: "gps", placeLabel: null, isCoarse: false });
    const m = await say("lash techs near me");
    expect(rows(m)).toEqual([
      "Lash Lab | Hackney, London",
      expect.stringMatching(/^Mare Street Lashes \| Hackney, London · \d\.\d mi · not on CERVICED yet$/),
    ]);
  });
});

describe("when listings don't belong in the answer", () => {
  it("leaves them out of a budget, which they have no prices for", async () => {
    const m = await say("lash techs in Manchester under £50");
    expect(rows(m).some((r) => r.includes("not on CERVICED"))).toBe(false);
  });

  it("still answers when the listings can't be read", async () => {
    mockedListings.mockRejectedValue(new Error("network"));
    const m = await say("lash techs in Hackney");
    expect(rows(m)).toEqual(["Lash Lab | Hackney, London"]);
  });

  it("keeps facets from being read for listings", async () => {
    await say("lash techs in Hackney");
    expect(mockedFacets).toHaveBeenCalledWith(["id-lash-lab"]);
  });
});
