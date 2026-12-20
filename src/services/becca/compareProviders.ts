import type { Provider } from "../ProviderDataService";
import { getProviderPriceRanges } from "../databaseService";
import { askChip, money } from "./capabilities/shared";
import type { CapabilityResult, ConversationContext } from "./types";

// Only standalone follow-ups. An explicit service, new location or date
// must still reach the normal search and availability capabilities.
export function comparisonIntent(message: string) {
  const text = message.toLowerCase().replace(/’/g, "'").trim()
    .replace(/[?!.]+$/, "").replace(/^(?:can you |could you |please )/, "")
    .replace(/ please$/, "");
  if (/^(?:compare (?:them|these|those|the options|the two|both)(?: providers| options| for me)?|how do they compare|which (?:one )?(?:would you (?:pick|choose|recommend)|is best)|help me choose)$/.test(text)) return "compare";
  const metric = text.replace(/^(?:who|which(?: one)?)(?: of (?:these|them|those))?(?:'s| is| has| are) (?:the )?/, "")
    .replace(/^(?:sort (?:them )?by |show me (?:the )?)/, "")
    .replace(/ (?:one|first|of them|out of these)$/, "");
  if (/^(?:cheapest|cheaper|lowest price|most affordable|price)$/.test(metric)) return "price";
  if (/^(?:highest rated|best rated|top rated|highest rating|best reviews|rating)$/.test(metric)) return "rating";
  if (/^(?:most reviews|most reviewed|review count)$/.test(metric)) return "reviews";
  return undefined;
}

export function providerList(cards: Provider[]) {
  return cards.map(card => ({
    slug: card.id, displayName: card.name, card,
    ...(card.providerId ? { dbId: card.providerId } : {}),
  }));
}

export async function compareProviders(
  intent: NonNullable<ReturnType<typeof comparisonIntent>>,
  list: NonNullable<ConversationContext["lastProviders"]>,
): Promise<CapabilityResult> {
  const cards = list.flatMap(entry => entry.card ? [entry.card] : []);
  const missing = cards.flatMap(p => p.minPrice == null && p.providerId ? [p.providerId] : []);
  let ranges = new Map<string, { min: number; max: number }>();
  if (missing.length) {
    try {
      ranges = await getProviderPriceRanges(missing);
    } catch {
      // A price lookup failure must not prevent a review comparison.
    }
  }
  const providers = cards.map(p => {
    const range = p.providerId ? ranges.get(p.providerId) : undefined;
    return range ? { ...p, minPrice: range.min, maxPrice: range.max } : p;
  });
  const score = (p: Provider) => {
    if (intent === "price") return p.minPrice == null ? -Infinity : -p.minPrice;
    if (intent === "reviews") return p.reviewCount ?? -Infinity;
    return p.rating ?? -Infinity;
  };
  if (intent !== "compare") providers.sort((a, b) => score(b) - score(a));

  const summary = (label: string, value: (p: Provider) => number | undefined,
    format: (n: number) => string, lower = false) => {
    const values = providers.map(value).filter((n): n is number => n != null && Number.isFinite(n));
    if (!values.length) return `I couldn't verify ${label.toLowerCase()} for these providers.`;
    const best = lower ? Math.min(...values) : Math.max(...values);
    const names = providers.filter(p => value(p) === best).map(p => p.name);
    const scope = values.length < providers.length ? ` (based on ${values.length} of ${providers.length})` : "";
    return `**${label}:** ${names.join(", ")} at **${format(best)}**${scope}.`;
  };
  const lines = [];
  if (intent === "price" || intent === "compare")
    lines.push(summary("Lowest starting price", p => p.minPrice, money, true));
  if (intent === "rating" || intent === "compare")
    lines.push(summary("Highest rating", p => p.rating, n => n.toFixed(1) + " stars"));
  if (intent === "reviews" || intent === "compare")
    lines.push(summary("Most reviews", p => p.reviewCount, String));

  return {
    text: lines.join("\n"),
    providers,
    card: {
      title: "YOUR SHORTLIST",
      meta: `${providers.length} providers`,
      rows: providers.map(provider => ({
        provider, title: provider.name,
        detail: [provider.rating != null ? `★ ${provider.rating.toFixed(1)} (${provider.reviewCount} ${provider.reviewCount === 1 ? "review" : "reviews"})` : "No rating shown", provider.location].filter(Boolean).join(" · "),
        tag: provider.minPrice != null ? `From ${money(provider.minPrice)}` : "Price unavailable",
      })),
      footer: "Starting prices cover the whole menu. Tap a provider for treatment prices.",
    },
    suggestions: [
      askChip("price", "Cheapest first", "Cheapest first"),
      askChip("rating", "Highest rated first", "Highest rated first"),
      askChip("reviews", "Most reviews first", "Most reviews first"),
    ].filter(chip => chip.id !== intent),
  };
}
