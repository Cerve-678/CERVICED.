import { converse } from "../services/becca/engine";
import { comparisonIntent } from "../services/becca/compareProviders";
import { getProviderPriceRanges, getProviders } from "../services/databaseService";

jest.mock("../services/databaseService", () => ({
  getProviders: jest.fn(),
  getProviderBySlug: jest.fn(async () => null),
  getProviderReviews: jest.fn(async () => []),
  getDirectoryListings: jest.fn(async () => []),
  getProviderPriceRanges: jest.fn(),
  getProviderServiceFacets: jest.fn(async () => ({
    priceRanges: new Map([["id0", { min: 45, max: 90 }], ["id1", { min: 25, max: 50 }]]),
    services: new Map(), specialityText: new Map(), specialityLabels: new Map(), specialities: new Map(),
  })),
  searchProviders: jest.fn(async () => []),
  getBookmarkedProviders: jest.fn(async () => []),
}));

const say = (message: string, conversation?: Parameters<typeof converse>[0]["conversation"]) =>
  converse({ message, hat: "client", bookings: [], ...(conversation ? { conversation } : {}) });

beforeEach(() => {
  jest.clearAllMocks();
  (getProviders as jest.Mock).mockResolvedValue(Array.from({ length: 9 }, (_, i) => ({
    id: "id" + i, slug: "studio-" + i, display_name: "Studio " + i, service_category: "LASHES",
    rating: i === 0 || i === 2 ? 4.9 : 4.5, review_count: i === 1 ? 80 : i === 3 ? 1 : 10,
  })));
  (getProviderPriceRanges as jest.Mock).mockResolvedValue(new Map());
});

it("compares the visible list, then reorders the same profiles without a wider search", async () => {
  const search = await say("find lashes");
  expect(search.context.lastProviders).toHaveLength(8);
  expect(search.message.suggestions?.some(s => s.data?.message === "Compare these providers")).toBe(true);
  const ranked = await say("Which of those is cheapest?", search.context);
  expect(ranked.message.content).toContain("Studio 1");
  expect(ranked.message.content).toContain("£25");
  expect(ranked.message.content).toContain("2 of 8");
  expect(ranked.message.answer?.card?.rows?.[0]?.provider?.id).toBe("studio-1");
  expect(ranked.context.lastProviders?.[0]?.slug).toBe("studio-1");
  const review = await say("who has the most reviews?", ranked.context);
  expect(review.message.content).toContain("80");
  const compare = await say("compare them", review.context);
  expect(compare.message.content).toContain("Studio 0, Studio 2");
  expect(compare.message.content).not.toContain("Studio 8");
  const single = compare.message.answer?.card?.rows?.find(row => row.title === "Studio 3");
  expect(single?.detail).toContain("(1 review)");
  expect(getProviders).toHaveBeenCalledTimes(1);
});

it("can compare ratings when prices fail without inventing a winner", async () => {
  const search = await say("find lashes");
  (getProviderPriceRanges as jest.Mock).mockRejectedValueOnce(new Error("offline"));
  const reply = await say("highest rated first", search.context);
  expect(reply.message.content).toContain("4.9");
  expect(reply.message.answer?.card?.rows?.some(row => row.tag === "Price unavailable")).toBe(true);
});

it.each(["cheapest nails in Leeds", "best rated lashes tomorrow", "compare them with my booking"])(
  "does not swallow a new question about %s", ask => expect(comparisonIntent(ask)).toBeUndefined(),
);

it("uses the second visible provider after sorting instead of reading 'one' as first", async () => {
  const search = await say("find lashes");
  const ranked = await say("cheapest first", search.context);
  const picked = await say("tell me about the second one", ranked.context);
  expect(picked.message.content).toContain("Studio 0");
  expect(picked.context.entities.provider?.value.slug).toBe("studio-0");
});

it("removes a budget through the retry chip and accepts a replacement limit", async () => {
  const search = await say("find lashes under £10");
  const retry = search.message.suggestions?.find(s => s.id === "nofilter");
  expect(retry?.data?.message).toBeTruthy();
  const all = await say(retry!.data!.message!, search.context);
  expect(all.context.entities.money).toBeUndefined();
  expect(all.message.answer?.card?.rows).toHaveLength(8);
  const limited = await say("under £30 instead", all.context);
  expect(limited.message.answer?.card?.rows?.map(row => row.title)).toEqual(["Studio 1"]);
  const cleared = await say("remove my budget", limited.context);
  expect(cleared.message.answer?.card?.rows).toHaveLength(8);
});
