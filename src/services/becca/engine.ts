// The engine: message in, answer out.
//
// Flow: resolve entities → understand (pick a capability) → check for
// ambiguity → run the capability → present the result.
//
// The confidence bands are load-bearing, not decoration:
//   high   → answer directly
//   medium → answer, but say the assumption out loud
//   low    → DON'T guess. Say she didn't catch it, offer ranked options.
//
// That last band is the whole point of building this before an LLM: Becca is
// honest about not understanding rather than confidently doing the wrong
// thing, and it's the exact seam a model later improves.

import { BookingStatus, type ConfirmedBooking } from "../../types/booking";
import type { AddToCartParams } from "../../types/cart";
import type {
  AnswerLayout,
  AwaitedDetail,
  BeccaAnswer,
  BeccaHat,
  Capability,
  CapabilityContext,
  CapabilityResult,
  ChatMessage,
  ChatSuggestion,
  ConversationContext,
  EntityBag,
  PendingAction,
  PersonalContext,
  ProviderRef,
  ResolvedEntity,
  Understanding,
} from "./types";
import { scoreToConfidence, SUGGESTION_MEMORY } from "./types";
import userLearningService from "../userLearningService";
import { nameInAsk, resolveEntities, resolveMoney, resolveProvider } from "./entityResolver";
import { understand } from "./matcher";
import { compareProviders, comparisonIntent, providerList } from "./compareProviders";
import { bookingReply } from "./manualBooking";
import { isContactRequest } from "./clientContact";
import { normalizeAsk } from "./askNormaliser";
import { capabilitiesFor, fitsSetup, getCapability, thinkingFor, toToolSchema } from "./registry";
import { smallTalkReply } from "./smallTalk";
import { askChip, chip, dayLabel, navChip } from "./capabilities/shared";
import type { BeccaAIInterpreter } from "./aiInterpreter";
import { isBeccaNavigationSuggestion } from "./navigationContract";
import { providerDestination } from "./providerNavigation";

export interface EngineInput {
  message: string;
  hat: BeccaHat;
  bookings: ConfirmedBooking[];
  /** Client hat: CartContext's addToCart. See CapabilityContext.addToCart. */
  addToCart?: (item: AddToCartParams) => void;
  userId?: string;
  /** Client hat: Account → Your area (users.client_area). See CapabilityContext.clientArea. */
  clientArea?: string | null;
  /** Injected so date logic is deterministic and testable. */
  now?: Date;
  /**
   * What the previous turn established. Pass back what the last `respond()`
   * returned as `context` — the engine is otherwise stateless, so without
   * this every follow-up ("what about Saturday?") arrives with no idea what
   * came before.
   */
  conversation?: ConversationContext;
  /** Exact booking selected from a Becca action card, never free text. */
  selectedBookingId?: string;
  /**
   * Provider hat only: the provider is link-only (takes bookings on their
   * own booking site). Becca then only runs capabilities marked
   * `fitsLinkOnly` and only offers chips that lead to one; anything else
   * gets "that isn't part of your setup". Ignored for the client hat.
   */
  linkOnly?: boolean;
  /**
   * Optional future AI router. It can select a registered capability only;
   * the deterministic matcher remains the fallback when it is absent, unsure
   * or invalid. See aiInterpreter.ts for the safety boundary.
   */
  interpreter?: BeccaAIInterpreter;
  /**
   * Called once, with the chosen capability's loading steps, after the
   * message is understood and before the capability runs. Not called for
   * small talk, fallbacks or ambiguity — nothing is being fetched for those.
   */
  onProgress?: (steps: string[]) => void;
}

/**
 * A reply, plus the context to feed into the next turn.
 *
 * Returned rather than held in a module singleton: the screen owns the
 * conversation, and history-loading/new-chat have to be able to reset it.
 */
export interface EngineReply {
  message: ChatMessage;
  context: ConversationContext;
}

/**
 * Writes awaiting confirmation, keyed by action id.
 *
 * Held in memory deliberately: a pending write must not survive an app
 * restart, and it expires as soon as it's used or superseded. The confirm
 * chip round-trips the id back through a normal message, so no extra
 * transport is needed between the screen and the engine.
 */
const pendingActions = new Map<
  string,
  { action: PendingAction; at: number; hat: BeccaHat; userId?: string }
>();

