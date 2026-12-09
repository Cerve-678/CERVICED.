import { converse } from "../services/becca/engine";
import { getProviders, getProviderServiceFacets, searchProviders, searchProvidersAndServices } from "../services/databaseService";
import { geocodeUkPlace } from "../services/ukGeocode";
import { placeInAsk, relationToPlace } from "../services/becca/askPlace";

/**
 * "who does X" and "X in <place>", the two everyday ways a client asks for a
 * person. Becca used to:
 *  • read the place as a provider's name: "lash techs in Ealing" matched the
 *    one provider based in Ealing (an aesthetician) and answered about her;
 *    "nail techs in London" matched so many it asked "which provider?".
 *  • ignore the place entirely when it got past that, listing everyone.
 *  • answer "who does lip filler" with "What are you after?", though lip
 *    filler is on a live menu, because her own word list didn't have it.
 */

jest.mock("../services/databaseService", () => ({
  getProviders: jest.fn(),
  getProviderServiceFacets: jest.fn(),
  searchProviders: jest.fn(async () => []),
  searchProvidersAndServices: jest.fn(async () => ({ providers: [], services: [], correctedQuery: null })),
  getBookmarkedProviders: jest.fn(async () => []),
}));
jest.mock("../services/ukGeocode", () => ({ geocodeUkPlace: jest.fn(async () => null) }));

type Rows = Awaited<ReturnType<typeof getProviders>>;
const pro = (slug: string, name: string, category: string, location: string, extra: Record<string, unknown> = {}) => ({
  id: `id-${slug}`, slug, display_name: name, service_category: category, service_categories: [category],
  location_text: location, service_locations: [], latitude: null, longitude: null, rating: 0, review_count: 0, ...extra,
});

const EALING_AESTHETICS = pro("aestheticsby-n", "Aestheticsby N", "AESTHETICS", "Ealing, London");
const KENSINGTON_LASHES = pro("lash-by-lou", "Lash by Lou", "LASHES", "Kensington and Chelsea, London", { latitude: 51.4991, longitude: -0.1938 });
const ENFIELD_LASHES = pro("daminkfinesse", "Daminkfinesse", "LASHES", "Enfield, London", { latitude: 51.6523, longitude: -0.0807 });
const HACKNEY_NAILS = pro("nails-by-ellie", "Nails by Ellie", "NAILS", "Hackney, London", { service_locations: ["London"] });
const ENFIELD_NAILS = pro("nails-studio", "Nails Studio", "NAILS", "Enfield, London");

const mockedProviders = getProviders as jest.MockedFunction<typeof getProviders>;
const mockedFacets = getProviderServiceFacets as jest.Mock;
const mockedSearch = searchProviders as jest.Mock;
const mockedMenus = searchProvidersAndServices as jest.Mock;
const mockedGeocode = geocodeUkPlace as jest.Mock;

const facets = (menus: Record<string, string[]> = {}) => ({
  priceRanges: new Map(),
  services: new Map(),
  specialityText: new Map(Object.entries(menus).map(([id, names]) => [id, new Set(names)])),
  specialityLabels: new Map(),
  specialities: new Map(),
});

const now = new Date("2026-12-09T12:00:00Z");
const say = async (message: string) => (await converse({ message, hat: "client", bookings: [], now })).message;
const rows = (m: Awaited<ReturnType<typeof say>>) => (m.answer?.card?.rows ?? []).map((r) => `${r.title} | ${r.detail}`);

beforeEach(() => {
  jest.clearAllMocks();
  mockedFacets.mockResolvedValue(facets());
  mockedGeocode.mockResolvedValue(null);
  mockedMenus.mockResolvedValue({ providers: [], services: [], correctedQuery: null });
  // Search matches a place against providers' location text, which is how
  // "Ealing" came back as the aesthetician based there.
  mockedSearch.mockImplementation(async (q: string) =>
    q === "Ealing" ? [EALING_AESTHETICS] : q === "London" ? [HACKNEY_NAILS, ENFIELD_NAILS] : []);
});

describe("a place in the ask is a place, never a provider", () => {
  it("'lash techs in Ealing' is a lash search, not an answer about the aesthetician based there", async () => {
    mockedProviders.mockResolvedValue([KENSINGTON_LASHES, ENFIELD_LASHES] as unknown as Rows);
    const m = await say("lash techs in Ealing");
    expect(m.understood?.capabilityId).toBe("discover.find");
    expect(mockedSearch).not.toHaveBeenCalledWith("Ealing");
    expect(m.content).not.toMatch(/Aestheticsby N/);
  });

  it("'nail techs in London' lists them instead of asking which provider", async () => {
    mockedProviders.mockResolvedValue([HACKNEY_NAILS, ENFIELD_NAILS] as unknown as Rows);
    const m = await say("nail techs in London");
    expect(m.content).not.toMatch(/which provider/i);
    expect(rows(m)).toHaveLength(2);
  });

  it("'find me a nail tech in Ealing' never searches the phrase as a name", async () => {
    mockedProviders.mockResolvedValue([HACKNEY_NAILS] as unknown as Rows);
    await say("Find me a nail tech in Ealing");
    expect(mockedSearch).not.toHaveBeenCalledWith(expect.stringMatching(/ealing/i));
  });
});

