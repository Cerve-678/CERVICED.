import { converse } from "../services/becca/engine";

/**
 * "what deos reesselashes a offer" got "didn't catch that" on 2026-12-19,
 * though Reeslashess is live with 14 services. Three things stood in the way:
 *
 *  - a name typed in lower case was only looked up after "find", "show me"
 *    or "looking for", so "reesselashes" was never searched at all;
 *  - the name lookup is a plain "contains", so a misspelt name found nobody;
 *  - discover.provider_services only knew "what do THEY offer", not "what
 *    does <name> offer".
 */

const mockLive = [
  { id: "p1", slug: "reeslashess", display_name: "Reeslashess", service_category: "LASHES" },
  { id: "p2", slug: "lola-studio", display_name: "Lola Studio", service_category: "NAILS" },
  { id: "p3", slug: "kai-brows", display_name: "Kai Brows", service_category: "BROWS" },
  // A slug that's short and unlike the name: only the name is read for slips.
  { id: "p4", slug: "styled", display_name: "styledbyarii", service_category: "HAIR" },
];

const mockServices = [
  { id: "s1", name: "Classic Set", price: 45, duration_minutes: 90 },
  { id: "s2", name: "Hybrid Set", price: 55, duration_minutes: 105 },
];

const mockSearchProviders = jest.fn(async (query: string) => {
  const q = String(query).toLowerCase();
  const flat = q.replace(/\s+/g, "");
  return mockLive.filter((p) => {
    const name = p.display_name.toLowerCase();
    return name.includes(q) || (flat.length >= 5 && name.replace(/\s+/g, "").includes(flat));
  });
});
const mockGetProviders = jest.fn(async () => mockLive);

jest.mock("../services/databaseService", () => new Proxy({}, {
  get: (_target, key) => {
    if (key === "__esModule") return false;
    const name = String(key);
    if (name === "searchProviders") return mockSearchProviders;
    if (name === "getProviders") return mockGetProviders;
    if (name === "getProviderBySlug") {
      return jest.fn(async (slug: string) => {
        const p = mockLive.find((row) => row.slug === slug);
        return p ? { ...p, services: mockServices } : null;
      });
    }
    if (name === "getProviderIdByDisplayName") return jest.fn(async () => "p1");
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
jest.mock("../services/AvailabilityService", () => ({
  AvailabilityService: new Proxy({}, { get: () => jest.fn(async () => null) }),
}));

async function reply(message: string) {
  return (await converse({ message, hat: "client", bookings: [], now: new Date("2026-12-19T12:00:00Z") })).message;
}

describe("what a named provider offers", () => {
  it.each([
    "what deos reesselashes a offer",
    "what does reesselashes offer",
    "what does reeslashess offer",
    "what does Reeslashess offer?",
    "what services does reeslashess have",
    "what does reeslashess do",
    "how much does reeslashess charge",
    "what do reeslashes offer",
    "reeslashess menu",
  ])("%p → Reeslashess's menu", async (message) => {
    const m = await reply(message);
    expect(m.understood?.capabilityId).toBe("discover.provider_services");
    expect(m.content).toContain("Reeslashess");
    expect(m.answer?.card?.rows?.map((r) => r.title)).toEqual(["Classic Set", "Hybrid Set"]);
  });

  it("still reads a correctly spelt multi-word name typed in lower case", async () => {
    const m = await reply("what does lola studio offer");
    expect(m.understood?.capabilityId).toBe("discover.provider_services");
    expect(m.content).toContain("Lola Studio");
  });

  it("doesn't guess a provider from a word that's nowhere near a name", async () => {
    const m = await reply("what does balayage cost");
    expect(m.content).not.toContain("Reeslashess");
    expect(m.content).not.toContain("Lola Studio");
    expect(m.content).not.toContain("Kai Brows");
  });

  it("reads slips against the name, not a short slug", async () => {
    const m = await reply("what does styles cost");
    expect(m.content).not.toContain("styledbyarii");
  });

  it("doesn't read the pronoun in 'what do they offer' as a name", async () => {
    mockSearchProviders.mockClear();
    await reply("what do they offer");
    expect(mockSearchProviders.mock.calls.map((c) => String(c[0]).toLowerCase())).not.toContain("they");
  });
});

describe("public menus in Client Becca", () => {
  const hat = "client";
  it("asks for an unknown name again and accepts the correction", async () => {
    const first = await converse({ hat, bookings: [], message: "what does lola studio do" });
    const missed = await converse({ hat, bookings: [], conversation: first.context, message: "whcat does le lasheresss do o." });
    expect(missed.message.content).toContain("le lasheresss");
    expect(missed.message.content).toContain("spelling");
    const corrected = await converse({ hat, bookings: [], conversation: missed.context, message: "reeslashess" });
    expect(corrected.message.answer?.card?.rows?.[0]?.title).toBe("Classic Set");
  });

  it("recognises a typo in the question and the name", async () => {
    const { message } = await converse({ hat, bookings: [], message: "whcat does reeslashesss do o." });
    expect(message.content).toContain("Reeslashess");
    expect(message.answer?.card?.rows?.[1]?.title).toBe("Hybrid Set");
  });
});

it.each([false, true])("directs marketplace questions to Client Becca before lookup (link-only %s)", async linkOnly => {
  mockSearchProviders.mockClear();
  const { message } = await converse({
    hat: "provider", linkOnly, bookings: [], message: "whcat does le lasheresss do o.",
  });
  expect(message.content).toContain("Client Becca");
  expect(message.suggestions?.[0]?.data?.screen).toBe("account");
  expect(mockSearchProviders).not.toHaveBeenCalled();
});

it.each([
  ["provider", "show my saved providers", "Client Becca"],
  ["client", "how much do I charge", "Provider Becca"],
] as const)("guides %s users to the other mode for %s", async (hat, message, destination) => {
  const reply = await converse({ hat, bookings: [], message });
  expect(reply.message.content).toContain(destination);
});