// Everyday standalone questions must not inherit the previous booking or
// discovery topic. This guard also bypasses optional AI routing, so a simple
// clock question is always instant and deterministic.
const CURRENT_TIME_RE = /^(?:what(?:'s| is)|whats)\s+(?:the\s+)?time(?:\s+is\s+it)?[?!.]*$/i;
const BOOKING_DETAILS_RE = /\b(?:tell me more|more about|details?|break\s+down|what(?:'s| is).*(?:about|with))\b.*\b(?:booking|appointment|appt)\b/i;
// Natural follow-ups to an appointment answer. Unlike broad topic carry-over,
// these are explicitly booking-bound requests, so using the booking just
// discussed is clearer and safer than giving an account-wide generic answer.
const BOOKING_PREP_FOLLOW_UP_RE = /\b(?:prep|prepare|preparation|form|forms|intake|patch\s*test|aftercare|instructions?|what\s+(?:do|should|need).*(?:bring|do|know|fill))\b/i;

// Becca can help with beauty and booking context, but she is not a clinician.
// Keep this ahead of routing so a model, matcher, or future capability can
// never turn a symptom or diagnosis request into advice.
const MEDICAL_OR_DERMATOLOGY_RE = /\b(?:diagnos(?:e|is|ed|ing)|medical|dermatolog(?:y|ist|ical)|skin\s+(?:condition|rash|infection|reaction|disease)|eczema|psoriasis|acne|rosacea|fung(?:al|us)|allerg(?:y|ic)|swelling|burn(?:ing|ed)?|bleed(?:ing)?|hives|infection|medication|prescription|antibiotic|treat(?:ment|ing)|cure)\b/i;

// A provider often replies with the verb from the immediately preceding
// capacity answer — e.g. “set”, “set it”, or “yes, set that”. It is only
// meaningful in that one context, so route it there rather than sending a
// one-word message through the broad matcher and surfacing unrelated ideas.
const SET_DAILY_LIMIT_FOLLOW_UP_RE = /^(?:set(?:\s+(?:it|that|the\s+limit|limit|limt|lmit|mit))?|yes(?:\s+please)?|do\s+it)$/i;
// Unlike a bare “set”, this carries enough meaning to work after a restored
// chat too, where ephemeral capability context is intentionally unavailable.
const SET_DAILY_LIMIT_DIRECT_RE = /^set\s+(?:the\s+)?(?:limit|limt|lmit|mit)$/i;

/**
 * A confirmation is only valid for the exchange it was offered in. Beyond
 * this the user has moved on, and running a write they asked about ten
 * minutes and six questions ago is not what they meant.
 */
const PENDING_ACTION_TTL_MS = 5 * 60 * 1000;

/** An AI routing enhancement must never leave a chat message waiting forever. */
const AI_INTERPRETER_TIMEOUT_MS = 3_500;

/**
 * Only one write is ever pending at a time. Offering a new one supersedes the
 * old, which is what the UI already implies — the previous confirm chips are
 * scrolled away and no longer the live question.
 */
function setPendingAction(
  action: PendingAction,
  hat: BeccaHat,
  userId?: string,
): void {
  pendingActions.clear();
  const entry = { at: Date.now(), hat, ...(userId ? { userId } : {}) };
  pendingActions.set(action.id, { ...entry, action });
  // The alternative is registered as its own action under its own id, so its
  // button round-trips exactly like the main one.
  if (action.alternative) {
    const { id, confirmLabel, run } = action.alternative;
    pendingActions.set(id, { ...entry, action: { id, describe: action.describe, confirmLabel, run } });
  }
}

/** Prefix that marks a message as a confirmation, not natural language. */
const CONFIRM_PREFIX = "__becca_confirm__:";

export function confirmToken(id: string): string {
  return `${CONFIRM_PREFIX}${id}`;
}

/** A confirm token is an internal instruction, never something to show the
 *  person as their own message — the chip they tapped says it in words. */
export function isConfirmToken(message: string): boolean {
  return message.startsWith(CONFIRM_PREFIX);
}

/** Backing out — of a pending write, or of the conversation generally. */
const DISMISSAL_RE =
  /^(never ?mind|nevermind|no thanks?|no ta|cancel that|forget it|leave it|not now|nothing|nah|no)\.?$/i;

/**
 * Reuses last turn's entities for anything this message didn't resolve.
 *
 * Only fills gaps — a value the current message resolved always wins, so
 * "what about hair instead?" switches service rather than stubbornly keeping
 * nails. Bookings are deliberately NOT carried: they're specific enough that
 * a stale one silently answering a new question is worse than asking.
 */
function carryForward(
  current: EntityBag,
  prior: ConversationContext | undefined,
  hat: BeccaHat,
): EntityBag {
  if (!prior) return current;
  const p = prior.entities;
  // Provider hat carries nothing. Its capabilities are all about the
  // provider's OWN business ("what's on today", "my clients") and none take
  // a service/provider/money entity — carrying one only produces a spurious
  // "Assuming you meant nails, today —" on an answer that never used it.
  if (hat === "provider") return current;
  // A provider and a listing are both "who we're talking about", so naming
  // either one replaces the other: never one carried in beside the other.
  const named = current.provider != null || current.listing != null;
  return {
    ...current,
    ...(current.service ? {} : p.service ? { service: p.service } : {}),
    ...(named ? {} : p.provider ? { provider: p.provider } : {}),
    ...(named ? {} : p.listing ? { listing: p.listing } : {}),
    ...(current.money ? {} : p.money ? { money: p.money } : {}),
    // Date is NOT carried: "what about Saturday?" is precisely a request to
    // CHANGE the date, and a sticky one would make every later question
    // silently about the first day mentioned.
  };
}

/** A pronoun standing in for the provider under discussion. */
const PRONOUN_RE = /\b(they|them|their|theirs|she|her|hers|he|him|his|it)\b/i;

/** "the first one", "that one", "the second", "number 2". */
const ORDINALS: Record<string, number> = {
  first: 0, "1st": 0,
  second: 1, "2nd": 1, two: 1,
  third: 2, "3rd": 2, three: 2,
  fourth: 3, "4th": 3, four: 3,
  fifth: 4, "5th": 4, five: 4,
  sixth: 5, seventh: 6, eighth: 7, last: -1,
};

/**
 * Resolves "the first one" against the providers Becca last showed.
 *
 * Without this, every reference to a result Becca just displayed matched
 * nothing — the single most jarring break in a real conversation, because
 * the user is pointing at something visibly on screen.
 */
function resolveOrdinalReference(
  message: string,
  prior: ConversationContext | undefined,
): EntityBag["provider"] | undefined {
  const list = prior?.lastProviders;
  if (!list || list.length === 0) return undefined;

  const lower = message.toLowerCase();
  // Must look like a reference to a listed item, not a bare number in some
  // unrelated sentence ("under 50").
  if (!/\b(that|this|the|number|option|no\.?)\s*\w*\b|\bone\b/.test(lower)) {
    return undefined;
  }

  let index: number | undefined;
  for (const [word, i] of Object.entries(ORDINALS)) {
    if (new RegExp(`(^|[^a-z0-9])${word}([^a-z0-9]|$)`, "i").test(lower)) {
      index = i;
      break;
    }
  }
  // "one" in "that one" is a pronoun, not a request for the first result.
  if (/\b(?:number|option|no\.?)\s+one\b/.test(lower)) index = 0;
  // "number 2" / "option 3"
  const numbered = lower.match(/\b(?:number|option|no\.?)\s*(\d+)\b/);
  if (numbered?.[1]) {
    if (Number(numbered[1]) < 1) return undefined;
    index = Number(numbered[1]) - 1;
  }

  // A bare "that one" with a single result is unambiguous.
  if (index === undefined && /\b(that|this)\s+one\b/.test(lower) && list.length === 1) {
    index = 0;
  }
  if (index === undefined) return undefined;

  const target = index === -1 ? list[list.length - 1] : list[index];
  if (!target) return undefined;

  return {
    kind: "provider",
    value: {
      slug: target.slug,
      ...(target.dbId ? { dbId: target.dbId } : {}),
      displayName: target.displayName,
    },
    confidence: 0.85,
    sourceText: message,
    label: target.displayName,
  };
}

/**
 * The conversational entry point: replies AND returns the context to pass
 * into the next turn. Prefer this over `respond()` — a caller that drops the
 * context gets an assistant that can't follow a conversation.
 */
export async function converse(input: EngineInput): Promise<EngineReply> {
  const reply = await respond(input);
  return { message: reply, context: lastContextByHat[input.hat] };
}

/**
 * Context produced by the most recent `respond()` call for each hat.
 *
 * `respond` has many early returns (confirmations, dismissals, ambiguity,
 * fallbacks) and threading a return-tuple through all of them would obscure
 * the actual logic. Keeping one slot per hat means a background client reply
 * cannot overwrite the context returned by a provider turn (or vice versa).
 */
const lastContextByHat: Record<BeccaHat, ConversationContext> = {
  client: { hat: "client", entities: {} },
  provider: { hat: "provider", entities: {} },
};

function setLastContext(hat: BeccaHat, context: ConversationContext): void {
  lastContextByHat[hat] = { ...context, hat };
}

/**
 * A reply this many words or fewer that supplies the detail Becca asked for
 * is the answer to her question. "Lola Studio", "nails please", "the second
 * one", "this weekend" — answers are short; new questions usually aren't.
 */
const SHORT_ANSWER_WORDS = 5;

/** The details Becca can ask for and then carry into the next turn. */
function isAskableKind(kind: string): kind is AwaitedDetail["kind"] {
  return kind === "booking" || kind === "service" || kind === "provider" || kind === "listing" || kind === "date";
}

/** An open question lives for one turn: every new turn starts without it. */
function withoutAwaiting(context: ConversationContext | undefined): ConversationContext | undefined {
  if (!context?.awaiting && !context?.manualBooking) return context;
  const { awaiting: _answeredOrDropped, manualBooking: _previousDraft, ...rest } = context;
  return rest;
}

/** Entities worth carrying into the answer turn: what resolved, not what didn't. */
function settled(entities: EntityBag): EntityBag {
  const { ambiguous: _unresolved, ...rest } = entities;
  return rest;
}

/** Marks the reply about to be sent as a question awaiting a detail. */
function holdQuestion(hat: BeccaHat, awaiting: AwaitedDetail | undefined): void {
  if (awaiting) setLastContext(hat, { ...lastContextByHat[hat], awaiting });
}

/** The person just answered Becca's question: run the question it answers. */
function answeredUnderstanding(awaiting: AwaitedDetail, entities: EntityBag, ask: string): Understanding {
  return {
    capabilityId: awaiting.capabilityId,
    entities,
    confidence: "high",
    score: 1,
    alternatives: [],
    rawMessage: ask,
  };
}

/**
 * Whether this turn is a link-only provider's. Set once at the top of
 * `respond()`, same reasoning as `lastContextByHat`: every early return and every
 * chip helper needs it, and threading it through all of them would bury the
 * logic. Read through `isLinkOnlyTurn()`, which also checks the hat.
 */
let turnLinkOnly = false;

function isLinkOnlyTurn(hat: BeccaHat): boolean {
  return hat === "provider" && turnLinkOnly;
}

export async function respond(input: EngineInput): Promise<ChatMessage> {
  const now = input.now ?? new Date();
  const { message, hat, bookings, userId, interpreter } = input;
  // A provider conversation cannot continue a client thread (or vice versa).
  // BeccaScreen resets its state on a switch, but this is the engine's own
  // boundary for callers, restored state, and future surfaces.
  const conversation = input.conversation?.hat && input.conversation.hat !== hat
    ? undefined
    : input.conversation;
  turnLinkOnly = hat === "provider" && input.linkOnly === true;
  // Early returns (confirmation, safety boundary, social reply) still need
  // to hand the caller context from THIS hat. Leaving a module-global context
  // from the prior turn here was enough for a fast hat switch to revive an
  // old client thread on the next provider message.
  setLastContext(hat, withoutAwaiting(conversation) ?? { hat, entities: {} });

  // A confirmation short-circuits everything: it's not natural language and
  // must never be re-parsed as an intent.
  if (message.startsWith(CONFIRM_PREFIX)) {
    return runPendingAction(message.slice(CONFIRM_PREFIX.length), hat, userId);
  }

  // In a payment question “no” means nothing collected, not cancel.
  if (hat === "provider" && !input.linkOnly && conversation?.manualBooking &&
      !isContactRequest(message) && !/\b(?:add|book|show|cancel|change|what|who|how|when|where|any)\b/i.test(message)) {
    const reply = bookingReply(message, now, conversation.manualBooking);
    if (reply) return manualBookingMessage(reply);
  }

  // Declining a pending write is a real answer, not a failure to understand —
  // routing "never mind" into the "didn't catch that" fallback made backing
  // out of a confirmation feel like Becca had lost the thread.
  if (DISMISSAL_RE.test(message.trim())) {
    pendingActions.clear();
    return message_(
      { content: "No problem — left as it is." },
      hat,
    );
  }

  // This is a boundary, not a generic "out of scope" redirect: Becca remains
  // free to be conversational and helpful beyond booking tasks. She simply
  // must not present medical or dermatology guidance as an expert answer.
  if (MEDICAL_OR_DERMATOLOGY_RE.test(message)) {
    return message_(
      {
        content:
          "I can’t give medical or dermatology advice, or diagnose a skin concern. A qualified healthcare professional or dermatologist can give you the right guidance.",
      },
      hat,
    );
  }

  if (
    hat === "provider" &&
    // Link-only pros have no booking rules; the ask falls through to the
    // matcher and gets the not-in-your-setup reply.
    !isLinkOnlyTurn(hat) &&
    (
      SET_DAILY_LIMIT_DIRECT_RE.test(message.trim()) ||
      (
        conversation?.lastCapabilityId === "pv.capacity" &&
        SET_DAILY_LIMIT_FOLLOW_UP_RE.test(message.trim())
      )
    )
  ) {
    // Preserve the active thread: the provider may use Back after changing
    // the setting and should land in the same capacity conversation.
    setLastContext(hat, withoutAwaiting(conversation) ?? { hat, entities: {} });
    return message_(
      {
        content: "You can set it under Booking Rules — choose the maximum bookings per day.",
        suggestions: [navChip("booking-rules", "Set a daily limit", "bookingRules")],
      },
      hat,
      { title: "Set daily limit" },
    );
  }

  if (hat === "provider" && /^(?:how (?:do|can) i |where (?:do|can) i )(?:change|edit|set|find|update) (?:this|that|it)[?!.]*$/i.test(message.trim())) {
    const previous = conversation?.lastCapabilityId;
    const topic = previous === "pv.app_navigation" ? conversation?.lastNavigationAsk
      : previous === "pv.hours" || previous === "pv.timeoff" || previous === "pv.today" ? "schedule"
      : previous === "pv.capacity" ? "booking rules"
      : undefined;
    const destination = topic ? providerDestination(topic) : undefined;
    if (destination) {
      const linkOnly = isLinkOnlyTurn(hat);
      const screen = linkOnly && destination.fullBookingOnly ? "schedule" : destination.screen;
      return message_({
        content: linkOnly && destination.fullBookingOnly
          ? `That setting is managed on your own booking site. You can edit the opening hours shown on your CERVICED profile here.`
          : `Go to **${destination.path}**. ${destination.detail}`,
        suggestions: [navChip("change-setting", linkOnly && destination.fullBookingOnly ? "Open Opening Hours" : `Open ${destination.title}`, screen)],
      }, hat);
    }
  }

  // A short social turn should feel like a conversation, not an intent that
  // failed to parse. Keep this deliberately narrow: "hi, can you find nails?"
  // is a real request and must continue through the capability matcher.
  const socialReply = buildSocialReply(message, hat);
  if (socialReply) return socialReply;

  const shortlist = conversation?.lastProviders;
  const comparison = hat === "client" && !conversation?.awaiting &&
    conversation?.lastCapabilityId?.startsWith("discover.") && comparisonIntent(message);
  if (comparison && shortlist && shortlist.length > 1 && shortlist.every(entry => entry.card)) {
    const result = await compareProviders(comparison, shortlist);
    const providers = result.providers ?? [];
    setLastContext(hat, {
      ...conversation,
      entities: conversation?.entities ?? {},
      lastProviders: providerList(providers),
      lastCapabilityId: "discover.compare",
    });
    return message_({
      content: result.text,
      suggestions: result.suggestions ?? [],
      providerRecommendations: providers,
      understood: { capabilityId: "discover.compare" },
      ...answerFrom(result),
    }, hat);
  }

  // People type "i want to do allmond" and "is there any one who can do
  // lashes". Repair the ask ONCE, here, so entity resolution, capability
  // matching and every capability's own regexes all read the same corrected
  // text instead of each rediscovering the same typos. `message` stays
  // verbatim above this point, where the confirmation prefix and the social/
  // dismissal short-circuits need the user's exact words.
  // A budget-only reply refines a completed, read-only provider search.
  // Keep its area and other filters, and never replay an action or a date.
  const budgetReply = message.toLowerCase().trim().replace(/[?!.]+$/, "")
    .replace(/^(?:please |what about |how about )/, "").replace(/ (?:instead|please)$/, "");
  const newBudget = resolveMoney(budgetReply);
  const clearBudget = /^(?:(?:show me |try )?without|remove|drop|clear|ignore) (?:the |my |that )?(?:budget|price limit|price filter)$|^no (?:budget|price limit)$/.test(budgetReply);
  const refineSearch = hat === "client" && !conversation?.awaiting &&
    conversation?.lastCapabilityId === "discover.find" && conversation.lastDiscoveryAsk &&
    conversation.entities.service && !conversation.entities.date &&
    (clearBudget || newBudget?.sourceText === budgetReply);
  const searchMessage = refineSearch ? conversation.lastDiscoveryAsk! : message;
  // Keep contact details out of discovery queries and AI interpretation.
  const contactRequest = hat === "provider" && isContactRequest(message, conversation?.lastCapabilityId);
  const ask = contactRequest ? "add a client" : normalizeAsk(searchMessage);
  const menuName = /\bwhat (?:services? |treatments? )?(?:does|do) .+? (?:do|offer|have)\b/i.test(ask)
    ? nameInAsk(ask) : undefined;
  if (hat === "provider" && menuName) return modeGuidance(hat);
  // Answers to "Which provider do you mean?" are short; see SHORT_ANSWER_WORDS.
  const shortReply = ask.trim().split(/\s+/).length <= SHORT_ANSWER_WORDS;

  let entities: EntityBag = {};
  try {
    entities = contactRequest ? {} : refineSearch ? {
      service: conversation.entities.service!,
      ...(newBudget ? { money: newBudget } : {}),
    } : await resolveEntities(ask, bookings, now, {
      // A listing's name answers "which provider?" too: the client may mean
      // one that isn't on CERVICED yet.
      expectingProvider:
        (conversation?.awaiting?.kind === "provider" || conversation?.awaiting?.kind === "listing") && shortReply,
    });
  } catch {
    // Entity resolution touches the network for providers. If it fails we
    // still want a useful reply from phrase matching alone, rather than an
    // error bubbling into the chat.
    entities = {};
  }

  // A booking action card already names one real record. Preserve that exact
  // selection instead of asking the resolver to infer it again from the
  // chip's human-readable message (which can be ambiguous for repeat visits).
  if (input.selectedBookingId) {
    const selected = bookings.find((booking) => booking.id === input.selectedBookingId);
    if (selected) {
      entities = {
        ...entities,
        booking: {
          kind: "booking",
          value: selected,
          confidence: 1,
          sourceText: "selected booking",
          label: `${selected.serviceName} with ${selected.providerName}`,
        },
        ...(entities.ambiguous
          ? { ambiguous: entities.ambiguous.filter((entry) => entry.kind !== "booking") }
          : {}),
      };
    }
  }

  // A new business name must never inherit the last menu or default to
  // the only upcoming booking. Keep the question open for a corrected name.
  const menuReply = shortReply && conversation?.awaiting?.capabilityId === "discover.provider_services";
  const menuQuestion = !!menuName || menuReply;
  const menuKind = entities.listing ? "listing" : "provider";
  const menuId = menuKind === "listing" ? "discover.listing" : "discover.provider_services";
  if (menuName && !entities.provider && !entities.listing && !entities.ambiguous?.length &&
      !entities.service && !entities.booking) {
    setLastContext(hat, { hat, entities: {}, awaiting: { capabilityId: menuId, kind: "provider", entities: {} } });
    return message_({
      content: `I couldn’t find “${menuName}”. Can you check the spelling or send their full business name?`,
    }, hat, { title: "Check the business name" });
  }

  // Carry forward what the last turn established. "What about Saturday?"
  // means nothing on its own — it only works because the previous turn was
  // about nails. Anything this message resolved for itself always wins.
  // Snapshot before merging prior context: the difference is exactly what was
  // carried, which is the only thing worth calling an assumption.
  const fromMessage = entities;
  if (!refineSearch && !menuQuestion) entities = carryForward(entities, conversation, hat);

  // Booking references are not carried by default (a stale appointment would
  // be dangerous), but an explicit "tell me more about that booking" is a
  // safe, unambiguous request to continue the booking just discussed.
  if (!entities.booking && hat === "client" && BOOKING_DETAILS_RE.test(message) && conversation?.lastBooking) {
    entities = {
      ...entities,
      booking: conversation.lastBooking,
      ...(entities.ambiguous
        ? { ambiguous: entities.ambiguous.filter((entry) => entry.kind !== "booking") }
        : {}),
    };
  }

  if (!entities.booking && hat === "client" && BOOKING_PREP_FOLLOW_UP_RE.test(message) && conversation?.lastBooking) {
    entities = {
      ...entities,
      booking: conversation.lastBooking,
      ...(entities.ambiguous
        ? { ambiguous: entities.ambiguous.filter((entry) => entry.kind !== "booking") }
        : {}),
    };
  }

  // Seed the outgoing context from what we know NOW. Every early return below
  // (ambiguity, low confidence, a capability that threw) then still hands the
  // next turn the topic and the last shown list — losing them on a fallback
  // is what would make one unclear message reset the whole conversation.
  setLastContext(hat, {
    hat,
    entities,
    ...(conversation?.lastCapabilityId
      ? { lastCapabilityId: conversation.lastCapabilityId }
      : {}),
    ...(conversation?.lastNavigationAsk ? { lastNavigationAsk: conversation.lastNavigationAsk } : {}),
    ...(conversation?.lastProviders
      ? { lastProviders: conversation.lastProviders }
      : {}),
    ...(entities.booking ? { lastBooking: entities.booking } : conversation?.lastBooking ? { lastBooking: conversation.lastBooking } : {}),
    // Carried, not dropped: an ambiguity or fallback turn that reset this
    // would let every previously-offered chip come straight back on the next
    // reply — exactly the circling this memory exists to stop.
    ...(conversation?.offeredSuggestions
      ? { offeredSuggestions: conversation.offeredSuggestions }
      : {}),
  });

  // "the first one" / "that one" — resolve an ordinal against the list Becca
  // last showed, before intent matching, so the reference behaves like a
  // named provider rather than an unmatched phrase.
  const referenced = resolveOrdinalReference(message, conversation);
  if (referenced && !fromMessage.provider) {
    entities = { ...entities, provider: referenced };
  }

  // "are THEY any good?", "how do i contact THEM?" — a pronoun standing in
  // for the single provider just discussed. Only when exactly one was shown:
  // with several, "they" is genuinely ambiguous and the capability's own
  // missing-entity prompt is the better answer.
  if (!entities.provider && PRONOUN_RE.test(message)) {
    const shown = conversation?.lastProviders ?? [];
    // Several shown: "they" is genuinely ambiguous. Ask which, rather than
    // silently answering about one of them — the same rule as everywhere
    // else in this engine. Without this the message falls through to a
    // capability that doesn't need a provider and answers the wrong question.
    if (shown.length > 1) {
      entities = {
        ...entities,
        ambiguous: [
          ...(entities.ambiguous ?? []),
          {
            kind: "provider",
            sourceText: message,
            candidates: shown.slice(0, 4).map((sp) => ({
              kind: "provider" as const,
              value: {
                slug: sp.slug,
                ...(sp.dbId ? { dbId: sp.dbId } : {}),
                displayName: sp.displayName,
              },
              confidence: 0.5,
              sourceText: message,
              label: sp.displayName,
            })),
          },
        ],
      };
    }
    const only = shown;
    if (only.length === 1 && only[0]) {
      entities = {
        ...entities,
        provider: {
          kind: "provider",
          value: {
            slug: only[0].slug,
            ...(only[0].dbId ? { dbId: only[0].dbId } : {}),
            displayName: only[0].displayName,
          },
          confidence: 0.8,
          sourceText: message,
          label: only[0].displayName,
        },
      };
    }
  }

  // Is this the answer to the question Becca just asked? "Which provider do
  // you mean?" → "Lola Studio" supplies the provider, and the reviews question
  // from the turn before is the one to answer — matched cold, a bare name
  // would just open Lola Studio's profile.
  const awaiting = conversation?.awaiting;
  const answered = awaiting && entities[awaiting.kind] != null ? awaiting : undefined;
  if (answered) entities = { ...answered.entities, ...entities };
  // A short reply that supplies the detail IS the answer (shortReply, set
  // above). A longer one may be a new question that happens to name it ("how
  // do I contact Lola Studio?"), so it's matched normally and only treated as
  // the answer when it matches nothing else.
  const namedMenu = menuQuestion && (fromMessage.provider || fromMessage.listing);
  let understanding: Understanding = namedMenu
    ? answeredUnderstanding({ capabilityId: menuId, kind: menuKind, entities: {} }, fromMessage, ask)
    : contactRequest
    ? { capabilityId: "pv.add_client", entities: {}, confidence: "high", score: 1, alternatives: [], rawMessage: ask }
    : refineSearch
    ? { capabilityId: "discover.find", entities, confidence: "high", score: 1, alternatives: [], rawMessage: ask }
    : answered && shortReply
    ? answeredUnderstanding(answered, entities, ask)
    : await understandWithFallback(ask, entities, hat, input.interpreter);
  if (answered && (understanding.confidence === "low" || !understanding.capabilityId)) {
    understanding = answeredUnderstanding(answered, entities, ask);
  }

  // Ambiguity outranks everything: if we don't know WHICH booking or provider
  // they meant, answering about the wrong one is worse than asking.
  const ambiguityReply = buildAmbiguityReply(entities, hat);
  if (ambiguityReply) {
    // Picking one of the matches must still answer the question asked.
    const kind = entities.ambiguous?.[0]?.kind;
    const asked = understanding.capabilityId ? getCapability(understanding.capabilityId, hat) : undefined;
    holdQuestion(
      hat,
      awaiting && awaiting.kind === kind && shortReply
        ? awaiting
        : menuQuestion && (kind === "provider" || kind === "listing")
          ? { capabilityId: menuId, kind, entities: {} }
        : asked && kind && isAskableKind(kind) && asked.needs?.some((n) => n.kind === kind)
          ? { capabilityId: asked.id, kind, entities: settled(entities) }
          : undefined,
    );
    return ambiguityReply;
  }

  if (understanding.confidence === "low" || !understanding.capabilityId) {
    return buildFallback(understanding, hat);
  }

  const capability = getCapability(understanding.capabilityId, hat);
  if (!capability) return buildFallback(understanding, hat);

  // Understood, but not something a link-only pro has. Say so plainly rather
  // than answer about CERVICED bookings, clients or prices they don't keep
  // here, and never run the capability.
  if (!fitsSetup(capability, isLinkOnlyTurn(hat))) {
    return message_({
      content:
        "That isn't part of your setup. Your bookings, clients and prices live on your own booking site, so I can't see them here.",
      suggestions: defaultStarters(hat),
    }, hat, { title: "Not part of your setup" });
  }

  if (capability.id === "pv.add_booking") {
    return manualBookingMessage(bookingReply(message, now)!);
  }

  // A required entity that never resolved means we can't run the capability
  // honestly — ask for the missing piece instead of running it half-blind.
  let missing = (capability.needs ?? []).find(
    (n) => n.required && entities[n.kind as keyof EntityBag] == null,
  );
  // "is there a deposit?" with no provider named, from a client whose upcoming
  // bookings are all with one provider: that's who they mean. Not when Becca
  // has just shown a list — then "which one?" is the honest question — and
  // the reply names the provider (see buildAssumption) so it's never silent.
  let providerFromBooking = false;
  if (missing?.kind === "provider" && hat === "client" && !(conversation?.lastProviders?.length)) {
    const booked = await soleUpcomingProvider(bookings);
    if (booked) {
      entities = { ...entities, provider: booked };
      providerFromBooking = true;
      missing = (capability.needs ?? []).find(
        (n) => n.required && entities[n.kind as keyof EntityBag] == null,
      );
    }
  }
  if (missing) {
    if (understanding.confidence !== "high" && matchesOtherMode(ask, hat, understanding.score)) return modeGuidance(hat);
    if (isAskableKind(missing.kind)) {
      holdQuestion(hat, { capabilityId: capability.id, kind: missing.kind, entities: settled(entities) });
    }
    return buildMissingEntityReply(missing.kind, hat, message, bookings, conversation);
  }

  // Understood and about to run: say what Becca is actually doing now, in
  // place of the screen's generic "reading your message".
  input.onProgress?.(thinkingFor(capability, { entities, message: ask }));

  // Client hat only: a provider's own habits as a client say nothing useful
  // about their business questions. Resolved once here rather than per
  // capability — it reads AsyncStorage and several capabilities want it.
  const personal = hat === "client" ? await loadPersonalContext() : undefined;

  const ctx: CapabilityContext = {
    entities,
    hat,
    linkOnly: isLinkOnlyTurn(hat),
    // The repaired ask, not the raw keystrokes: a capability testing its own
    // modifiers ("walk-in", "vegan", "near me") should see the same text the
    // matcher scored, or a typo that Becca understood well enough to route
    // would still silently drop the filter the user asked for.
    rawMessage: ask,
    // The unrepaired keystrokes, for the one capability that reads a token's
    // shape rather than its meaning. See CapabilityContext.verbatimMessage.
    verbatimMessage: searchMessage,
    bookings,
    now,
    ...(hat === "client" && input.addToCart ? { addToCart: input.addToCart } : {}),
    ...(userId ? { userId } : {}),
    ...(hat === "client" && input.clientArea ? { clientArea: input.clientArea } : {}),
    ...(hat === "provider" && input.selectedBookingId ? { selectedBookingId: input.selectedBookingId } : {}),
    ...(personal ? { personal } : {}),
  };

  let result: CapabilityResult;
  try {
    result = await capability.run(ctx);
  } catch {
    // Capabilities call databaseService, which throws on error by contract.
    // Becca degrades to an honest failure rather than inventing an answer.
    return message_(
      {
        content:
          "I couldn't pull that up just now — something went wrong on my end. Try again in a moment?",
      },
      hat,
      { title: "Unable to load that" },
    );
  }

  // A write awaiting confirmation replaces the normal follow-ups entirely:
  // the only two things to do next are confirm it or don't, and offering
  // unrelated chips alongside a pending write invites a mis-tap.
  if (result.pendingAction) {
    const action = result.pendingAction;
    setPendingAction(action, hat, userId);
    return message_({
      content: result.text,
      suggestions: [
        {
          id: `confirm-${action.id}`,
          text: action.confirmLabel,
          action: "message",
          data: { message: confirmToken(action.id) },
          display: "action",
        },
        ...(action.alternative
          ? [{
            id: `confirm-${action.alternative.id}`,
            text: action.alternative.confirmLabel,
            action: "message" as const,
            data: { message: confirmToken(action.alternative.id) },
            display: "action" as const,
          }]
          : []),
        {
          id: `cancel-${action.id}`,
          text: "Not now",
          action: "message",
          data: { message: "never mind" },
          display: "action",
        },
      ],
    }, hat, { exactSuggestions: true });
  }

  // Medium confidence: state the assumption rather than let it pass silently.
  const assumption =
    understanding.confidence === "medium" || providerFromBooking
      ? result.assumption ?? buildAssumption(entities, result.text, fromMessage, capability)
      : undefined;

  // Every reply ends with somewhere to go next. Capabilities that supply
  // their own (more specific) suggestions keep them; the rest fall back to
  // these, so a conversation can never dead-end with no options — which is
  // what happened whenever a capability simply forgot to return any.
  const offered =
    result.suggestions && result.suggestions.length > 0
      ? result.suggestions
      : defaultFollowUps(hat);

  // A capability must never produce a dead button. The shared contract is
  // also covered by tests, but filtering here keeps a malformed future
  // capability from reaching a user while development is in progress.
  const routable = offered.filter((suggestion) =>
    isBeccaNavigationSuggestion(hat, suggestion, isLinkOnlyTurn(hat)),
  );

  // Don't offer back the thing the user just asked for. Chips send their
  // `message` verbatim, so a chip whose message matches what was just sent
  // is literally "ask me that again" — which is what made Becca look like
  // she was repeating herself even after an option had been selected.
  const justAsked = message.trim().toLowerCase();
  const deduped = routable.filter(
    (s) => s.data?.message?.trim().toLowerCase() !== justAsked,
  );

  // …and don't re-offer a question already put to the user EARLIER in this
  // conversation. Comparing only against the message just sent (above) still
  // let "What's on today?" reappear on turn 1, 3 and 5, so the pills visibly
  // circled and a question already asked and answered kept coming back.
  //
  // Navigation chips are deliberately exempt: "View booking" is a destination,
  // not a question, and it should stay available on every answer where it's
  // relevant. Only `message` chips — the ones that put words in the user's
  // mouth — are suppressed.
  const alreadyOffered = new Set(conversation?.offeredSuggestions ?? []);
  const isFresh = (s: ChatSuggestion) => {
    const msg = s.data?.message?.trim().toLowerCase();
    // Navigation chips carry no message and are never suppressed.
    return !msg || !alreadyOffered.has(msg);
  };
  const fresh = deduped.filter(isFresh);

  // When everything a capability offered has already been seen, TOP UP with
  // unseen alternatives rather than falling back to the stale set.
  //
  // Falling back to `deduped` here was the flaw in the first version of this:
  // it re-showed exactly the chips the memory had just rejected, so the
  // circling survived precisely in the case the memory existed to fix. A
  // capability typically offers only two or three follow-ups, so "all of them
  // seen" happens quickly in a real conversation.
  const suggestions =
    fresh.length > 0
      ? fresh
      : (() => {
        const unseen = discoveryChips(hat).filter(isFresh);
        // Last resort: everything worth suggesting has been offered recently.
        // Show the capability's own options rather than an empty reply — a
        // dead end is worse than a repeat.
        return unseen.length > 0 ? unseen.slice(0, 3) : deduped.length > 0 ? deduped : defaultFollowUps(hat);
      })();

  // BeccaScreen hides the recommendation strip when the answer already
  // lists providers. Ordinals and comparisons must use the visible order.
  const cardProviders = result.card?.rows?.flatMap(row => row.provider ? [row.provider] : []) ?? [];
  const displayed = cardProviders.length ? cardProviders : result.providers;
  const shownProviders = hat !== "client" ? [] : displayed?.length
    ? providerList(displayed)
    : (conversation?.lastProviders ?? []);

  // Hand the next turn everything it needs to resolve a follow-up: what was
  // being discussed, what was answered, and what was shown (so "the first
  // one" points at a real provider).
  setLastContext(hat, {
    hat,
    entities,
    lastCapabilityId: capability.id,
    ...(capability.id === "discover.find" ? { lastDiscoveryAsk: searchMessage } : {}),
    ...(capability.id === "pv.app_navigation" ? { lastNavigationAsk: ask } : {}),
    ...(entities.booking ? { lastBooking: entities.booking } : conversation?.lastBooking ? { lastBooking: conversation.lastBooking } : {}),
    // A turn that shows no providers must NOT erase the list the user is
    // still looking at: "find nails" -> "any free Saturday?" -> "none" ->
    // "the first one" still refers to what's on screen. Only a turn showing
    // a NEW list replaces it.
    ...(shownProviders.length > 0 ? { lastProviders: shownProviders } : {}),
    offeredSuggestions: rememberOffered(
      conversation?.offeredSuggestions,
      suggestions,
    ),
  });

  const factualContent = assumption ? `${assumption}\n\n${result.text}` : result.text;
  const content = capability.id === "pv.add_client" ? factualContent : await composeWithFallback(interpreter, {
    message,
    hat,
    capabilityId: capability.id,
    factualContent,
  });

  return message_(
    {
      content,
      suggestions,
      ...(result.providers ? { providerRecommendations: result.providers } : {}),
      ...(result.inspiration ? { inspiration: result.inspiration } : {}),
      ...answerFrom(result),
      understood: { capabilityId: capability.id },
    },
    hat,
    undefined,
  );
}

/**
 * The reply's shape, from what the capability returned. A single fact leads
 * big; a run of two or more steps was a real search, so the steps lead and
 * fold away; anything else with a card is a quick look-up, card first.
 */
export function chooseLayout(result: CapabilityResult): AnswerLayout | null {
  if (!result.headline && !result.card) return null;
  if (result.layout) return result.layout;
  if (result.headline) return "headline";
  if (!result.card) return null;
  return (result.work?.length ?? 0) >= 2 ? "stepsThenCard" : "cardFirst";
}

function answerFrom(result: CapabilityResult): { answer?: BeccaAnswer } {
  const layout = chooseLayout(result);
  if (!layout) return {};
  return {
    answer: {
      layout,
      ...(result.headline ? { headline: result.headline } : {}),
      ...(result.card ? { card: result.card } : {}),
      ...(result.work?.length ? { work: result.work } : {}),
    },
  };
}

/**
 * A wider pool of genuinely useful questions, drawn from when a capability's
 * own follow-ups have all been offered recently.
 *
 * This is what stops the "top up" path from being a token gesture: without a
 * pool bigger than any one capability's two or three chips, a conversation
 * runs out of unseen options within a few turns and starts repeating again.
 * Ordered roughly by how often someone actually wants each one, since the
 * top-up takes the first few that haven't been seen.
 *
 * Every message here must match a real capability above the matcher's medium
 * threshold — a chip that lands in the "didn't catch that" fallback is worse
 * than no chip at all.
 */
function discoveryChips(hat: BeccaHat): ChatSuggestion[] {
  if (isLinkOnlyTurn(hat)) return linkOnlyStarterChips();
  if (hat === "provider") {
    return [
      askChip("p-today", "What's on today?", "What's on today?"),
      askChip("p-week", "How's my week?", "How busy am I this week?"),
      askChip("p-gaps", "Where are my gaps?", "Where are my gaps this week?"),
      askChip("p-waitlist", "Who's on my waitlist?", "Who's on my waitlist?"),
      askChip("p-lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
      askChip("p-forms", "Anyone missing a form?", "Who hasn't filled their form in?"),
      askChip("p-inbox", "Any unread messages?", "Any unread messages?"),
      askChip("p-reviews", "How are my reviews?", "How are my reviews?"),
      askChip("p-prices", "What do I charge?", "What do I charge?"),
      askChip("p-policies", "What are my policies?", "What's my cancellation policy?"),
      askChip("p-hours", "What are my hours?", "What are my working hours?"),
      askChip("p-capacity", "Am I near my cap?", "Am I full today?"),
    ];
  }
  return [
    askChip("c-next", "My next appointment", "When's my next appointment?"),
    askChip("c-bookings", "All my bookings", "Show all my bookings"),
    askChip("c-find", "Find someone", "Show me all services"),
    askChip("c-saved", "My saved providers", "Show my saved providers"),
    askChip("c-inspo", "Show me some looks", "Show me some inspiration"),
    askChip("c-top", "Who's best rated?", "Who are the best rated providers?"),
    askChip("c-offers", "Any offers on?", "Any offers on?"),
    askChip("c-prep", "How should I prep?", "How do I prepare for my appointment?"),
    askChip("c-rebook", "Rebook my last one", "Rebook my last appointment"),
    askChip("c-looks", "My saved looks", "Show my saved looks"),
    askChip("c-notifs", "Anything I've missed?", "Any notifications?"),
    askChip("c-profile", "My beauty profile", "Show my beauty profile"),
    askChip("c-help", "What else can you do?", "What can you help with?"),
  ];
}

/**
 * Adds this turn's question-chips to the rolling memory of what's been
 * offered, newest last, capped at SUGGESTION_MEMORY.
 *
 * Only `message` chips are recorded — navigation chips are never suppressed,
 * so remembering them would just crowd real entries out of the window.
 */
function rememberOffered(
  prior: string[] | undefined,
  offered: { data?: { message?: string } }[],
): string[] {
  const next = [...(prior ?? [])];
  for (const suggestion of offered) {
    const msg = suggestion.data?.message?.trim().toLowerCase();
    // Confirmation tokens are single-use plumbing, not questions the user
    // could be re-asked, so they'd only ever waste a slot in the window.
    if (!msg || msg.startsWith(CONFIRM_PREFIX)) continue;
    if (!next.includes(msg)) next.push(msg);
  }
  return next.slice(-SUGGESTION_MEMORY);
}

/**
 * Generic "what now?" options, used when a capability didn't supply its own.
 * Hat-specific because a provider and a client have entirely different next
 * steps — offering a client "Today's bookings" would be meaningless.
 */
function defaultFollowUps(hat: BeccaHat) {
  if (isLinkOnlyTurn(hat)) return linkOnlyStarterChips().slice(0, 3);
  if (hat === "provider") {
    return [
      chip("d-today", "Today's bookings", "What's on today?"),
      chip("d-clients", "My clients", "Show my clients"),
      chip("d-help", "What else can you do?", "What can you help with?"),
    ];
  }
  return [
    chip("d-bookings", "My bookings", "Show my bookings"),
    chip("d-find", "Find someone", "Show me all services"),
    chip("d-help", "What else can you do?", "What can you help with?"),
  ];
}

/**
 * Gives a future model one narrow job: choose an already-registered tool.
 *
 * Entity resolution happens first and capability execution happens after this
 * point, both locally. An unavailable or malformed model result therefore
 * cannot block Becca or grant a client/provider access to the other hat.
 */
async function understandWithFallback(
  message: string,
  entities: EntityBag,
  hat: BeccaHat,
  interpreter?: BeccaAIInterpreter,
): Promise<Understanding> {
  const fallback = understand(message, entities, hat);
  if (hat === "client" && CURRENT_TIME_RE.test(message.trim())) {
    return {
      ...fallback,
      capabilityId: "meta.current_time",
      confidence: "high",
      score: 1,
      alternatives: [],
    };
  }
  if (hat === "client" && entities.booking && BOOKING_DETAILS_RE.test(message)) {
    return {
      ...fallback,
      capabilityId: "booking.details",
      confidence: "high",
      score: 1,
      alternatives: [],
    };
  }
  // A clear local match is already the safest, most precise answer. Letting
  // an external router replace it caused obvious requests such as "my next
  // appointment" to occasionally drift into an unrelated tool. AI is an
  // understanding assist for ambiguous language, not an override for known
  // app commands.
  if (fallback.confidence === "high" && fallback.capabilityId) return fallback;
  if (!interpreter) return fallback;

  try {
    const result = await interpretWithTimeout(interpreter, {
      message,
      hat,
      tools: toToolSchema(hat),
      resolvedEntityKinds: Object.entries(entities)
        .filter(([key, value]) => key !== "ambiguous" && value != null)
        .map(([key]) => key),
    });
    const selected = result?.capabilityId
      ? getCapability(result.capabilityId, hat)
      : undefined;
    if (!result?.capabilityId || !selected) {
      return fallback;
    }
    // A model cannot claim a missing required entity is present. When it
    // picks a capability whose detail never resolved, the engine asks for
    // that detail (the same as a phrase match missing one) — so the pick
    // stands, but never as better than medium.
    if (selected.needs?.some(
      (need) => need.required && entities[need.kind as keyof EntityBag] == null,
    )) {
      return {
        ...fallback,
        capabilityId: selected.id,
        confidence: "medium",
        alternatives: fallback.alternatives.filter((a) => a.capabilityId !== selected.id),
      };
    }

    // Clamp rather than trust a provider's schema adherence. A missing model
    // confidence is intentionally medium: the engine will name any carried
    // context assumption instead of silently pretending certainty.
    const score = Number.isFinite(result.confidence)
      ? Math.max(0, Math.min(1, result.confidence!))
      : 0.35;
    return {
      ...fallback,
      capabilityId: selected.id,
      confidence: scoreToConfidence(score),
      score,
      alternatives: fallback.alternatives.filter(
        (alternative) => alternative.capabilityId !== selected.id,
      ),
    };
  } catch {
    return fallback;
  }
}

/** Resolves null on timeout so the deterministic matcher can respond immediately. */
async function interpretWithTimeout(
  interpreter: BeccaAIInterpreter,
  request: Parameters<BeccaAIInterpreter["interpret"]>[0],
) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      interpreter.interpret(request),
      new Promise<null>((resolve) => {
        timeout = setTimeout(() => resolve(null), AI_INTERPRETER_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

/**
 * Lets a model own how an answer READS without giving it authority over what
 * the answer SAYS.
 *
 * The model may restructure freely — headings, bullets, bold, sentence order,
 * tone. What it may not do is introduce a fact. Every number, price, date and
 * capitalised name in its rewrite must already appear in the deterministic
 * text; `verifyComposition` checks that token by token and discards the whole
 * rewrite on any mismatch.
 *
 * That's the guarantee worth having: a bad rewrite costs formatting, never
 * correctness. In an app where the next tap books an appointment and takes
 * money, "the model occasionally writes £45 when the row says £40" is not a
 * trade worth making for nicer prose.
 */
async function composeWithFallback(
  interpreter: BeccaAIInterpreter | undefined,
  request: {
    message: string;
    hat: BeccaHat;
    capabilityId: string;
    factualContent: string;
  },
): Promise<string> {
  if (!interpreter?.compose) return request.factualContent;
  try {
    const result = await Promise.race([
      interpreter.compose(request),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), AI_INTERPRETER_TIMEOUT_MS)),
    ]);

    // Full rewrite: allowed to be richer than the source, but never to assert
    // anything the source didn't.
    const rewritten = result?.content?.trim();
    if (rewritten && verifyComposition(rewritten, request.factualContent)) {
      return rewritten;
    }

    // Legacy lead-in path, for an interpreter that only implements the old
    // contract. Still deliberately narrow — it prepends to untouched facts.
    const leadIn = result?.leadIn?.trim();
    if (leadIn && isSafeLeadIn(leadIn)) {
      return `${leadIn}\n\n${request.factualContent}`;
    }
    return request.factualContent;
  } catch {
    return request.factualContent;
  }
}

/**
 * Digits, money and percentages — the tokens a wrong value would hide in.
 *
 * The trailing `(?<![.,])` matters: without it a sentence-final "£40." tokenises
 * as `£40.` and fails to match the source's `£40`, so a perfectly correct
 * rewrite gets thrown away for having punctuation. Internal separators are
 * still kept, so "1,200" and "2.30" stay whole.
 */
const NUMERIC_TOKEN_RE = /£?\d[\d,.]*(?<![.,])%?/g;

/**
 * True when every fact in `rewritten` is present in `source`.
 *
 * Two classes are checked, because they fail differently:
 *
 *  - NUMERIC tokens (prices, counts, times, dates, percentages) must match
 *    exactly. This is the class that costs money when wrong, and there is no
 *    such thing as an acceptable approximation of a price.
 *  - CAPITALISED words (provider names, service names, weekdays) must also
 *    appear in the source, so the model can't attribute a booking to the
 *    wrong person or move it to the wrong day. Sentence-initial words and a
 *    small set of ordinary openers are exempt, since a rewrite legitimately
 *    starts sentences in new places.
 *
 * Deliberately one-directional: the rewrite may OMIT source facts (a good
 * rewrite is often shorter) but may never ADD one.
 */
function verifyComposition(rewritten: string, source: string): boolean {
  // A rewrite that balloons is a sign the model started explaining rather
  // than presenting. Cheap structural guard before the token work.
  if (rewritten.length > source.length * 2 + 200) {
    if (__DEV__) {
      console.warn("[becca:compose] rewrite rejected", {
        reason: "rewrite-too-long",
        rewrittenLength: rewritten.length,
        sourceLength: source.length,
      });
    }
    return false;
  }

  const sourceNumbers = new Set(source.match(NUMERIC_TOKEN_RE) ?? []);
  for (const token of rewritten.match(NUMERIC_TOKEN_RE) ?? []) {
    if (!sourceNumbers.has(token)) {
      if (__DEV__) {
        console.warn("[becca:compose] rewrite rejected", {
          reason: "numeric-token-not-in-source",
          token,
        });
      }
      return false;
    }
  }

  const plain = (value: string) => value.replace(/[*_`#>-]/g, " ");
  const sourceWords = new Set(
    (plain(source).match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).map((w) => w.toLowerCase()),
  );

  // Blank the first word of every sentence, heading and list item BEFORE
  // stripping markdown. Two things matter here and both were bugs:
  //  - ORDER: strip markdown first and `## Coming up` becomes `   Coming up`,
  //    so "Coming" stops looking sentence-initial and an ordinary heading gets
  //    rejected as an invented name.
  //  - The `m` flag plus an explicit `\n` branch: markdown is line-oriented,
  //    so every new line is a sentence start. Without it only the very first
  //    line was exempt and every subsequent heading/bullet opener was treated
  //    as a factual claim.
  const midSentence = plain(
    rewritten.replace(/(^|[.!?:]\s*|\n)\s*(?:[#>*+-]+\s*)?(?:\*\*)?[A-Z][A-Za-z'’-]*/gm, " "),
  );
  for (const word of midSentence.match(/\b[A-Z][A-Za-z'’-]{1,}/g) ?? []) {
    if (COMMON_CAPITALS.has(word.toLowerCase())) continue;
    if (!sourceWords.has(word.toLowerCase())) {
      if (__DEV__) {
        // Do not log the word itself: it may be a provider/client name.
        console.warn("[becca:compose] rewrite rejected", {
          reason: "capitalised-token-not-in-source",
          tokenLength: word.length,
        });
      }
      return false;
    }
  }
  return true;
}

/**
 * Capitalised words that carry no factual claim, so a rewrite may use them
 * even when the deterministic text didn't. Anything naming a person, service,
 * place or day is deliberately absent — those must come from the source.
 */
const COMMON_CAPITALS = new Set([
  "i", "i'm", "i've", "i'll", "you", "your", "we", "it", "that", "this",
  "here", "there", "becca", "ok", "okay", "yes", "no", "and", "but", "so",
]);

function isSafeLeadIn(value: string): boolean {
  // The legacy bridge prepends to untouched facts, so it stays narrow: no
  // digits or currency (facts), and no structure (it isn't the answer).
  // The full-rewrite path above is where bold, bullets and headings live now.
  return value.length <= 140
    && !/[\r\n£\d*•#]/.test(value)
    && value.split(/\s+/).filter(Boolean).length <= 22;
}

/**
 * Handles complete, non-task social turns before intent matching — see
 * smallTalk.ts for what counts. The registry's help capability recognises
 * "hi" too, but its full feature list is an awkward answer to a greeting.
 */
function buildSocialReply(message: string, hat: BeccaHat): ChatMessage | null {
  const reply = smallTalkReply(message, hat);
  if (!reply) return null;
  return message_(
    {
      content: reply.content,
      suggestions: reply.chips === "starters" ? defaultStarters(hat) : defaultFollowUps(hat),
    },
    hat,
  );
}

/**
 * Executes a confirmed write.
 *
 * The action is removed from the map before running, so a double-tap on the
 * confirm chip can't perform the same write twice.
 */
async function runPendingAction(
  id: string,
  hat: BeccaHat,
  userId?: string,
): Promise<ChatMessage> {
  const entry = pendingActions.get(id);
  // Cleared before the expiry check as well as before running: an expired
  // entry is dead either way, and leaving it would let a second tap retry it.
  // Everything goes, not just this id — only one write is ever pending (see
  // setPendingAction), so the rest is this one's alternative, which must not
  // run as well.
  pendingActions.clear();

  if (!entry) {
    return message_({
      content: "That's no longer waiting on me — it may already be done.",
    });
  }
  // A write must execute only for the same signed-in user, in the same hat,
  // that it was offered to. The engine is a module singleton shared across
  // both hats and surviving a sign-out/sign-in within the same JS process, so
  // without both checks a confirm token — which is a plain string a user can
  // type by hand, with a guessable `bookmark-<uuid>` shape — could trigger a
  // write that was offered to somebody else's session.
  if (entry.hat !== hat || entry.userId !== userId) {
    return message_({
      content: "That's no longer waiting on me — it may already be done.",
    });
  }
  if (Date.now() - entry.at > PENDING_ACTION_TTL_MS) {
    return message_({
      content: "That one's gone stale — ask me again and I'll set it up fresh.",
    });
  }

  try {
    const done = await entry.action.run();
    return typeof done === "string"
      ? message_({ content: done }, hat)
      : message_({ content: done.text, suggestions: done.suggestions }, hat);
  } catch {
    return message_({
      content: "That didn't go through — something went wrong on my end. Try again?",
    });
  }
}

/**
 * Reads what Becca has learned about this user.
 *
 * Never throws: personalisation is an enhancement, and a failed AsyncStorage
 * read must degrade to "no personalisation" rather than breaking the reply.
 * The three reads are independent, so they run together.
 */
async function loadPersonalContext(): Promise<PersonalContext | undefined> {
  try {
    const [topCategory, favouriteServices, tagContext, insights] =
      await Promise.all([
        userLearningService.getTopServiceCategory(),
        userLearningService.getFavoriteServices(3),
        userLearningService.getPersonalisedTagContext(),
        userLearningService.getUserInsights(),
      ]);

    // userLearningService doesn't expose its raw interaction counter, so
    // confidence is derived from how many distinct signals actually resolved.
    // A user Becca genuinely knows has several; a brand-new one has none —
    // which is the only distinction `hasUsefulHistory` needs to make.
    const signals =
      (topCategory ? 1 : 0) +
      favouriteServices.length +
      tagContext.topStyleTags.length +
      insights.topProviders.length +
      insights.totalBookings;

    return {
      ...(topCategory ? { topCategory } : {}),
      favouriteServices,
      styleTags: tagContext.topStyleTags,
      interactionCount: signals,
    };
  } catch {
    return undefined;
  }
}

// ==================== REPLY BUILDERS ====================

/** "Which one did you mean?" — one question per ambiguous reference. */
function buildAmbiguityReply(
  entities: EntityBag,
  hat: BeccaHat,
): ChatMessage | null {
  const amb = entities.ambiguous?.[0];
  if (!amb) return null;

  const noun = amb.kind === "booking" ? "booking" : amb.kind === "listing" ? "one" : "provider";
  return message_(
    {
      content: `I found a few matches — which ${noun} did you mean?`,
      suggestions: [
        ...amb.candidates.map((c, i) => chip(`amb-${i}`, c.label, c.label)),
        // Escape hatch: if none of the matches is right, the user would
        // otherwise be stuck choosing between wrong answers.
        askChip("amb-none", "None of these", "What can you help with?"),
      ],
    },
    hat,
    { title: amb.kind === "listing" ? "Choose one" : `Choose a ${noun}` },
  );
}

// Match only the words. Never run the other mode's tools or pass it context.
// The other mode has to read the ask better than this one does: a client's
// "what's the cancellation policy" is about their booking, even though it
// also reads as a provider's own policies.
function matchesOtherMode(ask: string, hat: BeccaHat, ownScore = 0): boolean {
  const other = understand(ask, {}, hat === "client" ? "provider" : "client");
  return other.confidence === "high" && !!other.capabilityId &&
    other.score > ownScore &&
    other.score > (other.alternatives[0]?.score ?? 0);
}

function modeGuidance(hat: BeccaHat): ChatMessage {
  const toClient = hat === "provider";
  return message_({
    content: toClient
      ? "Client Becca can help with that. Go to Profile → For Clients, switch to Client Mode and ask there."
      : "Provider Becca can help with that. Go to Profile → For Professionals and switch to Provider Mode if you’ve set up a business.",
    suggestions: [toClient
      ? navChip("client-mode", "Open Profile", "account")
      : navChip("provider-mode", "Open Profile", "Profile", { profileScreen: "ProfileMain" })],
  }, hat, { exactSuggestions: true });
}

/**
 * The honest fallback.
 *
 * Never invents an answer and never silently picks the closest match. Says
 * plainly that she didn't catch it, then offers the best-scoring rival
 * interpretations — falling back to the hat's most useful starting points
 * when nothing scored at all.
 */
function buildFallback(u: Understanding, hat: BeccaHat): ChatMessage {
  if (matchesOtherMode(u.rawMessage, hat)) return modeGuidance(hat);

  const linkOnly = isLinkOnlyTurn(hat);
  const all = capabilitiesFor(hat).filter((c) => fitsSetup(c, linkOnly));

  const ranked = u.alternatives.length > 0 || u.capabilityId
    ? [
        ...(u.capabilityId ? [{ capabilityId: u.capabilityId, score: u.score }] : []),
        ...u.alternatives,
      ]
    : [];

  const options = ranked
    .map((r) => all.find((c) => c.id === r.capabilityId))
    .filter((c): c is NonNullable<typeof c> => c != null)
    .slice(0, 3);

  if (options.length === 0) {
    const strengths = linkOnly
      ? "your messages, your updates and your profile"
      : hat === "provider"
        ? "your day, your clients and how the business is doing"
        : "your bookings, finding someone, and booking your last appointment again";
    return message_({
      content:
        `I’m not perfect yet, so I didn’t catch that one. I can help with ${strengths} — could you try asking another way?`,
      suggestions: defaultStarters(hat),
      understood: { capabilityId: null },
    }, hat, { title: "Let’s find the right thing" });
  }

  return message_({
    content: "I'm not sure I follow — did you mean one of these?",
    suggestions: [
      ...options.map((c, i) => askChip(`alt-${i}`, c.describe, c.describe)),
      askChip("help", "Something else", "What can you do?"),
    ],
    understood: { capabilityId: null },
  }, hat, { title: "Let’s narrow it down" });
}

/** Distinct provider names across upcoming bookings, soonest first. */
function upcomingProviderNames(bookings: ConfirmedBooking[]): string[] {
  return [...new Set(
    bookings
      .filter((b) => b.status === BookingStatus.UPCOMING)
      .sort((a, b) => `${a.bookingDate} ${a.bookingTime}`.localeCompare(`${b.bookingDate} ${b.bookingTime}`))
      .map((b) => b.providerName),
  )];
}

/**
 * The provider behind every upcoming booking, when there is exactly one.
 * Resolved by name the same way a typed name is, so it carries the slug
 * navigation needs and stays has_gone_live gated (searchProviders).
 */
async function soleUpcomingProvider(
  bookings: ConfirmedBooking[],
): Promise<ResolvedEntity<"provider", ProviderRef> | undefined> {
  const names = upcomingProviderNames(bookings);
  if (names.length !== 1) return undefined;
  try {
    return (await resolveProvider(names[0]!, [])).resolved;
  } catch {
    // Resolution touches the network; failing to infer just means asking.
    return undefined;
  }
}

function buildMissingEntityReply(
  kind: string,
  hat: BeccaHat,
  message: string,
  bookings: ConfirmedBooking[],
  conversation: ConversationContext | undefined,
): ChatMessage {
  // Apart from appointments (which re-send the question with the booking
  // attached), every option below answers by sending just the detail
  // ("Nails", "Lola Studio", "Tomorrow"). The engine reads that as the answer
  // to the question it's holding (ConversationContext.awaiting) and runs the
  // original capability with it.
  // Understood, but not which appointment. Each card re-asks the same
  // question with that exact booking attached (selectedBookingId), so it
  // lands on the same capability — "I didn't catch that" would be untrue.
  if (kind === "booking") {
    const upcoming = bookings
      .filter((b) => b.status === BookingStatus.UPCOMING)
      .sort((a, b) => `${a.bookingDate} ${a.bookingTime}`.localeCompare(`${b.bookingDate} ${b.bookingTime}`))
      .slice(0, 4);
    if (upcoming.length === 0) {
      return message_({
        content: "You haven't got any upcoming appointments for me to look at.",
        suggestions: defaultStarters(hat),
      }, hat, { title: "No upcoming appointments" });
    }
    return message_({
      content: "Which appointment do you mean?",
      suggestions: upcoming.map((b) =>
        askChip(`pick-${b.id}`, `${b.serviceName} · ${dayLabel(b.bookingDate)}`, message, { bookingId: b.id }),
      ),
    }, hat, { title: "Choose an appointment" });
  }
  if (kind === "service") {
    return message_({
      content: "What are you after?",
      suggestions: [
        chip("nails", "Nails", "Nails"),
        chip("hair", "Hair", "Hair"),
        chip("lashes", "Lashes", "Lashes"),
        chip("brows", "Brows", "Brows"),
        chip("mua", "Makeup", "Makeup"),
        chip("aesthetics", "Aesthetics", "Aesthetics"),
      ],
    }, hat, { title: "Choose a service" });
  }
  if (kind === "provider") {
    // The providers just shown are the likeliest answer, one tap each, then
    // the ones they're booked with ("is there a deposit?" with two booked).
    const booked = upcomingProviderNames(bookings)
      .map((name) => ({ slug: name, displayName: name }));
    const shown = [...(conversation?.lastProviders ?? []), ...booked]
      .filter((p, i, all) => all.findIndex((q) => q.displayName === p.displayName) === i)
      .slice(0, 4);
    return message_({
      content: shown.length > 0
        ? "Which provider do you mean? Pick one or type their name."
        : "Which provider do you mean? Type their name.",
      suggestions: [
        ...shown.map((p) => chip(`provider-${p.slug}`, p.displayName, p.displayName)),
        askChip("saved", "My saved providers", "Show my saved providers"),
      ],
    }, hat, { title: "Choose a provider" });
  }
  if (kind === "listing") {
    return message_({
      content: "Which one do you mean? Type their name.",
      suggestions: [askChip("saved", "My saved providers", "Show my saved providers")],
    }, hat, { title: "Choose one" });
  }
  if (kind === "date") {
    return message_({
      content: "Which day?",
      suggestions: [
        chip("today", "Today", "Today"),
        chip("tomorrow", "Tomorrow", "Tomorrow"),
        chip("weekend", "This weekend", "This weekend"),
        chip("next-week", "Next week", "Next week"),
      ],
    }, hat, { title: "Choose a day" });
  }
  return message_({
    content: "I didn't quite catch that — can you give me a bit more?",
    suggestions: defaultStarters(hat),
  }, hat, { title: "A little more detail" });
}

/** Names the assumption Becca acted on, so a medium-confidence answer is never silent. */
function buildAssumption(
  entities: EntityBag,
  answer: string,
  resolvedFromMessage: EntityBag,
  capability: Capability,
): string | undefined {
  // Only entities CARRIED from an earlier turn are assumptions. Something the
  // user just typed is not an interpretation Becca made — saying "assuming
  // you meant today" back at someone who wrote "today" reads as not listening.
  // And only ones this capability reads: "assuming you meant nails" on a
  // booking-prep answer that never looked at the service is noise. A booking
  // is the exception — it's only carried on an explicit "that booking"
  // follow-up, and several booking answers read it without declaring it.
  const uses = new Set<string>((capability.needs ?? []).map((need) => need.kind));
  uses.add("booking");
  const carried = <K extends keyof EntityBag>(k: K) =>
    uses.has(k) && entities[k] != null && resolvedFromMessage[k] == null;

  const parts: string[] = [];
  if (carried("booking")) parts.push(entities.booking!.label);
  else if (carried("provider")) parts.push(entities.provider!.label);
  if (carried("service") && !entities.booking) parts.push(entities.service!.label);
  if (carried("date")) parts.push(entities.date!.value.label);
  if (parts.length === 0) return undefined;

  // Don't restate what the answer already says. "Assuming you meant nails —
  // I found 2 nails providers" is noise; the assumption is only worth voicing
  // when the reply itself doesn't make the interpretation obvious.
  const lower = answer.toLowerCase();
  const unstated = parts.filter((p) => !lower.includes(p.toLowerCase()));
  if (unstated.length === 0) return undefined;

  return `Assuming you meant ${unstated.join(", ")} —`;
}

/**
 * A link-only pro's starting points. Every message routes to a capability
 * marked `fitsLinkOnly` (beccaLinkOnly.test.ts checks this).
 */
function linkOnlyStarterChips(): ChatSuggestion[] {
  return [
    askChip("lo-inbox", "Any unread messages?", "Any unread messages?"),
    askChip("lo-notifs", "Anything I've missed?", "Any updates?"),
    askChip("lo-hours", "What are my hours?", "What are my working hours?"),
    askChip("lo-reach", "How's my reach?", "How many followers have I got?"),
    askChip("lo-help", "What can you do?", "What can you do?"),
  ];
}

function defaultStarters(hat: BeccaHat) {
  if (isLinkOnlyTurn(hat)) return linkOnlyStarterChips().slice(0, 3);
  return hat === "provider"
    ? [
        askChip("today", "What's on today?", "What's on today?"),
        askChip("week", "How's my week?", "How busy am I this week?"),
        askChip("help", "What can you do?", "What can you do?"),
      ]
    : [
        askChip("next", "My next appointment", "When's my next appointment?"),
        askChip("find", "Find someone", "Show me all services"),
        askChip("help", "What can you do?", "What can you do?"),
      ];
}

function manualBookingMessage(reply: NonNullable<ReturnType<typeof bookingReply>>) {
  const { date, time, collection } = reply.draft;
  setLastContext("provider", {
    hat: "provider", entities: {}, lastCapabilityId: "pv.add_booking",
    ...(!date || !time || !collection ? { manualBooking: reply.draft } : {}),
  });
  return message_({ content: reply.text, suggestions: reply.suggestions }, "provider", { exactSuggestions: true });
}

/**
 * Builds the ChatMessage envelope. Ids are unique per message, never
 * Date.now() alone.
 *
 * Also the single guarantee that EVERY reply carries quick actions. Enforcing
 * it here rather than at each call site is deliberate: suggestions were being
 * added per-return and kept getting missed — the error path and the ambiguity
 * reply both shipped with no options at all, leaving the user staring at a
 * message with nothing to tap. Since every reply is built through this
 * function, a dead end is now structurally impossible rather than something
 * each new capability has to remember.
 *
 * Capability-owned actions are deliberately not padded with generic starters.
 * A short, precise action set is more useful than three loosely related cards
 * that restart the conversation or make a completed choice look unfinished.
 */
function message_(
  parts: Omit<ChatMessage, "id" | "role" | "timestamp">,
  hat: BeccaHat = "client",
  // Confirmation prompts opt out of padding: the only valid next steps are
  // confirm or don't, and an unrelated third chip beside a pending WRITE is
  // an invitation to mis-tap.
  options?: { exactSuggestions?: boolean; title?: string },
): ChatMessage {
  // Last line of defence for a link-only pro: drop any chip that would lead
  // to "not part of your setup". Exact suggestions (confirm/cancel) are
  // never filtered.
  const own = (parts.suggestions ?? []).filter(
    (s) => options?.exactSuggestions || !isLinkOnlyTurn(hat) || suggestionFitsLinkOnly(s, hat),
  );
  const suggestions = options?.exactSuggestions || own.length > 0
    ? own
    : defaultFollowUps(hat);
  // Provider Becca is a business copilot, never marketplace discovery. This
  // is deliberately enforced at the message envelope as well as by the
  // provider-only capability registry: a malformed or future capability
  // cannot make another provider's card or portfolio appear in this hat.
  const { providerRecommendations, inspiration, ...rest } = parts;
  const safeParts = hat === "provider"
    ? {
      ...rest,
      ...(rest.answer?.card?.rows
        ? {
          answer: {
            ...rest.answer,
            card: { ...rest.answer.card, rows: rest.answer.card.rows.map(({ provider: _p, ...row }) => row) },
          },
        }
        : {}),
    }
    : {
      ...rest,
      ...(providerRecommendations ? { providerRecommendations } : {}),
      ...(inspiration ? { inspiration } : {}),
    };
  return {
    id: `becca-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    role: "assistant",
    timestamp: new Date(),
    ...safeParts,
    content: formatForChat(safeParts.content, options?.title),
    suggestions,
  };
}

/** Whether a chip leads somewhere a link-only pro has. */
function suggestionFitsLinkOnly(suggestion: ChatSuggestion, hat: BeccaHat): boolean {
  if (suggestion.action === "navigate") return isBeccaNavigationSuggestion(hat, suggestion, true);
  const ask = suggestion.data?.message;
  if (!ask || ask.startsWith(CONFIRM_PREFIX)) return true;
  const u = understand(normalizeAsk(ask), {}, hat);
  if (!u.capabilityId) return true;
  const capability = getCapability(u.capabilityId, hat);
  return !capability || fitsSetup(capability, true);
}

/**
 * Gives every capability result a visual takeaway before it reaches the UI.
 * Individual capabilities can provide their own `##` heading when they have
 * a more specific one (for example "Your next appointment"); otherwise the
 * capability's human-readable description becomes the heading. It does not
 * rewrite the first sentence as a bold "takeaway": that made Becca echo the
 * user's request before progressing to the actual answer.
 */
function formatForChat(content: string, title?: string): string {
  const trimmed = capitaliseLeadingLetter(content.trim());
  if (!title || /^##\s+/m.test(trimmed)) return trimmed;

  // A title is only ever a deliberate, human-written one (see the literals at
  // the call sites: "Choose a service", "Set daily limit").
  //
  // It is NOT a capability's `describe`. That field is the tool-schema
  // description handed to the routing model — an internal label phrased as the
  // question it answers ("Who's best rated, newest or trending") — so
  // prepending it restated the user's own question back at them as a heading
  // before every answer. That is the "it repeats before giving answers"
  // problem, and it applied to all 73 capabilities.
  return `## ${title}\n${trimmed}`;
}

/** Capitalise fallback templates after their optional voice prefix is removed. */
function capitaliseLeadingLetter(content: string): string {
  return content.replace(/^([a-z])/, (letter) => letter.toUpperCase());
}