describe("the place narrows the list", () => {
  it("keeps only providers in the place, and says where", async () => {
    mockedProviders.mockResolvedValue([HACKNEY_NAILS, ENFIELD_NAILS] as unknown as Rows);
    const m = await say("nails in Enfield");
    expect(rows(m)).toEqual(["Nails Studio | Enfield, London", "Nails by Ellie | Hackney, London · travels to Enfield"]);
    expect(m.content).toMatch(/\*\*2\*\* nails providers in Enfield|2 nails providers\*\* in Enfield/);
  });

  it("counts an area inside a borough name: Kensington is in 'Kensington and Chelsea'", async () => {
    mockedProviders.mockResolvedValue([KENSINGTON_LASHES, ENFIELD_LASHES] as unknown as Rows);
    const m = await say("Is there anyone who does lashes near Kensington");
    expect(rows(m)).toEqual(["Lash by Lou | Kensington and Chelsea, London"]);
  });

  it("says plainly when nobody is there, and shows the closest first with distances", async () => {
    mockedProviders.mockResolvedValue([ENFIELD_LASHES, KENSINGTON_LASHES] as unknown as Rows);
    mockedGeocode.mockResolvedValue({ latitude: 51.513, longitude: -0.3089 }); // Ealing
    const m = await say("lash techs in Ealing");
    expect(m.content).toMatch(/^Nobody on CERVICED does lashes in Ealing yet\. These are the closest, nearest first\./);
    expect(rows(m)).toEqual([
      expect.stringMatching(/^Lash by Lou \| Kensington and Chelsea, London · \d+(\.\d)? mi$/),
      expect.stringMatching(/^Daminkfinesse \| Enfield, London · \d+(\.\d)? mi$/),
    ]);
  });

  it("still answers when the place can't be put on the map", async () => {
    mockedProviders.mockResolvedValue([ENFIELD_LASHES, KENSINGTON_LASHES] as unknown as Rows);
    const m = await say("lash techs in Ealing");
    expect(m.content).toMatch(/^Nobody on CERVICED does lashes in Ealing yet\. Here are all 2 I found\./);
  });

  it("leaves a sentence with no real place alone", async () => {
    mockedProviders.mockResolvedValue([HACKNEY_NAILS, ENFIELD_NAILS] as unknown as Rows);
    const m = await say("who does nails in time for christmas");
    expect(rows(m)).toHaveLength(2);
    expect(m.content).not.toMatch(/Nobody on CERVICED/);
  });
});

describe("who does <a treatment her word list doesn't know>", () => {
  it("reads it off the live menus instead of asking what you're after", async () => {
    mockedMenus.mockResolvedValue({
      providers: [],
      services: [{ category: "AESTHETICS", rank: 1.1, name: "Lip Filler (1ml)" }],
      correctedQuery: null,
    });
    mockedProviders.mockResolvedValue([EALING_AESTHETICS] as unknown as Rows);
    mockedFacets.mockResolvedValue(facets({ "id-aestheticsby-n": ["Lip Filler (1ml)", "Dermaplaning"] }));
    const m = await say("who does lip filler");
    expect(mockedMenus).toHaveBeenCalledWith("lip filler");
    expect(mockedProviders).toHaveBeenCalledWith("AESTHETICS");
    expect(m.content).not.toMatch(/What are you after/);
    expect(m.content).toMatch(/lip filler/);
    expect(rows(m)).toEqual(["Aestheticsby N | Ealing, London"]);
  });

  it("doesn't trust a loose menu match", async () => {
    mockedMenus.mockResolvedValue({ providers: [], services: [{ category: "HAIR", rank: 0.45 }], correctedQuery: null });
    const m = await say("who does tattoos");
    expect(mockedProviders).not.toHaveBeenCalled();
    expect(m.content).toMatch(/What are you after/);
  });
});

describe("placeInAsk and relationToPlace", () => {
  it("reads a region as its areas, never all of the city", () => {
    const place = placeInAsk("braiders in south london");
    expect(place?.label).toBe("South London");
    expect(place?.terms.map((t) => t.toLowerCase())).not.toContain("london");
    expect(place?.terms).toContain("Brixton");
  });

  it("is null for near me and for words that aren't a place", () => {
    expect(placeInAsk("lash techs near me")).toBeNull();
    expect(placeInAsk("nails in a rush")).toBeNull();
  });

  it("tells based from travelling", () => {
    const ealing = placeInAsk("nails in Ealing")!;
    expect(relationToPlace(EALING_AESTHETICS, ealing)).toBe("based");
    expect(relationToPlace(HACKNEY_NAILS, ealing)).toBe("travels");
    expect(relationToPlace(ENFIELD_NAILS, ealing)).toBeNull();
  });
});
