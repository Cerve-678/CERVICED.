import { normalizeAsk } from "../services/becca/askNormaliser";
import { understand } from "../services/becca/matcher";
import { getCapability } from "../services/becca/registry";
import type { CapabilityContext } from "../services/becca/types";

/**
 * "How well am I doing weekly" got "I didn't catch that": pv.analytics knew
 * "how am i doing" and nothing with a word in the middle. And asked by the
 * week, it answered by the month. These hold both.
 */

const mockRows: { booking_date: string; status: string; user_id: string }[] = [];

jest.mock("../services/databaseService", () => ({
  getProviderBookings: jest.fn(async () => mockRows),
}));

const route = (message: string) => understand(normalizeAsk(message), {}, "provider").capabilityId;

describe("a provider asking how the business is doing", () => {
  it.each([
    "how well am i doing weekly",
    "how well am i doing",
    "how well am i doing this week",
    "am i doing well",
    "how am i getting on",
    "how am i performing",
    "how's my business doing",
    "how well is my business doing",
    "is business good",
    "how did i do last week",
    "how was my week",
    "how was last week",
    "how's the week been",
    "how many bookings a week",
    "weekly bookings",
    "my weekly stats",
    "how was my month",
    "how much do i make a week",
  ])("%p → pv.analytics", (message) => {
    expect(route(message)).toBe("pv.analytics");
  });
});

describe("the diary-ahead and time-off asks stay where they were", () => {
  it.each([
    ["how's my week", "pv.week"],
    ["how's my week looking", "pv.week"],
    ["how busy am i this week", "pv.week"],
    ["how many bookings this week", "pv.week"],
    ["any gaps this week", "pv.gaps"],
    ["how many bookings can i take a week", null],
  ])("%p is not read as the business question", (message, expected) => {
    const id = route(message);
    if (expected) expect(id).toBe(expected);
    else expect(id).not.toBe("pv.analytics");
  });
});

describe("asked by the week, Becca answers by the week", () => {
  // Wednesday 16 Dec 2026. The past 7 days are 9–15 Dec; the week before, 2–8 Dec.
  const now = new Date("2026-12-16T12:00:00");
  const run = (rawMessage: string) => {
    const ctx = {
      entities: {},
      hat: "provider",
      rawMessage,
      verbatimMessage: rawMessage,
      bookings: [],
      now,
      userId: "u1",
    } as unknown as CapabilityContext;
    return getCapability("pv.analytics", "provider")!.run(ctx);
  };
  const book = (date: string, n = 1) => {
    for (let i = 0; i < n; i++) mockRows.push({ booking_date: date, status: "completed", user_id: `c${mockRows.length}` });
  };

  beforeEach(() => {
    mockRows.length = 0;
  });

  it("gives the past 7 days against the week before, and the weekly average", async () => {
    book("2026-12-10", 3);
    book("2026-12-15", 2); // 5 in the past 7 days
    book("2026-12-03", 2); // 2 the week before
    book("2026-11-20", 1);
    book("2026-12-16"); // today: not a finished day, so not counted
    book("2026-12-20"); // ahead: not counted

    const result = await run("how well am i doing weekly");

    expect(result.text).toContain("**5** bookings in the past 7 days, up from **2** the week before.");
    expect(result.headline).toEqual({ value: "5", label: "bookings in the past 7 days" });
    expect(result.card?.title).toBe("LAST 8 WEEKS");
    const rows = result.card?.rows ?? [];
    expect(rows).toHaveLength(8);
    expect(rows[rows.length - 1]).toMatchObject({ title: "Past 7 days", tag: "5", highlight: true });
    expect(rows.map((r) => r.tag).reduce((a, b) => a + Number(b), 0)).toBe(8);
    // Never a money figure.
    expect(result.text).not.toMatch(/£/);
  });

  it("averages only over the weeks since the first booking", async () => {
    book("2026-12-03", 2);
    book("2026-12-12", 4);

    const result = await run("how was my week");

    // Two weeks with bookings in them: (2 + 4) / 2, not / 8.
    expect(result.text).toContain("You average about **3** a week over the last 2 weeks.");
    expect(result.text).toContain("up from **2** the week before");
  });

  it("says so plainly when there's nothing to count", async () => {
    book("2026-12-20"); // only a future booking

    const result = await run("how well am i doing weekly");

    expect(result.text).toMatch(/^No bookings in the past 8 weeks/);
    expect(result.card).toBeUndefined();
  });

  it("still answers by the month when the week isn't mentioned", async () => {
    book("2026-12-10", 3);

    const result = await run("how well am i doing");

    expect(result.text).toMatch(/last 30 days|this past month/);
    expect(result.card?.title).toBe("LAST 90 DAYS");
  });
});
