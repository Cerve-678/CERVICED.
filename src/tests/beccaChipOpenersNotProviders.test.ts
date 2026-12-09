import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { searchProviders } from "../services/databaseService";
import { resolveEntities } from "../services/becca/entityResolver";

// A capitalised word is read as a possible provider name and sent to the
// typo-tolerant search. "Rebook my last appointment" (Becca's own chip) sent
// "Rebook", which the search corrects to "book" and matched four providers
// whose service descriptions say "book": Becca asked "which provider did you
// mean?" instead of rebooking. "Browse" corrected to "brows" and "Change"
// matched one provider each, so those chips quietly picked a provider.
jest.mock("../services/databaseService", () => ({
  searchProviders: jest.fn(),
  getBookmarkedProviders: jest.fn().mockResolvedValue([]),
}));

const someProviders = [
  { id: "p1", slug: "aestheticsby-n", display_name: "Aestheticsby N" },
  { id: "p2", slug: "facebyjen", display_name: "FacebyJen" },
];

const now = new Date("2026-12-09T12:00:00Z");

beforeEach(() => {
  jest.clearAllMocks();
  (searchProviders as jest.Mock).mockResolvedValue(someProviders);
});

describe("Becca's own chip wording is never read as a provider name", () => {
  it("rebooks from the 'Rebook my last appointment' chip instead of asking which provider", async () => {
    const entities = await resolveEntities("Rebook my last appointment", [], now);
    expect(searchProviders).not.toHaveBeenCalled();
    expect(entities.ambiguous).toBeUndefined();
    expect(entities.provider).toBeUndefined();
  });

  it.each(["Browse lash artists", "Change my appointment", "Reschedule my next appointment", "Which one is cheapest?"])(
    "doesn't pick a provider out of %p",
    async (ask) => {
      const entities = await resolveEntities(ask, [], now);
      expect(searchProviders).not.toHaveBeenCalled();
      expect(entities.provider).toBeUndefined();
      expect(entities.ambiguous).toBeUndefined();
    },
  );

  it("covers the opening word of every ask chip Becca offers", async () => {
    const dir = join(__dirname, "../services/becca");
    const files = [
      ...readdirSync(dir).filter((f) => f.endsWith(".ts")).map((f) => join(dir, f)),
      ...readdirSync(join(dir, "capabilities")).map((f) => join(dir, "capabilities", f)),
    ];
    const openers = new Set<string>();
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/askChip\(\s*[^,]+,\s*(?:"[^"]*"|`[^`]*`|[^,]+),\s*"([A-Z][a-zA-Z'’&]{2,})\b/g)) {
        openers.add(m[1]!);
      }
    }
    expect(openers.size).toBeGreaterThan(5);
    for (const word of openers) {
      (searchProviders as jest.Mock).mockClear();
      await resolveEntities(`${word} my last appointment`, [], now);
      const searched = (searchProviders as jest.Mock).mock.calls.map((c) => c[0] as string);
      expect({ word, searched: searched.filter((s) => s.split(/\s+/)[0] === word) }).toEqual({ word, searched: [] });
    }
  });

  it("still finds a provider named in the ask", async () => {
    (searchProviders as jest.Mock).mockResolvedValue([someProviders[1]]);
    const entities = await resolveEntities("Rebook with FacebyJen", [], now);
    expect(searchProviders).toHaveBeenCalledWith("FacebyJen");
    expect(entities.provider?.value.displayName).toBe("FacebyJen");
  });
});
