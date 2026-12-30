// Client-hat capabilities.
//
// Each one answers from REAL app data and hands back tappable follow-ups.
// Becca reads and routes; she never writes booking mutations herself — the
// action chips deep-link into the screen that owns that write, with the
// booking already selected. See BECCA_CAPABILITIES.md §2.1.

import { BookingStatus, type ConfirmedBooking } from "../../../types/booking";
import type { PublicProviderSummary } from "../../../types/database";
import {
  DAY_NAMES_ABBREV,
  MONTH_NAMES_ABBREV,
  dateToYMD,
  formatTime12,
  formatTime12Safe,
  ordinalSuffix,
  relativeDayLabel,
  toLocalDate,
} from "../../../utils/dateUtils";
import { releaseTimeLabel } from "../../../utils/bookingHorizon";
import { isSameMonth } from "../../../utils/rescheduleWindow";
import { fetchRealRescheduleDates } from "../../../features/bookings/rescheduleAvailability";
import { spreadTimes, type RescheduleSlotDay } from "../../../features/bookings/suggestedRescheduleSlots";
import {
  addBookmark,
  getActivePromotions,
  getActiveRescheduleRequest,
  getBookmarkedProviders,
  getDiscoverServices,
  getMyEventPlans,
  getNotificationPreferences,
  getOlderBookings,
  getProviderConsultationService,
  getProviderContactByDisplayName,
  getBookedClientContact,
  getProviderReschedulePolicyByDisplayName,
  getProviderReschedulePolicyById,
  getSavedPortfolioIds,
  getUserBeautyProfile,
  validatePromoCode,
  hasReviewedBooking,
  isProviderBookmarked,
  joinWaitlist,
  getMyBookingActionItems,
  getInfoPacksByBooking,
  getMyNotifications,
  getNewProviders,
  getPendingIntakeFormsForMe,
  getPortfolioItems,
  getTopRatedProviders,
  getUserConversations,
  searchPortfolio,
  getProviderBySlug,
  getProviderCancellationPolicy,
  getProviderCancellationPolicyById,
  getBookingCancelNoticeHours,
  getProviderIdByDisplayName,
  getProviderLocationsByDisplayNames,
  getMobileProviderDisplayNames,
  getProviderDepositPoliciesByDisplayNames,
  getProviderPriceRanges,
  getProviderServiceFacets,
  getProviderSchedulingConstraints,
  getProviders,
  getDirectoryListings,
  getListingIdsMatchingMenu,
  getProviderReviews,
  getRebookableService,
  getMyLatestCompletedBooking,
  getMyWaitlist,
} from "../../databaseService";
import type { DirectoryListingRow } from "../../databaseService";
import type { Provider } from "../../ProviderDataService";
import { mapDbBookingToConfirmed } from "../../bookingService";
import { logger } from "../../../utils/logger";
import { AvailabilityService } from "../../AvailabilityService";
import { hasUsefulHistory, type Capability, type CapabilityResult, type PendingActionDone, type ServiceRef, type ThinkingTurn } from "../types";
import { buildRebookCartItem, rebookAddOns } from "../../../features/bookings/rebook";
import { CATEGORY_LABELS, lookMenuWords, menuNeedles } from "../serviceCatalogue";
import { matchesAnySpeciality } from "../../../utils/fuzzyMatch";
import { formatPickList, toPickList } from "../../../features/beauty-profile/pickList";
import { beautyDataFromRow } from "../../../features/beauty-profile/profileRow";
import { allSuitedIdeas, type SuitedIdea } from "../../../features/beauty-profile/suitedIdeas";
import { WAITLIST_HOLD_MINUTES } from "../../../constants/waitlist";
import { clientDestination } from "../clientNavigation";
import { askedPlacePhrase, narrowToPlace, placeInAskOrLocations, type AskPlace, type PlaceNarrowing } from "../askPlace";
import { listingsFor, menuPhrasesFor } from "../listingMatches";
import { listingInfo } from "./listing";
import { formatMiles } from "../../../utils/distance";
import {
  chip,
  navChip,
  askChip,
  dayLabel,
  money,
  oneOf,
  possessive,
  providerFromDb,
  providerWords,
  resolveProviderDbId,
  serviceWords,
  sortByProximity,
  NEAR_ME_RE,
} from "./shared";

/** Human labels for NotificationPreferences' keys. */
const PREF_LABELS: Record<string, string> = {
  bookingConfirm: "booking confirmations",
  bookingReminder: "appointment reminders",
  bookingUpdates: "booking updates",
  promotions: "offers",
  newProviders: "new providers",
  weeklySummary: "the weekly email",
};

// ==================== BOOKINGS ====================

/** Simple everyday question; must never inherit a previous booking/search topic. */
const currentTime: Capability = {
  id: "meta.current_time",
  hat: "client",
  describe: "What time it is right now",
  thinking: ["Checking the time…"],
  phrases: ["what time is it", "whats the time", "what's the time", "current time", "time right now"],
  async run({ now }): Promise<CapabilityResult> {
    const hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const suffix = hours >= 12 ? "pm" : "am";
    const hour12 = hours % 12 || 12;
    return { text: `It’s **${hour12}:${minutes}${suffix}**.` };
  },
};

const nextBooking: Capability = {
  id: "booking.next",
  hat: "client",
  describe: "When is my next appointment",
  thinking: ["Checking your bookings…", "Finding your next appointment…"],
  phrases: [
    "next appointment", "next booking", "when is my", "when's my", "whens my",
    "what's next", "whats next", "upcoming appointment", "upcoming booking",
    "my next", "when am i next", "when do i next", "am i booked in",
    "what have i got coming up", "what's coming up", "whats coming up",
    "when's my appointment", "when am i seeing", "next one",
    "how long until my", "when do i see",
    // Named the way people ask about one booking: "what time is my nails on sunday".
    "what time is my", "what time's my", "what day is my",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    const upcoming = sortUpcoming(bookings);
    const next = upcoming[0];
    if (!next) {
      return {
        text: "You've got nothing booked in at the moment.",
        suggestions: [
          askChip("find", "Find someone", "Find me a provider"),
          askChip("rebook", "Rebook my last one", "Rebook my last appointment"),
          askChip("saved", "My saved providers", "Show my saved providers"),
        ],
      };
    }

    const rel = relativeDayLabel(next.bookingDate);
    const when = rel ?? dayLabel(next.bookingDate);
    const whenInSentence = rel ? rel.toLowerCase() : `on ${when}`;
    const more = upcoming.length - 1;
    return {
      text: oneOf(
        `Your next one is **${whenInSentence}** with **${next.providerName}**.`,
        `Next up: **${next.serviceName}**, ${whenInSentence}.`,
        `You’re booked in with **${next.providerName}** ${whenInSentence}.`,
      ),
      card: bookingTicket(next, more > 0 ? `NEXT · ${more} more booked` : "NEXT APPOINTMENT"),
      work: [`Checked your ${upcoming.length} upcoming booking${upcoming.length !== 1 ? "s" : ""}`],
      suggestions: [
        askChip(
          "details",
          "Booking breakdown",
          bookingChoiceMessage(next, "details"),
          { bookingId: next.id },
        ),
        navChip("view", "View booking", "BookingDetail", { bookingId: next.id }),
        navChip("resched", "Reschedule", "Reschedule", { bookingId: next.id }),
        ...(upcoming.length > 1
          ? [askChip("all", "See all bookings", "Show all my bookings")]
          : []),
        askChip("location", "Where is it?", "Where is my next appointment?", { bookingId: next.id }),
        askChip("cost", "What am I paying?", "How much is it?", { bookingId: next.id }),
        askChip("prep", "How should I prep?", "How do I prepare for my appointment?", { bookingId: next.id }),
      ],
    };
  },
};

const listBookings: Capability = {
  id: "booking.list",
  hat: "client",
  describe: "What have I got booked",
  thinking: ["Checking your bookings…", "Gathering what you’ve got coming up…"],
  phrases: [
    "my bookings", "all my bookings", "my appointments", "show my bookings",
    "what have i got", "what do i have", "my schedule", "booked in",
    "anything booked", "have i got anything", "do i have anything",
  ],
  async run({ bookings, entities }): Promise<CapabilityResult> {
    let upcoming = sortUpcoming(bookings);

    const date = entities.date?.value;
    if (date) {
      upcoming = upcoming.filter(
        (b) => b.bookingDate >= date.ymd && b.bookingDate <= date.endYmd,
      );
    }

    if (upcoming.length === 0) {
      return {
        text: date
          ? `Nothing booked ${date.label}.`
          : "You've got nothing booked in at the moment.",
        suggestions: [
          askChip("find", "Find someone", "Find me a provider"),
          askChip("rebook", "Rebook my last one", "Rebook my last appointment"),
          askChip("saved", "My saved providers", "Show my saved providers"),
        ],
      };
    }

    const n = upcoming.length;
    const plural = n !== 1 ? "s" : "";
    return {
      text: date
        ? oneOf(
          `You've got **${n}** booked ${date.label}.`,
          `**${n}** appointment${plural} ${date.label}.`,
        )
        : oneOf(
          `You've got **${n}** coming up.`,
          `**${n}** appointment${plural} booked so far.`,
          `Here's what's coming up: **${n}** appointment${plural}.`,
        ),
      card: {
        title: date ? `BOOKED ${date.label.toUpperCase()}` : "COMING UP",
        meta: `${n} booked`,
        rows: upcoming.slice(0, 6).map((b) => ({
          title: b.serviceName,
          detail: `${b.providerName} · ${relativeDayLabel(b.bookingDate) ?? dayLabel(b.bookingDate)} at ${formatTime12(b.bookingTime)}`,
          tag: money(b.price),
        })),
        ...(n > 6 ? { footer: `Plus ${n - 6} more` } : {}),
      },
      work: [`Checked your ${n} upcoming booking${plural}`],
      suggestions: [
        // An appointment first gets a concise, chat-native briefing. From
        // there the client can still open the exact record without having to
        // hunt through the bookings screen.
        ...bookingChoices(upcoming),
        ...(upcoming.length > 6
          ? [navChip("all", "Open all bookings", "Bookings")]
          : []),
        askChip("next", "Just the next one", "When is my next appointment?"),
        askChip("cost", "What am I paying?", "How much is it?"),
      ],
    };
  },
};

/**
 * The chat-native booking briefing. This is deliberately separate from the
 * booking screen: a client can understand the appointment and its rules
 * before deciding whether they need the full record or an action.
 */
const bookingDetails: Capability = {
  id: "booking.details",
  hat: "client",
  describe: "Break down an appointment and its policies",
  thinking: ["Finding that appointment…", "Reading its details and policies…"],
  phrases: [
    "tell me about my appointment", "tell me about my booking",
    "tell me more about my appointment", "tell me more about my booking",
    "more about my appointment", "more about my booking",
    "booking details", "appointment details", "details of my appointment",
    "break down my booking", "break down my appointment", "booking breakdown",
    // The service and provider sit in the middle: "tell me about my gel
    // manicure appointment with Lola" (the Booking breakdown card's message).
    "tell me about my * appointment", "tell me about my * booking",
    "more about my * appointment", "more about my * booking",
    "break down my * appointment", "details of my * appointment",
    // "What's the cancellation policy" is about the booking in hand: this answer
    // already carries its policies.
    "details of my", "cancellation policy", "charged if i cancel", "cancellation fee", "cancel fee", "late cancellation",
  ],
  needs: [{ kind: "booking", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const booking = entities.booking!.value;
    const [bookingNoticeResult, cancellationResult, rescheduleResult] = await Promise.allSettled([
      getBookingCancelNoticeHours(booking.id),
      booking.providerId
        ? getProviderCancellationPolicyById(booking.providerId)
        : getProviderCancellationPolicy(booking.providerName),
      booking.providerId
        ? getProviderReschedulePolicyById(booking.providerId)
        : getProviderReschedulePolicyByDisplayName(booking.providerName),
    ]);

    // A zero cancellation notice can also mean the policy lookup was
    // unavailable, so never turn it into an unsafe "cancel any time" claim.
    // The booking's own window first: a provider's later change doesn't apply.
    const bookingNotice =
      bookingNoticeResult.status === "fulfilled" ? bookingNoticeResult.value : null;
    const cancellationHours = bookingNotice
      ?? (cancellationResult.status === "fulfilled" ? cancellationResult.value : 0);
    const cancellation = cancellationHours > 0
      ? `${cancellationHours}h notice to cancel free of charge`
      : "Open the booking to check the latest cancellation terms";

    const reschedulePolicy =
      rescheduleResult.status === "fulfilled" ? rescheduleResult.value : undefined;
    const reschedule = reschedulePolicy
      ? `${reschedulePolicy.maxReschedules === null
          ? "Changes allowed as needed"
          : `Up to ${reschedulePolicy.maxReschedules} change${reschedulePolicy.maxReschedules === 1 ? "" : "s"}`}${
          reschedulePolicy.rescheduleNoticeHours > 0
            ? ` with ${reschedulePolicy.rescheduleNoticeHours}h notice`
            : ", with no advance notice before the appointment starts"
        }${reschedulePolicy.sameMonthOnly ? ", with a requested date in the same calendar month" : ""}`
      : "Open the booking to check the latest rescheduling terms";

    const ticket = bookingTicket(booking);
    return {
      text: oneOf(
        `Here’s your **${booking.serviceName}** with **${booking.providerName}** at a glance.`,
        `Everything about your **${booking.serviceName}** booking, in one place.`,
        `Your **${booking.serviceName}** with **${booking.providerName}**, broken down.`,
      ),
      card: {
        ...ticket,
        rows: [
          ...ticket.rows,
          { title: "Cancellation", detail: cancellation },
          { title: "Rescheduling", detail: reschedule },
        ],
      },
      work: [
        "Found your booking",
        ...(bookingNotice != null || cancellationResult.status === "fulfilled" ? ["Read cancellation notice"] : []),
        ...(reschedulePolicy ? ["Read rescheduling policy"] : []),
      ],
      layout: "cardFirst",
      suggestions: [
        navChip("view", "View booking", "BookingDetail", { bookingId: booking.id }),
        navChip("reschedule", "Reschedule booking", "Reschedule", { bookingId: booking.id }),
        askChip("notes", "My prep & aftercare", `What did ${booking.providerName} send me for my appointment?`, { bookingId: booking.id }),
        askChip("prep", "What do I need to do?", "How do I prepare for my appointment?", { bookingId: booking.id }),
        askChip("location", "Where is it?", `Where is my appointment with ${booking.providerName}?`, { bookingId: booking.id }),
      ],
    };
  },
};

/** Provider notes attached to a specific booking: prep, aftercare and instructions. */
const bookingInfoPacks: Capability = {
  id: "booking.info_packs",
  hat: "client",
  describe: "Prep, aftercare and information packs attached to an appointment",
  thinking: ["Finding that appointment…", "Checking its prep and aftercare packs…"],
  phrases: [
    "what did they send me", "my prep notes", "my aftercare", "aftercare notes",
    "my information pack", "my info pack", "booking notes", "appointment notes",
    "instructions for my appointment", "what do i need to read",
    "what did * send me", "what has * sent me",
    "did * send me", "has * sent me", "send me anything", "sent me anything",
  ],
  needs: [{ kind: "booking", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const booking = entities.booking!.value;
    const packs = await getInfoPacksByBooking(booking.id);

    if (packs.length === 0) {
      return {
        text:
          `## Prep & aftercare\n` +
          `**${booking.providerName}** hasn’t attached any notes to your **${booking.serviceName}** booking yet. ` +
          "The booking page will always show the latest details.",
        suggestions: [
          navChip("booking", "View booking", "BookingDetail", { bookingId: booking.id }),
          askChip("prep", "Anything else to do?", "Do I need to fill anything in?", { bookingId: booking.id }),
        ],
      };
    }

    // The chip says “show my notes”, so expose the provider's actual
    // instruction text instead of returning only titles.
    const lines = packs
      .map((pack) => `- **${pack.title}**${pack.viewedAt ? "" : " · New"}\n  ${pack.content.trim() || "No written instructions added."}`)
      .join("\n");
    return {
      text:
        `## Your prep & aftercare\n` +
        `For **${booking.serviceName}** with **${booking.providerName}**:\n\n${lines}\n\n` +
        "Your booking always has the latest appointment details.",
      suggestions: [
        navChip("booking", "View booking", "BookingDetail", { bookingId: booking.id }),
        askChip("prep", "Anything else to do?", "Do I need to fill anything in?", { bookingId: booking.id }),
      ],
    };
  },
};

/** A cross-booking view for the common "what have I got to pay?" question. */
const upcomingBookingSummary: Capability = {
  id: "booking.upcoming_total",
  hat: "client",
  describe: "Total cost and payment status across upcoming appointments",
  thinking: ["Checking your upcoming bookings…", "Adding up the totals…", "Checking what’s already been paid…"],
  phrases: [
    "what am i spending", "what am i spending on bookings", "my upcoming total",
    "total upcoming cost", "total cost of my bookings", "how much are my bookings",
    "what have i got to pay", "what do i have to pay", "upcoming payments",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    const upcoming = sortUpcoming(bookings);
    if (upcoming.length === 0) {
      return {
        text: "You don't have any upcoming appointments to pay for.",
        suggestions: [askChip("find", "Find someone", "Find me a provider")],
      };
    }

    const total = upcoming.reduce((sum, booking) => sum + booking.price, 0);
    const paidInApp = upcoming.reduce((sum, booking) => sum + (booking.amountPaid ?? 0), 0);
    const remaining = upcoming.reduce((sum, booking) => sum + (booking.remainingBalance ?? 0), 0);

    return {
      text:
        `## Your upcoming booking costs\n` +
        `- **Appointments:** ${upcoming.length}\n` +
        `- **Total booked:** ${money(total)}\n` +
        `- **Paid in the app:** ${money(paidInApp)}\n` +
        `- **Remaining:** ${money(remaining)}\n\n` +
        (remaining > 0
          ? "Any remaining balance is settled directly with the relevant provider."
          : "There’s no remaining balance recorded for these appointments."),
      suggestions: [
        ...bookingChoices(upcoming, "Break down"),
        navChip("all", "Open all bookings", "Bookings"),
      ],
    };
  },
};

const bookingCost: Capability = {
  id: "booking.cost",
  hat: "client",
  describe: "How much is my appointment costing",
  thinking: ["Finding that appointment…", "Reading the price breakdown…"],
  phrases: [
    "how much do i owe", "how much is it", "what am i paying", "what do i owe",
    "cost of my booking", "how much have i paid", "how much did i pay",
    "what's the total", "whats the total", "how much will it be",
    "have i paid", "is it paid", "what's left to pay", "outstanding balance",
    "how much is my appointment", "how much is my booking",
    "how much is my * appointment", "how much is my * booking",
    "what am i paying for my * appointment",
  ],
  async run({ bookings, entities }): Promise<CapabilityResult> {
    const upcoming = sortUpcoming(bookings);
    const target = entities.booking?.value ?? (upcoming.length === 1 ? upcoming[0] : undefined);
    if (!target) {
      if (upcoming.length > 1) {
        const lines = upcoming.slice(0, 6).map((booking) =>
          `- **${booking.serviceName}** with **${booking.providerName}**\n` +
          `  ${dayLabel(booking.bookingDate)} · **${money(booking.price)}**`,
        );
        return {
          text: `## Your upcoming booking costs\nChoose a booking for its payment details:\n\n${lines.join("\n\n")}`,
          suggestions: bookingChoices(upcoming, "Choose", "cost"),
        };
      }
      return {
        text: "You've got nothing booked in, so nothing to pay.",
        suggestions: [
          askChip("find", "Find someone", "Find me a provider"),
          askChip("rebook", "Rebook my last one", "Rebook my last appointment"),
        ],
      };
    }
    const outstanding = target.remainingBalance ?? 0;
    return {
      headline: { value: money(target.price), label: `total for ${target.serviceName}` },
      card: {
        title: "PAYMENT",
        meta: target.providerName,
        stats: [
          { value: money(target.amountPaid ?? 0), label: "paid in the app" },
          ...(outstanding > 0 ? [{ value: money(outstanding), label: `settled directly with ${target.providerName}` }] : []),
        ],
      },
      work: ["Found your booking", "Read what’s been paid in the app"],
      text:
        oneOf(
          `**${target.serviceName}** with ${target.providerName}, ${dayLabel(target.bookingDate)} at ${formatTime12(target.bookingTime)}.`,
          `That’s your **${target.serviceName}** with ${target.providerName} on ${dayLabel(target.bookingDate)}.`,
        ) +
        `\n\nTotal ${money(target.price)} · paid ${money(target.amountPaid ?? 0)}` +
        // Only ever describes what the APP processed. Anything settled
        // directly with the provider is deliberately outside what Becca
        // tracks or attests to — see BECCA_CAPABILITIES.md §2.2.
        (outstanding > 0
          ? `\n\n${money(outstanding)} is settled directly with ${target.providerName}.`
          : ""),
      suggestions: [
        navChip("view", "View booking", "BookingDetail", { bookingId: target.id }),
        askChip("policy", "What's the reschedule policy?", "What's the reschedule policy?", { bookingId: target.id }),
        askChip("prep", "How should I prep?", "How do I prepare for my appointment?", { bookingId: target.id }),
      ],
    };
  },
};

const cancelBooking: Capability = {
  id: "booking.cancel",
  hat: "client",
  describe: "Cancel a booking",
  thinking: ({ entities }) => ["Finding that appointment…", `Reading ${possessive(providerWords(entities, "the provider"))} cancellation policy…`],
  phrases: [
    "cancel my", "cancel booking", "cancel appointment", "cancel it",
    "call off", "can't make it", "cant make it", "can't come", "cant come",
    "need to cancel", "want to cancel", "have to cancel", "drop my booking",
    "won't make it", "wont make it", "something's come up", "somethings come up",
  ],
  needs: [{ kind: "booking", required: false }],
  async run({ bookings, entities }): Promise<CapabilityResult> {
    const target = entities.booking?.value ?? soleUpcoming(bookings);
    if (!target) {
      const choices = bookingChoices(sortUpcoming(bookings), "Choose", "cancel");
      if (choices.length === 0) {
        return {
          text: "You don’t have an upcoming booking to cancel.",
          suggestions: [askChip("find", "Find someone", "Find me a provider")],
        };
      }
      return {
        text: "## Choose a booking to cancel\nI’ll take you straight to the right booking, where you can review the policy and confirm.",
        suggestions: [...choices, navChip("all", "Open all bookings", "Bookings")],
      };
    }

    // Real policy from the provider's own settings, not a generic line.
    // Looked up by DISPLAY NAME: ConfirmedBooking carries the provider's name
    // snapshot, not their UUID, so the by-id variant would be given a booking
    // id and silently return the default.
    //
    // Only ever states a policy POSITIVELY (">0 hours"). getProviderCancellation-
    // Policy swallows its query error and returns 0 on failure, so 0 means
    // either "no notice needed" or "couldn't check" — indistinguishable here.
    // Asserting "you can cancel anytime" off that would be Becca confidently
    // telling a client something that might be false, so a 0 says nothing and
    // the booking screen remains the source of truth.
    let policyNote = "";
    try {
      const frozenHours = await getBookingCancelNoticeHours(target.id);
      const hours = frozenHours ?? (target.providerId
        ? await getProviderCancellationPolicyById(target.providerId)
        : await getProviderCancellationPolicy(target.providerName));
      if (hours > 0) policyNote = `\n\n${target.providerName} asks for ${hours}h notice to cancel free of charge.`;
    } catch {
      // Policy is a nicety here — never block the route to the screen that
      // actually performs the cancellation just because we couldn't read it.
    }

    return {
      text:
        oneOf(
          `To cancel this, open the booking and confirm there.`,
          `You can cancel it from the booking itself. I’ll take you there.`,
        ) + policyNote,
      card: bookingTicket(target, "TO CANCEL"),
      work: ["Found your booking", ...(policyNote ? [`Read ${possessive(target.providerName)} cancellation policy`] : [])],
      layout: "cardFirst",
      suggestions: [navChip("view", "Open booking", "BookingDetail", { bookingId: target.id })],
    };
  },
};

const rescheduleBooking: Capability = {
  id: "booking.reschedule",
  hat: "client",
  describe: "Reschedule or move a booking",
  thinking: ["Finding that appointment…", "Finding free times…"],
  phrases: [
    "reschedule", "move my", "move it", "change my booking", "change the time",
    "change the date", "different day", "another day", "different time",
    "another time", "push it back", "bring it forward", "shift my",
    "rearrange", "swap my appointment", "can i come a different",
    "change my appointment", "push my appointment", "push my * back", "push back", "move my appointment",
  ],
  needs: [{ kind: "booking", required: false }],
  async run({ bookings, entities, now }): Promise<CapabilityResult> {
    const target = entities.booking?.value ?? soleUpcoming(bookings);
    if (!target) {
      const choices = bookingChoices(sortUpcoming(bookings), "Choose", "reschedule");
      if (choices.length === 0) {
        return {
          text: "You don’t have an upcoming booking to reschedule.",
          suggestions: [askChip("find", "Find someone", "Find me a provider")],
        };
      }
      return {
        text: "## Choose a booking to reschedule\nPick the appointment you want to move and I’ll open its available times.",
        suggestions: [...choices, navChip("all", "Open all bookings", "Bookings")],
      };
    }
    const seeAll = navChip("resched", "See all times", "Reschedule", { bookingId: target.id });
    const view = navChip("view", "View booking", "BookingDetail", { bookingId: target.id });
    // A move already asked for is answered by its own status, not by
    // offering times on top of it.
    if (target.rescheduleRequest) {
      return {
        text: "You've already asked to move this one. Open it to see where it's up to.",
        card: bookingTicket(target, "TO MOVE"),
        suggestions: [view, seeAll],
      };
    }

    const free = await clientRescheduleTimes(target, now);
    if (free.length === 0) {
      return {
        text: `I couldn’t see a free time with ${target.providerName} soon. Tap below to see every option.`,
        card: bookingTicket(target, "TO MOVE"),
        work: ["Checked their free times"],
        suggestions: [seeAll, view],
      };
    }
    return {
      text: `## Free times with ${target.providerName}\nTap a time to move your ${target.serviceName} there. You’ll check it before it’s sent.`,
      card: {
        title: "FREE TIMES",
        meta: `Now ${dayLabel(target.bookingDate)}, ${formatTime12Safe(target.bookingTime) ?? target.bookingTime}`,
        rows: free.map((day) => ({
          title: dayLabel(day.date),
          detail: day.times.map((t) => formatTime12Safe(t) ?? t).join(" · "),
        })),
      },
      work: ["Found your booking", "Checked their free times"],
      suggestions: [
        ...free.map((day) =>
          navChip(
            `time-${day.date}`,
            `${dayLabel(day.date)} · ${formatTime12Safe(day.times[0]!) ?? day.times[0]}`,
            "Reschedule",
            { bookingId: target.id, preselect: { date: day.date, time: day.times[0] } },
          ),
        ),
        seeAll,
      ],
    };
  },
};

/**
 * Free times to move a client's booking to: the same ones the reschedule
 * screen offers (shared fetchRealRescheduleDates), kept to the provider's
 * same-month rule when they have one. A few days, a few times each.
 */
async function clientRescheduleTimes(booking: ConfirmedBooking, now: Date): Promise<RescheduleSlotDay[]> {
  const providerRef = booking.providerId || booking.providerName;
  if (!providerRef) return [];
  const [policyResult, daysResult] = await Promise.allSettled([
    booking.providerId
      ? getProviderReschedulePolicyById(booking.providerId)
      : getProviderReschedulePolicyByDisplayName(booking.providerName),
    fetchRealRescheduleDates(providerRef, booking.bookingDate, undefined, undefined, booking.serviceId || undefined, now),
  ]);
  if (daysResult.status !== "fulfilled") return [];
  const sameMonthOnly = policyResult.status === "fulfilled" && !!policyResult.value?.sameMonthOnly;
  return daysResult.value
    .filter((day) => !sameMonthOnly || isSameMonth(day.date, booking.bookingDate))
    .filter((day) => day.times.some((t) => /^\d{2}:\d{2}$/.test(t)))
    .slice(0, 3)
    .map((day) => ({ date: day.date, times: spreadTimes(day.times.filter((t) => /^\d{2}:\d{2}$/.test(t)), 3) }));
}

const bookingPrep: Capability = {
  id: "booking.prep",
  hat: "client",
  describe: "Do I need to do anything before my appointment",
  thinking: ["Finding that appointment…", "Checking forms and prep notes…"],
  // "do i need to pay a deposit" matched "do i need to"; a deposit is
  // provider.deposit's, and prep is forms, patch tests and what to bring.
  excludeWhen: /\bdeposits?\b/i,
  phrases: [
    "do i need to", "anything to fill", "forms", "intake form", "patch test",
    "before my appointment", "anything i need", "prepare", "aftercare",
    "do before", "before i go", "what should i do before",
  ],
  async run({ bookings, entities }): Promise<CapabilityResult> {
    // A prep question immediately after an appointment card should answer for
    // THAT appointment, not flatten every form and note in the account into
    // a generic count. A directly selected/resolved booking wins; with one
    // upcoming appointment it is also safe to use that as the obvious target.
    const booking = entities.booking?.value ?? soleUpcoming(bookings);

    // These reads are independent. The info-pack query is included only when
    // there is a concrete booking, which lets Becca show the actual provider
    // instructions in chat instead of merely saying an info pack exists.
    const [formsRes, itemsRes, packsRes] = await Promise.allSettled([
      getPendingIntakeFormsForMe(),
      getMyBookingActionItems(),
      booking ? getInfoPacksByBooking(booking.id) : Promise.resolve([]),
    ]);

    const forms = formsRes.status === "fulfilled" ? formsRes.value : [];
    const items = itemsRes.status === "fulfilled" ? itemsRes.value : {};
    const outstanding = Object.values(items).reduce((a, b) => a + b, 0);
    const packs = packsRes.status === "fulfilled" ? packsRes.value : [];

    if (booking) {
      const bookingForms = forms.filter((form) => form.bookingId === booking.id);
      const unreadPacks = packs.filter((pack) => !pack.viewedAt);
      const instructionLines = packs.map((pack) => {
        const content = pack.content.trim();
        return `- **${pack.title}${pack.viewedAt ? "" : " · New"}:** ${content || "No written instructions added."}`;
      });

      const todo = bookingForms.length;
      const sections = [
        todo > 0
          ? oneOf(
            `You’ve got **${todo}** thing${todo !== 1 ? "s" : ""} to do before your **${booking.serviceName}**.`,
            `Before your **${booking.serviceName}**, there’s **${todo}** form${todo !== 1 ? "s" : ""} to fill in.`,
          )
          : instructionLines.length > 0
            ? oneOf(
              `Nothing to fill in. ${booking.providerName} has left you some notes:`,
              `No forms to do, just ${possessive(booking.providerName)} notes to read:`,
            )
            : oneOf(
              "No form, prep note or aftercare instruction has been added to this booking yet.",
              `${booking.providerName} hasn’t added anything to prepare yet. You’re all set for now.`,
            ),
      ];
      // The instructions themselves stay as text: they can run long, and a
      // card row would cut them off.
      if (instructionLines.length > 0) sections.push(instructionLines.join("\n"));

      return {
        text: sections.join("\n\n"),
        card: {
          ...bookingTicket(booking, "GETTING READY"),
          rows: [
            ...bookingForms.map((form) => ({ title: form.title, detail: "Form to fill in", tag: "To do" })),
            ...packs.map((pack) => ({ title: pack.title, detail: `From ${booking.providerName}`, ...(pack.viewedAt ? {} : { tag: "New" }) })),
            ...(bookingForms.length === 0 && packs.length === 0
              ? [{ title: "Nothing to do yet", detail: `${booking.serviceName} with ${booking.providerName}` }]
              : []),
          ],
        },
        work: ["Found your booking", "Checked your forms", `Read the notes from ${booking.providerName}`],
        suggestions: [
          ...bookingForms.slice(0, 4).map((form) =>
            navChip(`form-${form.id}`, `Complete: ${form.title}`, "ClientIntakeForm", {
              formId: form.id,
              bookingId: form.bookingId,
              serviceName: form.title,
            }),
          ),
          ...(unreadPacks.length > 0
            ? [askChip("packs", "Show my prep notes", `What did ${booking.providerName} send me for my appointment?`, { bookingId: booking.id })]
            : []),
          navChip("booking", "View booking", "BookingDetail", { bookingId: booking.id }),
        ],
      };
    }

    if (forms.length === 0 && outstanding === 0) {
      return {
        text: "Nothing outstanding — you're all set for your appointments.",
        suggestions: [askChip("next", "When's my next one?", "When's my next appointment?")],
      };
    }

    const parts: string[] = [];
    if (forms.length > 0) {
      parts.push(
        `- **Forms:** ${forms.length} to fill in before your appointment${forms.length > 1 ? "s" : ""}.`,
      );
    }
    if (outstanding > 0) {
      parts.push(
        `- **Booking tasks:** ${outstanding} item${outstanding > 1 ? "s" : ""} need${outstanding === 1 ? "s" : ""} your attention.`,
      );
    }

    return {
      headline: {
        value: String(forms.length + outstanding),
        label: `thing${forms.length + outstanding !== 1 ? "s" : ""} need${forms.length + outstanding === 1 ? "s" : ""} your attention`,
      },
      work: ["Checked your forms", "Checked your booking tasks"],
      text: `${oneOf("Here’s what needs your attention:", "This is what’s waiting on you:")}\n\n${parts.join("\n")}`,
      suggestions: [
        ...forms.slice(0, 4).map((form) =>
          navChip(`form-${form.id}`, `Open: ${form.title}`, "ClientIntakeForm", {
            formId: form.id,
            bookingId: form.bookingId,
            serviceName: form.title,
          }),
        ),
        navChip("all", "Open Bookings", "Bookings"),
      ],
    };
  },
};

const rebook: Capability = {
  id: "booking.rebook",
  hat: "client",
  describe: "Book the same thing again",
  thinking: ["Looking at what you’ve booked before…", "Finding that service again…"],
  phrases: [
    "book again", "rebook", "re-book", "same again", "book that again",
    "usual again", "last time", "book the same", "same as last time",
    // NOT a bare "my usual"/"the usual": entityResolver already reads those
    // as "my usual PROVIDER" (resolveProvider), and discover.saved and
    // discover.forme both claim them too. Only the phrasings that
    // unambiguously mean "book that same thing again" belong here.
    "book my usual", "repeat my last", "rebook my last",
    "book what i had last", "same thing again", "book that in again",
    "same person", "same provider", "book with the same",
    "get that booked again", "have that again",
    // "book my last appointment again" and friends: the words around "last"
    // vary, so these anchor on the part that doesn't.
    "last appointment again", "last booking again", "last one again",
    "previous appointment", "previous booking", "same appointment again",
    "book it again",
    // How Becca's own help describes it: "put your last appointment back in
    // your cart". Without these, "my cart" sent the ask to the cart page.
    "back in my cart", "back in my basket", "back into my cart", "back into my basket",
    "last appointment * cart", "last appointment * basket",
    "last booking * cart", "last booking * basket",
  ],
  async run({ bookings, addToCart }): Promise<CapabilityResult> {
    const past = bookings
      .filter((b) => b.status === BookingStatus.COMPLETED)
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
    let last: ConfirmedBooking | undefined = past[0];
    // Resolve the actual service before offering it. getRebookableService
    // re-checks is_active + has_gone_live, so a provider who has since taken
    // their profile down is never offered as rebookable — and it returns
    // today's price and add-ons, which is what goes in the cart.
    let rebookable = null;
    let providerId: string | null = null;
    try {
      // The cached bookings only reach back 90 days (getMyBookings), so a
      // client whose last visit was longer ago than that still has one.
      if (!last) {
        const row = await getMyLatestCompletedBooking();
        if (row) last = mapDbBookingToConfirmed(row);
      }
      if (!last) {
        return {
          text: "You haven't had an appointment through the app yet, so there's nothing to rebook.",
          suggestions: [askChip("find", "Find someone", "Find me a provider")],
        };
      }
      providerId = last.providerId ?? await getProviderIdByDisplayName(last.providerName);
      if (providerId) {
        rebookable = await getRebookableService(providerId, last.serviceName, last.serviceId);
      }
    } catch (error) {
      // A failed lookup is not the same as a service that has gone — saying
      // "that isn't available" here sent people looking for someone else.
      logger.error("Becca rebook lookup failed:", error);
      return {
        text: "I couldn't look up your last appointment just now. Try again in a moment, or open Bookings and tap Book Again there.",
        suggestions: [
          askChip("retry", "Try again", "Rebook my last appointment"),
          navChip("bookings", "Open Bookings", "Bookings"),
        ],
      };
    }

    if (!rebookable || !providerId) {
      return {
        text:
          `Last time you had **${last.serviceName}** with ${last.providerName}, ` +
          `but that isn't available to book right now.`,
        suggestions: [askChip("find", "Find someone else", "Show me all services")],
      };
    }

    const live = rebookable;
    const profileChip = navChip("profile", `Book with ${last.providerName}`, "ProviderProfile", {
      providerId: live.providerSlug,
      source: "becca",
      openServiceId: live.id,
    });
    // No cart to put it in (Becca opened somewhere without one): offer the
    // profile with the service open instead.
    if (!addToCart) {
      return {
        text: `Last time you had **${last.serviceName}** with ${last.providerName} on ${dayLabel(last.bookingDate)}. Want the same again?`,
        card: {
          title: "BOOK AGAIN",
          meta: `Last on ${dayLabel(last.bookingDate)}`,
          rows: [{ title: last.serviceName, detail: `with ${last.providerName}`, tag: money(live.price) }],
        },
        work: ["Found your last appointment", "Checked it’s still bookable"],
        layout: "cardFirst",
        suggestions: [profileChip],
      };
    }

    const { kept, dropped } = rebookAddOns(last, live);
    const addToCartAndSay = (includeAddOns: boolean) => async (): Promise<PendingActionDone> => {
      const { item } = buildRebookCartItem(last, live, providerId, includeAddOns);
      addToCart(item);
      return {
        text: `It’s in your cart, ready to book. Pick a day and time there and you’re done.`,
        suggestions: [navChip("cart", "Go to cart", "CartMain"), profileChip],
      };
    };

    const lines = [
      `Last time you had **${last.serviceName}** with ${last.providerName} on ${dayLabel(last.bookingDate)}` +
        (kept.length > 0 ? `, with ${kept.map((a) => a.name).join(" and ")}.` : "."),
    ];
    if (Math.abs(live.price - last.price) > 0.005) {
      lines.push(`It’s ${money(live.price)} now (it was ${money(last.price)}).`);
    }
    if (dropped.length > 0) {
      lines.push(`${dropped.join(" and ")} ${dropped.length === 1 ? "isn’t" : "aren’t"} offered any more, so I’ve left ${dropped.length === 1 ? "it" : "them"} out.`);
    }

    if (kept.length === 0) {
      lines.push("Shall I put it in your cart?");
      return {
        text: lines.join(" "),
        pendingAction: {
          id: `rebook-${live.id}`,
          describe: `Add ${live.name} to your cart`,
          confirmLabel: "Add to my cart",
          run: addToCartAndSay(false),
        },
      };
    }

    const addOnTotal = kept.reduce((sum, a) => sum + a.price, 0);
    const withLabel = kept.length === 1 ? `Add with ${kept[0]!.name}` : `Add with the ${kept.length} add-ons`;
    lines.push("Want the add-ons again too?");
    return {
      text: lines.join(" "),
      pendingAction: {
        id: `rebook-${live.id}-with-addons`,
        describe: `Add ${live.name} with add-ons to your cart`,
        confirmLabel: addOnTotal > 0 ? `${withLabel} (+${money(addOnTotal)})` : withLabel,
        run: addToCartAndSay(true),
        alternative: {
          id: `rebook-${live.id}`,
          confirmLabel: "Add without add-ons",
          run: addToCartAndSay(false),
        },
      },
    };
  },
};

/** A factual look at the client's own completed-booking history, not a guess. */
const bookingRoutine: Capability = {
  id: "booking.routine",
  hat: "client",
  describe: "What I normally book and how often I book it",
  thinking: ["Looking through your booking history…", "Working out what you usually book…"],
  phrases: [
    "what do i normally get", "what do i usually get", "my usual appointment",
    "my booking routine", "how often do i book", "when did i last get",
    "when was my last appointment", "what did i get last time", "my usual",
    // Longer than discover.forme's "what do i usually", so the booking-history
    // reading wins when the client asks what they BOOK.
    "how often do i", "what do i usually book", "do i usually book",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    const completed = bookings
      .filter((booking) => booking.status === BookingStatus.COMPLETED)
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
    const latest = completed[0];
    if (!latest) {
      return {
        text: "You haven’t completed an appointment through CERVICED yet, so I don’t have a routine to learn from.",
        suggestions: [askChip("browse", "Browse services", "Show me all services")],
      };
    }

    const matching = completed
      .filter((booking) => booking.serviceName === latest.serviceName)
      .map((booking) => booking.bookingDate);
    const intervals = matching.slice(0, -1).map((date, index) => {
      const newer = new Date(`${date}T12:00:00`);
      const older = new Date(`${matching[index + 1]}T12:00:00`);
      return Math.round((newer.getTime() - older.getTime()) / 86_400_000);
    });
    const averageDays = intervals.length > 0
      ? Math.round(intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length)
      : undefined;

    return {
      ...(averageDays
        ? { headline: { value: `Every ${averageDays} days`, label: `your usual ${latest.serviceName}` } }
        : {}),
      card: {
        title: latest.serviceName.toUpperCase(),
        meta: `with ${latest.providerName}`,
        stats: [
          { value: String(matching.length), label: `time${matching.length === 1 ? "" : "s"} booked` },
          { value: dayLabel(latest.bookingDate), label: "last time" },
        ],
      },
      work: [`Looked through your ${completed.length} past appointment${completed.length === 1 ? "" : "s"}`],
      // One visit isn't a routine: only call it "usual" once it has repeated.
      text: matching.length >= 2
        ? oneOf(
          `You usually book **${latest.serviceName}** with **${latest.providerName}**.`,
          `Your go-to is **${latest.serviceName}** with **${latest.providerName}**.`,
          `Mostly **${latest.serviceName}**, with **${latest.providerName}**.`,
        )
        : oneOf(
          `So far you’ve had **${latest.serviceName}** with **${latest.providerName}** once. Book it again and I’ll start learning your routine.`,
          `Just the one so far: **${latest.serviceName}** with **${latest.providerName}**.`,
        ),
      suggestions: [
        askChip("rebook", "Book it again", "Rebook my last appointment"),
        askChip("bookings", "See my bookings", "Show my bookings"),
      ],
    };
  },
};

/**
 * Bookings older than the 90-day window BookingContext holds.
 *
 * Distinct from `booking.routine`, which reads the already-loaded `bookings`
 * array and so can only ever see the last 90 days (see getMyBookings' default
 * `sinceDaysAgo = 90`). "What did I book last year?" was genuinely
 * unanswerable — not because the data was missing, but because nothing
 * fetched past the window.
 */
const bookingHistory: Capability = {
  id: "booking.history",
  hat: "client",
  describe: "My older appointments, further back than the last few months",
  thinking: ["Looking further back through your bookings…"],
  phrases: [
    "my history", "booking history", "my past appointments", "past bookings",
    "older bookings", "previous appointments", "appointments last year",
    "what did i book last year", "what have i booked before",
    "everything i've booked", "everything ive booked", "all time",
    "how many appointments have i had", "how much have i booked",
    "my old bookings", "further back", "before that",
    "last year", "had done", "done last year",
  ],
  async run({ bookings, now }): Promise<CapabilityResult> {
    // Anchor at the oldest booking already in context, so this genuinely
    // continues the window rather than re-reporting what other capabilities
    // already cover.
    const loaded = [...bookings].sort((a, b) => a.bookingDate.localeCompare(b.bookingDate));
    const oldestLoaded = loaded[0]?.bookingDate ?? dateToYMD(now);

    const older = await getOlderBookings(oldestLoaded, 50);

    if (older.length === 0) {
      const completedRecent = bookings.filter(
        (b) => b.status === BookingStatus.COMPLETED,
      ).length;
      return {
        text: completedRecent > 0
          ? `Nothing further back than what I've already got — **${completedRecent}** completed appointment${completedRecent !== 1 ? "s" : ""} is your full history with CERVICED.`
          : "You haven't completed any appointments through CERVICED yet.",
        suggestions: [
          askChip("bookings", "Show my bookings", "Show all my bookings"),
          askChip("find", "Find someone", "Show me all services"),
        ],
      };
    }

    // Group by provider — "who have I actually been going to" is the question
    // behind almost every version of this ask.
    const byProvider = new Map<string, { count: number; last: string }>();
    for (const b of older) {
      const key = b.provider_name_snapshot;
      const existing = byProvider.get(key);
      if (!existing || b.booking_date > existing.last) {
        byProvider.set(key, { count: (existing?.count ?? 0) + 1, last: b.booking_date });
      } else {
        existing.count += 1;
      }
    }

    const ranked = [...byProvider.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 5)
      .map(
        ([name, info]) =>
          `- **${name}** — ${info.count} visit${info.count !== 1 ? "s" : ""}, last ${dayLabel(info.last)}`,
      )
      .join("\n");

    const completed = older.filter((b) => b.status === "completed").length;

    return {
      text:
        `## Further back\n` +
        `**${older.length}** appointment${older.length !== 1 ? "s" : ""} before ${dayLabel(oldestLoaded)}` +
        (completed !== older.length ? `, **${completed}** of them completed` : "") +
        `:\n\n${ranked}` +
        (byProvider.size > 5 ? `\n\n…and ${byProvider.size - 5} more provider${byProvider.size - 5 !== 1 ? "s" : ""}.` : ""),
      suggestions: [
        askChip("routine", "What do I usually book?", "What do I normally get?"),
        askChip("rebook", "Book something again", "Rebook my last appointment"),
        navChip("all", "Open Bookings", "Bookings"),
      ],
    };
  },
};

// ==================== DISCOVERY ====================

/** A person who offers a service, as people name them in a search. */
/** A category's directory listings, or none when they can't be read: they
 *  add to an answer, so their failure must never replace it. */
async function readListings(category?: string): Promise<DirectoryListingRow[]> {
  try {
    return await getDirectoryListings("", category);
  } catch (error) {
    logger.error("Becca: directory listings could not be read", error);
    return [];
  }
}

/**
 * Which listings have the treatment on their menu, read from their own
 * booking pages, or none when that can't be read: like readListings, it only
 * adds to an answer.
 */
async function readListingMenuMatches(needles: string[]): Promise<ReadonlySet<string>> {
  const phrases = menuPhrasesFor(needles);
  if (phrases.length === 0) return new Set();
  try {
    return await getListingIdsMatchingMenu(phrases, null);
  } catch (error) {
    logger.error("Becca: listing menus could not be read", error);
    return new Set();
  }
}

/** How far "near you" reaches for a business not on CERVICED yet (10 miles). */
const LISTING_NEAR_ME_KM = 16;

/**
 * A business not on CERVICED yet as a card row. Its own listing page opens
 * on tap (ProviderProfile finds no provider for the uuid and shows the
 * listing). Never in a reply's `providers`: a follow-up like "when are
 * they free?" can only be about someone bookable here.
 */
function listingCardRow(l: DirectoryListingRow, km?: number) {
  return {
    title: l.display_name,
    detail: `${l.location_text ?? categoryWords(l.service_category)}${km != null ? ` · ${formatMiles(km)}` : ""} · not on CERVICED yet`,
    // Its uuid, not a slug: ProviderProfile opens the listing page for it.
    provider: {
      id: l.id,
      name: l.display_name,
      service: l.service_category as Provider["service"],
      logo: l.logo_url ? { uri: l.logo_url } : null,
      ...(l.location_text != null ? { location: l.location_text } : {}),
    },
  };
}

/** Mirrors the listing page's notice (listingNotice): not on CERVICED, not
 *  booked in the app, booked on a page CERVICED doesn't run. */
function bookedElsewhere(n: number): string {
  return `You book ${n === 1 ? "it" : "them"} on their own page, which CERVICED doesn't run.`;
}

/** "Nobody on CERVICED does lashes in Ealing yet." With no service named,
 *  "Nobody on CERVICED is in Ealing yet." */
function nobodyOnCerviced(label: string | null, where: string): string {
  return label ? `Nobody on CERVICED does ${label} ${where} yet.` : `Nobody on CERVICED is ${where} yet.`;
}

/**
 * The answer when nobody on CERVICED is in the place but businesses not on
 * CERVICED yet are. `cantSee` says what Becca can't tell about them ("see
 * reviews for", "see when they're free"), so a ranked or free-times ask
 * isn't answered as if they'd been ranked or checked.
 */
function listingsOnlyReply(args: {
  label: string | null;
  where: string;
  listings: DirectoryListingRow[];
  kmTo?: Map<string, number>;
  cantSee?: (them: string) => string;
  work: string[];
  suggestions: ReturnType<typeof askChip>[];
}): CapabilityResult {
  const n = args.listings.length;
  const them = n === 1 ? "it" : "them";
  const shown = args.listings.slice(0, 8);
  return {
    text:
      `${nobodyOnCerviced(args.label, args.where)} ` +
      `${n === 1 ? "This one isn't" : `These **${n}** aren't`} on CERVICED yet either` +
      `${args.cantSee ? `, so I can't ${args.cantSee(them)}` : ""}. ${bookedElsewhere(n)}`,
    work: [...args.work, `Found ${n} not on CERVICED yet`],
    card: {
      title: (args.label ?? "beauty").toUpperCase(),
      meta: `${n} not on CERVICED yet`,
      rows: shown.map((l) => listingCardRow(l, args.kmTo?.get(l.id))),
      ...(n > shown.length ? { footer: `Showing ${shown.length} of ${n}` } : {}),
    },
    suggestions: args.suggestions,
  };
}

/** Where a provider is, with how they stand to the place asked about:
 *  "Brixton, London · travels to Ealing", or its distance when nobody's there. */
function placedDetail(where: string, slug: string, place: AskPlace | null, narrowing: PlaceNarrowing<unknown> | null): string {
  if (!place || !narrowing) return where;
  const km = narrowing.kmFrom.get(slug);
  if (km != null) return `${where} · ${formatMiles(km)}`;
  return narrowing.travels.has(slug) ? `${where} · travels to ${place.label}` : where;
}

/** The reply's step for how a place narrowed the list. */
function placeWork(place: AskPlace, narrowing: PlaceNarrowing<unknown>): string {
  if (!narrowing.nobodyThere) return `Kept those in or travelling to ${place.label}: ${narrowing.rows.length}`;
  return narrowing.sortedByDistance
    ? `Nobody in ${place.label} yet, so sorted them by distance from it`
    : `Nobody in ${place.label} yet`;
}

const PROVIDER_NOUN = String.raw`(?:techs?|artists?|providers?|salons?|stylists?|hairdressers?|barbers?|beauticians?|people|ones|faces)`;

/**
 * A ranking clause: "best", "top lash techs", "a good nail tech", "best
 * reviewed". discover.find steps aside for it, because discover.top reads the
 * service and does its own near-me reordering — so neither clause is lost.
 * "Best price" / "best way to" / "good idea" are not rankings of people.
 */
const RATING_ASK_RE = new RegExp(
  String.raw`\b(?:(?:top|best|highest|highly)[\s-]?rated|(?:best|well|highly)[\s-]?reviewed|good reviews` +
    String.raw`|top \d+|top (?:\S+\s+){0,2}?${PROVIDER_NOUN}` +
    String.raw`|(?:best|(?:any|a|really|very) good)\b(?!\s+(?:price|prices|deal|deals|value|way|ways|time|times|idea|ideas)\b))\b`,
  "i",
);

/**
 * A "who's new" clause: "any new lash techs", "anyone new doing lashes",
 * "recently joined". Deliberately NOT a bare "new": "new nails" is a fresh
 * set, "new nail art ideas" is inspiration, "any new messages" is the inbox.
 */
const NEW_ASK_RE = new RegExp(
  String.raw`\b(?:newest|(?:just|recently|newly) joined|(?:anyone|anybody|someone|who's|whos|who is) new` +
    String.raw`|new (?:on|to) (?:here|cerviced|the app)|new (?:\S+\s+){0,2}?${PROVIDER_NOUN})\b`,
  "i",
);

/** "lashes", "men's grooming" — a category as it reads in a sentence. */
function categoryWords(category: string): string {
  return CATEGORY_LABELS[category] ?? category.toLowerCase();
}

/** A provider as a card row: where they are, their rating when they have one. */
function providerRow(p: PublicProviderSummary) {
  return {
    title: p.display_name,
    detail: p.location_text ?? categoryWords(p.service_category ?? ""),
    ...(p.review_count > 0 ? { tag: `★ ${p.rating.toFixed(1)}` } : {}),
    provider: providerFromDb(p),
  };
}

/** Shared by discover.available and discover.followup_day, which run the same search. */
function availabilityThinking({ entities }: ThinkingTurn): string[] {
  return [
    entities.service ? `Searching providers for ${serviceWords(entities, "beauty")}…` : "Searching providers…",
    entities.date ? `Checking who’s free ${entities.date.label}…` : "Checking who’s free soon…",
    "Finding the earliest slots…",
  ];
}

const findProviders: Capability = {
  id: "discover.find",
  hat: "client",
  describe: "Find a provider for a service, optionally by price",
  // Deliberately NOT a bare "show me": that phrase says nothing about whether
  // the user wants a provider list or examples of work, and as a generic
  // catch-all here it swallowed "show me some nail ideas" (see
  // discover.inspiration). Phrases here all imply wanting a PERSON.
  // Grouped by the shape of the ask rather than alphabetically, because the
  // point of the list is coverage of how a request opens — a phrase missing
  // from a group is a whole family of sentences that falls to the "didn't
  // catch that" fallback for a question Becca can answer.
  phrases: [
    // Naming the search outright.
    "find", "find me", "find someone", "search for", "looking for",
    "trying to find", "help me find", "recommend", "any recommendations",
    "recommendations for", "show me providers", "show me someone",
    // Asking whether such a person exists — the most common opener of all,
    // and the one that used to miss: "is there anyone who can do lashes"
    // matched nothing until "is there anyone" was here.
    "is there anyone", "is there someone", "is there anybody", "is there a",
    "does anyone", "does anybody", "anyone who", "anybody who", "anyone that",
    "someone who", "somebody who", "know anyone", "know any", "who does",
    "who can do", "who can i", "who should i",
    // Stating the want. "want to do" is the one that carried "i want to do
    // almond" — a complete request with no search verb in it anywhere.
    "need a", "want a", "want to do", "want to get", "want to book",
    "would like a", "i'm after", "i am after", "im after", "in need of",
    "hoping to find", "can i get", "where can i get", "where can i find",
    // Treating it as already theirs to sort out.
    "i need my", "need my", "get my", "want my", "sort my", "do my",
    "book a", "book me a", "book me in", "get me a",
    // A location clause with no verb at all — "nail techs near me" is a
    // search, and without these it scored on the service entity alone and
    // lost to discover.nearby, which would have answered with everyone
    // nearby and quietly dropped the service the client actually named.
    "near me", "nearby", "close to me", "in my area", "around me",
  ],
  // "looking for" and "find" are neutral about WHAT is being sought — the
  // noun decides. "Looking for soft glam looks" is a request for images, but
  // this capability's required-service bonus (+0.3) made it score 0.82
  // against inspiration's 0.47, so it answered with a provider list instead.
  // When the message names looks/inspiration/photos outright, that is the
  // stated object of the search and inspiration owns it.
  // Style-name phrases ("soft glam", "bridal look") are included for the same
  // reason: they name a LOOK, not a person, so "looking for soft glam" is a
  // request for images even without the word "looks" in it.
  //
  // A rating clause hands it to discover.top the same way: "best rated near
  // me" after a nails search otherwise came back as nails-near-me with the
  // rating silently dropped. discover.top does its own nearby reordering.
  //
  // A "who's new" clause goes the same way, to the same capability.
  excludeWhen: new RegExp(
    [
      String.raw`\b(?:looks?|inspo|inspiration|ideas?|photos?|pictures?|pics|gallery|portfolio|examples?|soft glam|full glam|glam look|makeup look|bridal look)\b`,
      // "how often do i get my nails done" asks about their own routine.
      String.raw`\bhow often\b`,
      // "is there a deposit" — its "is there a" tied provider.deposit, and the
      // toss-up became a "did you mean" menu instead of "which provider?".
      String.raw`\bdeposits?\b`,
      RATING_ASK_RE.source,
      NEW_ASK_RE.source,
    ].join("|"),
    "i",
  ),
  needs: [{ kind: "service", required: true }],
  // "lashes" on its own is a search for lash providers.
  answersBare: "service",
  thinking: ({ entities, message }) => {
    const service = entities.service?.value;
    const steps = [`Searching providers for ${service ? categoryWords(service.category) : "beauty"}…`];
    if (service?.specific) steps.push(`Checking whose menus include ${service.specific}…`);
    if (service?.audience) steps.push(`Narrowing to services for ${service.audience}…`);
    if (entities.money) steps.push(`Comparing prices ${entities.money.label}…`);
    if (NEAR_ME_RE.test(message)) steps.push("Sorting them by distance…");
    if (steps.length < 3) steps.push("Putting the list together…");
    return steps;
  },
  async run(ctx): Promise<CapabilityResult> {
    const { entities, rawMessage, clientArea } = ctx;
    // "who can do lashes this saturday" — the day decides the answer, and a
    // plain list would drop it. Dates are never carried between turns, so a
    // date here is always one this message named. Same hand-off as
    // discover.followup_day.
    if (entities.date) return findAvailable.run(ctx);
    const service = entities.service!.value;
    const label = service.specific ?? CATEGORY_LABELS[service.category] ?? service.category.toLowerCase();
    const priceFilter = entities.money?.value;

    // Listings ("not on CERVICED yet") come in the same read Search uses, in
    // parallel. They're extra: a failed read leaves the providers' answer as
    // it was, never an error in its place.
    const listingNeedles = service.specific ? menuNeedles(service.category, service.specific) : [];
    const [providerRows, listingRows, listingMenuIds] = await Promise.all([
      getProviders(service.category),
      readListings(service.category),
      listingNeedles.length > 0 ? readListingMenuMatches(listingNeedles) : Promise.resolve(new Set<string>()),
    ]);
    let dbProviders = providerRows;
    // What this run really did, with its real counts — shown as the reply's
    // steps. Only filters that actually ran add a line.
    const work = [`Searched ${dbProviders.length} provider${dbProviders.length !== 1 ? "s" : ""} for ${categoryWords(service.category)}`];

    // Audience, budget, the named service and each card's price all read the
    // providers' active services, so they share one batched read.
    const facets = dbProviders.length > 0
      ? await getProviderServiceFacets(dbProviders.map((p) => p.id))
      : null;

    // "men's haircut" / "for my daughter" — narrow to providers with at
    // least one active service tagged services.audiences for that audience,
    // same "provider qualifies via any matching service" rule HomeScreen's
    // Male/Kids sections and the Search filter use. Distinct from the
    // category override above (MALE/KIDS as a whole-business category,
    // which almost no provider registers as) — this catches a HAIR
    // provider's individual "Men's Cut" service instead.
    const wantedAudience = service.audience;
    if (wantedAudience && facets) {
      dbProviders = dbProviders.filter((p) => facets.services.get(p.id)?.some((s) => s.audiences.includes(wantedAudience)));
      work.push(`Kept those with services for ${wantedAudience}: ${dbProviders.length}`);
    }

    // "someone who does volume lashes" asks for a person who offers THAT, not
    // anyone in lashes. Matched the way Search's Speciality filter matches —
    // service names, service tags and business specialities, spelling-
    // tolerant. When nobody names it, the whole category is still shown, and
    // the reply says so rather than calling them volume-lash providers.
    let namesSpecific: boolean | undefined;
    if (service.specific && facets) {
      // A look ("kim k lashes") is a one-word tag on a menu, so its
      // menu-only words count too — see ServiceEntry.menuWords.
      const needles = menuNeedles(service.category, service.specific);
      const offering = dbProviders.filter((p) =>
        matchesAnySpeciality([...(facets.specialityText.get(p.id) ?? [])], needles),
      );
      namesSpecific = offering.length > 0;
      if (namesSpecific) dbProviders = offering;
      work.push(`Checked whose menus include ${service.specific}: ${namesSpecific ? `${offering.length} ${offering.length === 1 ? "does" : "do"}` : "none do yet"}`);
    }

    // Simple keyword → provider-column matching, same ad-hoc shape as the
    // price filter above rather than a new entity-resolver abstraction —
    // these are plain provider-level booleans, not a general concept that
    // needs scoring against other capabilities.
    const practiceFilters: { keywords: RegExp; matches: (p: PublicProviderSummary) => boolean; label: string }[] = [
      { keywords: /\bwalk[\s-]?in/i, matches: (p) => !!p.walk_ins_welcome, label: "walk-ins welcome" },
      { keywords: /\bgroup\s?(booking|appointment)/i, matches: (p) => !!p.group_bookings_available, label: "group bookings" },
      { keywords: /\bvegan\b|\bcruelty[\s-]?free\b/i, matches: (p) => !!p.vegan_cruelty_free, label: "vegan/cruelty-free" },
    ];
    const activePracticeFilters = practiceFilters.filter((f) => f.keywords.test(rawMessage));
    if (activePracticeFilters.length > 0) {
      dbProviders = dbProviders.filter((p) => activePracticeFilters.every((f) => f.matches(p)));
      work.push(`Kept those with ${activePracticeFilters.map((f) => f.label).join(" and ")}: ${dbProviders.length}`);
    }

    // "any nail techs near me" — a location clause narrows nothing, it
    // REORDERS. Applied before the price filter's slug↔UUID mapping below so
    // that mapping still walks the same list it was built from.
    const wantsNearby = NEAR_ME_RE.test(rawMessage);
    const place = wantsNearby
      ? null
      : placeInAskOrLocations(ctx.verbatimMessage ?? rawMessage, [
        ...providerRows.map((p) => p.location_text),
        ...listingRows.map((l) => l.location_text),
      ]);

    // Listings answer only what they can: a treatment and a place. Asked for
    // a budget, an audience or walk-ins they'd be guesses (they have no
    // prices or services), so they stay out, as Search's filters drop them.
    const listingsAllowed = !priceFilter && !service.audience && activePracticeFilters.length === 0;
    const listingMatches = listingsAllowed
      ? listingsFor(listingRows, {
        ...(listingNeedles.length > 0 ? { needles: listingNeedles, menuIds: listingMenuIds } : {}),
        place,
      })
      : [];
    // Only shown with somewhere to look: hundreds across the UK, A to Z, would
    // answer nothing. Without a place they're a count and an offer.
    let listings: DirectoryListingRow[] = place ? listingMatches : [];
    const kmToListing = new Map<string, number>();

    let proximityNote = "";
    if (wantsNearby && (dbProviders.length > 0 || listingMatches.length > 0)) {
      // Only listings with a map point can be near anyone.
      const pinned = listingMatches.filter((l) => l.latitude != null && l.longitude != null);
      const [nearest, nearestListings] = await Promise.all([
        sortByProximity(dbProviders, clientArea),
        pinned.length > 0 ? sortByProximity(pinned, clientArea) : null,
      ]);
      dbProviders = nearest.providers;
      proximityNote = `\n\n${nearest.note}`;
      if (nearest.ranked) work.push("Sorted them by distance from you");
      if (nearestListings?.ranked) {
        // "Near you" has to be near: past this, a listing is just somewhere.
        listings = nearestListings.providers.filter((l, i) => {
          const km = nearestListings.km?.[i];
          if (km == null || km > LISTING_NEAR_ME_KM) return false;
          kmToListing.set(l.id, km);
          return true;
        });
      }
    }
    if (listings.length > 0) work.push(`Found ${listings.length} not on CERVICED yet`);

    // "lash techs in Ealing" names a place, which DOES narrow: to providers
    // based there or travelling there, read the way Search's City filter
    // reads them. Nobody there is an answer too, said plainly, with the
    // closest instead of silently listing everyone.
    const narrowing = place && dbProviders.length > 0 ? await narrowToPlace(dbProviders, place) : null;
    if (place && narrowing) {
      dbProviders = narrowing.rows;
      work.push(placeWork(place, narrowing));
    }
    const nobodyInPlace = narrowing?.nobodyThere ?? false;
    const kmFromPlace = narrowing?.kmFrom ?? new Map<string, number>();

    let providers = dbProviders.map(row => {
      const provider = providerFromDb(row);
      const range = facets?.priceRanges.get(row.id);
      return range ? { ...provider, minPrice: range.min, maxPrice: range.max } : provider;
    });

    if (priceFilter && facets && dbProviders.length > 0) {
      providers = providers
        // A provider with no price data is excluded rather than assumed to
        // pass — "does £X–Y overlap the request" is unanswerable without it.
        .filter((p) => {
          if (p.minPrice == null || p.maxPrice == null) return false;
          if (priceFilter.max != null && p.minPrice > priceFilter.max) return false;
          if (priceFilter.min != null && p.maxPrice < priceFilter.min) return false;
          return true;
        });
      work.push(`Kept those ${entities.money!.label}: ${providers.length}`);
    }

    const priceSuffix = priceFilter ? ` ${entities.money!.label}` : "";
    const practiceSuffix = activePracticeFilters.length > 0
      ? ` that ${activePracticeFilters.length === 1 ? "is" : "are"} ${activePracticeFilters.map((f) => f.label).join(" and ")}`
      : "";
    const audienceSuffix = service.audience ? ` for ${service.audience}` : "";

    const listingWhere = place ? `in ${place.label}` : "near you";
    const n = listings.length;
    // The next questions keep the place: free times and the best rated in
    // Ealing, not across everyone (discover.available and discover.top read
    // it back out of the ask).
    const inPlaceAsk = place ? ` in ${place.label}` : "";

    // Nobody here is in the place and it can't be put on a map ("Dublin"):
    // every live provider is then just somewhere else, so the businesses
    // actually there are the whole answer.
    const liveIsNoise = !!place && nobodyInPlace && kmFromPlace.size === 0;
    if ((providers.length === 0 || liveIsNoise) && n > 0) {
      return listingsOnlyReply({
        label,
        where: listingWhere,
        listings,
        kmTo: kmToListing,
        // Counted once, by the reply.
        work: work.filter((line) => !line.endsWith("not on CERVICED yet")),
        suggestions: [
          ...(wantsNearby ? [] : [askChip("near", "Who's nearest?", `Find ${label} near me`)]),
          askChip("browse", "Browse everything", "Show me all services"),
        ],
      });
    }

    if (providers.length === 0 && listingMatches.length > 0 && !place && !wantsNearby) {
      const m = listingMatches.length;
      return {
        text:
          `Nobody on CERVICED does ${label} yet. **${m}** ${m === 1 ? "business isn't" : "businesses aren't"} on CERVICED yet. ` +
          "Tell me an area and I'll show you the ones there.",
        work,
        suggestions: [
          askChip("near", "Who's nearest?", `Find ${label} near me`),
          askChip("browse", "Browse everything", "Show me all services"),
        ],
      };
    }

    if (providers.length === 0) {
      return {
        text: `I couldn't find any ${label} providers${priceSuffix}${practiceSuffix}${audienceSuffix}. Want to try a different angle?`,
        suggestions: [
          ...(priceFilter ? [askChip("nofilter", "Try without the budget", "Show me without the budget")] : []),
          ...(activePracticeFilters.length > 0 ? [askChip("noPractice", "Try without that filter", `Find ${label}`)] : []),
          ...(service.audience ? [askChip("noAudience", `Try any ${label}`, `Find ${label}`)] : []),
          askChip("browse", "Browse everything", "Show me all services"),
        ],
      };
    }

    const count = providers.length;
    const plural = count !== 1 ? "s" : "";
    const categoryLabel = categoryWords(service.category);
    const filters = `${priceSuffix}${practiceSuffix}${place && !nobodyInPlace ? ` in ${place.label}` : ""}`;
    const closestFirst = kmFromPlace.size > 0;
    const mainText = place && nobodyInPlace
      ? `Nobody on CERVICED does ${label} in ${place.label} yet. ` +
        (closestFirst
          ? `These are the closest${n > 0 ? " on CERVICED" : ""}, nearest first.`
          : `Here ${count === 1 ? "is the one" : `are all ${count}`} I found.`) +
        (namesSpecific === false ? ` None of them names ${label} on their menu yet, so worth checking.` : "")
      : namesSpecific === true
        ? oneOf(
          `I found **${count} provider${plural} who list${count === 1 ? "s" : ""} ${label}**${filters}.`,
          `**${count}** provider${plural}${filters} list${count === 1 ? "s" : ""} ${label} on their menu.`,
          `Good news: **${count}** provider${plural}${filters} do${count === 1 ? "es" : ""} ${label}.`,
        )
        : namesSpecific === false
          ? `Nobody names ${label} on their menu yet, so here ${count === 1 ? "is" : "are"} **${count} ${categoryLabel} provider${plural}**${filters}. Worth checking their menus.`
          : oneOf(
            `I found **${count} ${label} provider${plural}**${filters}.`,
            `Here ${count === 1 ? "is" : "are"} **${count} ${label} provider${plural}**${filters}.`,
            `**${count}** ${label} provider${plural}${filters} to choose from.`,
          );
    // Listings after the people bookable here: shown when there's somewhere
    // to look, otherwise a count and an offer to narrow it down.
    const listingText = n > 0
      ? ` **${n}** more ${listingWhere} ${n === 1 ? "isn't" : "aren't"} on CERVICED yet. ${bookedElsewhere(n)}`
      : listingMatches.length > 0 && !place && !wantsNearby
        ? ` **${listingMatches.length}** more ${listingMatches.length === 1 ? "isn't" : "aren't"} on CERVICED yet. Tell me an area and I'll show you the ones there.`
        : "";
    const text = `${mainText}${listingText}`;

    // People bookable here first; listings take the rest of the card.
    const shown = providers.slice(0, n > 0 ? 5 : 8);
    const shownListings = listings.slice(0, 8 - shown.length);
    const total = count + n;
    const rowsShown = shown.length + shownListings.length;

    return {
      text: `${text}${proximityNote}`,
      work,
      card: {
        title: label.toUpperCase(),
        meta: place && nobodyInPlace
          ? (closestFirst ? `Closest to ${place.label}` : `None in ${place.label} yet`)
          : `${count} ${count === 1 ? "match" : "matches"}${place ? ` in ${place.label}` : ""}`,
        rows: [
          ...shown.map((p) => {
            const tag = p.minPrice == null ? undefined
              : p.maxPrice == null || p.minPrice === p.maxPrice ? money(p.minPrice)
              : `${money(p.minPrice)}–${money(p.maxPrice)}`;
            return {
              title: p.name,
              detail: placedDetail(p.location ?? categoryLabel, p.id, place, narrowing),
              ...(tag ? { tag } : {}),
              provider: p,
            };
          }),
          ...shownListings.map((l) => listingCardRow(l, kmToListing.get(l.id))),
        ],
        ...(total > rowsShown ? { footer: `Showing ${rowsShown} of ${total}` } : {}),
      },
      providers: providers.slice(0, 12),
      suggestions: [
        askChip("free", "Who's free soon?", `Which ${label} providers are free this week${inPlaceAsk}?`),
        ...(shown.length > 1 ? [askChip("compare", "Compare these", "Compare these providers")] : []),
        askChip("top", "See top-rated", `Who are the best rated ${label} providers${inPlaceAsk}?`),
        ...(namesSpecific ? [askChip("all", `All ${categoryLabel} providers`, `Find ${categoryLabel}${inPlaceAsk}`)] : []),
        ...(wantsNearby ? [] : [askChip("near", "Who's nearest?", `Find ${label} near me`)]),
      ],
    };
  },
};

const pickFromList: Capability = {
  id: "discover.pick",
  hat: "client",
  describe: "Tell me about the one you just showed me",
  thinking: ["Finding the one you mean…"],
  // A named provider or a result Becca just displayed. This always requires
  // a provider resolved from the live database (or carried shown-results
  // context), so a generic "looking for nails" cannot fire it cold.
  phrases: [
    "looking for", "searching for",
    "the first one", "the second one", "the third one", "the last one",
    "that one", "this one", "first one", "second one", "number one",
    "tell me about", "more about", "what about them", "who are they",
    "book the first", "book that one", "go with", "i'll take", "ill take",
  ],
  // "Tell me about MY appointment with Lola" is about the booking, not about
  // Lola: booking.details answers it. Without this, naming the provider was
  // enough for this capability to win on the provider entity alone.
  excludeWhen: /\bmy (?:[\w'’-]+ ){0,5}(?:appointments?|bookings?)\b/i,
  needs: [{ kind: "provider", required: true }],
  // "lola studio" on its own opens them. When the client also has a booking
  // there, naming the provider resolves that booking too, and every booking
  // capability tied this one on entity bonuses alone; the booking breakdown
  // won on registration order.
  answersBare: "provider",
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    const dbId = await resolveProviderDbId(provider);

    // The named result itself should be the navigation affordance. Fetch the
    // same live, gated provider shape used by discovery cards so the user can
    // tap the profile directly instead of going through a redundant action.
    const [profileRes, rangeRes, reviewRes] = await Promise.allSettled([
      getProviderBySlug(provider.slug),
      dbId ? getProviderPriceRanges([dbId]) : Promise.resolve(new Map()),
      dbId ? getProviderReviews(dbId) : Promise.resolve([]),
    ]);

    const profile = profileRes.status === "fulfilled" ? profileRes.value : null;
    const range =
      rangeRes.status === "fulfilled" && dbId ? rangeRes.value.get(dbId) : undefined;
    const reviews = reviewRes.status === "fulfilled" ? reviewRes.value : [];

    const bits: string[] = [];
    if (range) bits.push(`${money(range.min)}\u2013${money(range.max)}`);
    if (reviews.length > 0) {
      const avg = reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviews.length;
      bits.push(`${avg.toFixed(1)}\u2605 from ${reviews.length} review${reviews.length !== 1 ? "s" : ""}`);
    }

    const avg = reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (r.rating ?? 0), 0) / reviews.length
      : undefined;
    const stats = [
      ...(range ? [{ value: range.min === range.max ? money(range.min) : `${money(range.min)}–${money(range.max)}`, label: "price range" }] : []),
      ...(avg != null ? [{ value: `${avg.toFixed(1)}★`, label: `${reviews.length} review${reviews.length !== 1 ? "s" : ""}` }] : []),
    ];
    return {
      // With no prices or reviews yet, the bare name alone was the whole reply.
      text: bits.length > 0
        ? oneOf(
          `**${provider.displayName}**\n\n${bits.join(" \u00b7 ")}`,
          `Here’s **${provider.displayName}** at a glance.`,
          `A quick look at **${provider.displayName}**.`,
        )
        : `**${provider.displayName}** hasn’t got prices or reviews up yet. Their profile has the rest.`,
      ...(stats.length > 0
        ? {
          card: { title: provider.displayName.toUpperCase(), ...(profile?.location_text ? { meta: profile.location_text } : {}), stats },
          work: [
            ...(range ? ["Read their prices"] : []),
            ...(reviews.length > 0 ? [`Read their ${reviews.length} review${reviews.length !== 1 ? "s" : ""}`] : []),
          ],
          layout: "cardFirst" as const,
        }
        : {}),
      ...(profile ? { providers: [providerFromDb(profile)] } : {}),
      suggestions: [
        askChip("free", "When are they free?", `When is ${provider.displayName} next free?`),
      ],
    };
  },
};

const followUpDay: Capability = {
  id: "discover.followup_day",
  hat: "client",
  describe: "What about a different day",
  // Pure follow-ups: these mean nothing alone, and only score at all once a
  // date resolves AND a service has been carried in from the last turn — so
  // "what about Saturday?" works mid-conversation and matches nothing cold.
  phrases: [
    "what about", "how about", "and on", "any good for", "what if",
    "could i do", "can i do", "does that work", "instead",
  ],
  needs: [
    { kind: "date", required: true },
    { kind: "service", required: true },
  ],
  thinking: availabilityThinking,
  async run(ctx): Promise<CapabilityResult> {
    // Same answer as an availability search — the only difference is that the
    // service came from context rather than from this message.
    return findAvailable.run(ctx);
  },
};

const followUpPrice: Capability = {
  id: "discover.followup_price",
  hat: "client",
  describe: "How much are they / what do they charge",
  thinking: ({ entities }) => entities.provider
    ? [`Checking ${possessive(providerWords(entities, "the provider"))} prices…`]
    : [`Checking ${serviceWords(entities, "service")} prices…`],
  // Every phrase here used to assume a pronoun ("how much are THEY"), so a
  // direct category question — "how much are nails", the most natural way to
  // ask this — matched nothing at all and fell to the generic fallback. The
  // bare "how much"/"cost of" forms are what catch it, since phrase matching
  // is contiguous and the service word sits mid-sentence.
  phrases: [
    "how much are they", "how much do they charge", "what do they charge",
    "how much is that", "what's the price", "whats the price", "price range",
    "how much roughly", "are they expensive", "how pricey",
    "how much", "how much is", "how much are", "how much does",
    "average price", "typical price", "going rate", "cost of",
    "what does it cost", "what do they usually cost", "rough price",
    // "Who's cheapest" is this answer drawn as a comparison.
    "cheapest", "who's cheapest", "whos cheapest", "who is cheapest", "most affordable",
    "compare prices", "price comparison", "best price", "best prices", "best value",
  ],
  // A pronoun means a specific provider is being asked about, and their real
  // price list beats a category average — discover.provider_services owns
  // that. Both capabilities score identically when a provider AND a service
  // are resolved ("how much do they charge for nails"), so registration order
  // alone decided it, and this one is registered first. An explicit veto is
  // the mechanism built for exactly this, rather than relying on file order.
  // Also vetoed for the user's own booking: "how much is my gel manicure
  // appointment" asks what THEY are paying (booking.cost), not the going rate.
  excludeWhen: /\b(they|them|their|theirs|she|her|hers|he|him|his)\b|\bmy (?:[\w'’-]+ ){0,5}(?:appointments?|bookings?)\b/i,
  needs: [{ kind: "service", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const service = entities.service!.value;
    const label = service.specific ?? CATEGORY_LABELS[service.category] ?? service.category.toLowerCase();

    const dbProviders = await getProviders(service.category);
    if (dbProviders.length === 0) {
      return { text: `I couldn't find any ${label} providers to price up.` };
    }

    const ranges = await getProviderPriceRanges(dbProviders.map((p) => p.id));
    // Count only providers who actually contributed a price. `dbProviders` is
    // every provider in the category, including ones with nothing published —
    // quoting that as the range's basis overstates it ("£25 to £80 across 6
    // providers" when only one of the six has prices).
    const priced = [...ranges.values()].filter((r) => r.min > 0 && r.max > 0);

    if (priced.length === 0) {
      return {
        text: `None of the ${label} providers have published prices yet — you'd need to ask them directly.`,
      };
    }

    const low = Math.min(...priced.map((r) => r.min));
    const high = Math.max(...priced.map((r) => r.max));
    // Cheapest first, each provider's own range on one shared scale.
    const byPrice = dbProviders
      .map((p) => ({ p, range: ranges.get(p.id) }))
      .filter((x): x is { p: (typeof dbProviders)[number]; range: { min: number; max: number } } =>
        !!x.range && x.range.min > 0 && x.range.max > 0)
      .sort((a, b) => a.range.min - b.range.min || a.range.max - b.range.max);
    const floor = Math.floor(low / 5) * 5;
    const ceil = Math.max(floor + 5, Math.ceil(high / 5) * 5);
    const cheapest = byPrice[0]!;
    const Label = `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
    return {
      text: oneOf(
        `${Label} runs from about **${money(low)}** to **${money(high)}** across ${priced.length} provider${priced.length !== 1 ? "s" : ""}.`,
        `**${cheapest.p.display_name}** is cheapest, from **${money(cheapest.range.min)}**. Prices go up to **${money(high)}**.`,
        `Across ${priced.length} provider${priced.length !== 1 ? "s" : ""}, ${label} ranges from **${money(low)}** to **${money(high)}**.`,
      ),
      work: [`Searched ${dbProviders.length} provider${dbProviders.length !== 1 ? "s" : ""} for ${label}`, `Read prices from ${priced.length}`],
      card: {
        title: `${label.toUpperCase()} PRICES`,
        meta: "Cheapest first",
        rows: byPrice.slice(0, 6).map(({ p, range }, i) => ({
          title: p.display_name,
          ...(i === 0 ? { highlight: true } : {}),
          tag: range.min === range.max ? money(range.min) : `${money(range.min)}–${money(range.max)}`,
          range,
          provider: providerFromDb(p),
        })),
        scale: { min: floor, max: ceil, labels: [money(floor), money(Math.round((floor + ceil) / 2)), money(ceil)] },
        ...(byPrice.length > 6 ? { footer: `Showing 6 of ${byPrice.length}` } : {}),
      },
      suggestions: [
        askChip("cheap", "Show me the cheaper end", `Find ${label} under ${Math.round(low + (high - low) * 0.4)}`),
        askChip("free", "Who's free soon?", `Which ${label} providers are free this week?`),
      ],
    };
  },
};

const findAvailable: Capability = {
  id: "discover.available",
  hat: "client",
  describe: "Find providers who are actually free this week or on a given day",
  phrases: [
    "free on", "available on", "who's free", "whos free", "who is free",
    "availability", "any openings", "got space", "fit me in", "free this",
    "who's open", "whos open", "who is open", "open today", "open now",
  ],
  // Service is helpful but not required: “Who's free this week?” is a valid
  // availability search in its own right. Treating it as missing data sent
  // users into a generic fallback that offered their bookings instead.
  needs: [{ kind: "service", required: false }],
  thinking: availabilityThinking,
  async run({ entities, rawMessage, verbatimMessage }): Promise<CapabilityResult> {
    const service = entities.service?.value;
    const label = service
      ? service.specific ?? CATEGORY_LABELS[service.category] ?? service.category.toLowerCase()
      : "providers";
    const date = entities.date?.value;

    // "who's free in Ealing" names a place, read as discover.find reads one.
    // Listings are read only then: they have no diaries, so they only ever
    // answer "nobody on CERVICED is there".
    const ask = verbatimMessage ?? rawMessage;
    const namesPlace = !NEAR_ME_RE.test(rawMessage) && askedPlacePhrase(ask) != null;

    // No category means an all-service availability search. getProviders()
    // remains live-provider gated, so this never exposes unpublished profiles.
    const listingNeedles = namesPlace && service?.specific ? menuNeedles(service.category, service.specific) : [];
    const [dbProviders, listingRows, listingMenuIds] = await Promise.all([
      getProviders(service?.category),
      namesPlace ? readListings(service?.category) : Promise.resolve([] as DirectoryListingRow[]),
      listingNeedles.length > 0 ? readListingMenuMatches(listingNeedles) : Promise.resolve(new Set<string>()),
    ]);
    const place = namesPlace
      ? placeInAskOrLocations(ask, [...dbProviders.map((p) => p.location_text), ...listingRows.map((l) => l.location_text)])
      : null;
    const what = service ? label : null;
    const work = [`Searched ${dbProviders.length} provider${dbProviders.length !== 1 ? "s" : ""}${service ? ` for ${label}` : ""}`];

    let pool = dbProviders;
    let narrowing: PlaceNarrowing<PublicProviderSummary> | null = null;
    let closestNote = "";
    let nobodyLine = "";
    if (place) {
      narrowing = await narrowToPlace(dbProviders, place);
      pool = narrowing.rows;
      if (dbProviders.length > 0) work.push(placeWork(place, narrowing));
      if (narrowing.nobodyThere) {
        const anyFree = service ? `Which ${label} providers are free this week?` : "Who's free this week?";
        const listings = listingsFor(listingRows, {
          ...(listingNeedles.length > 0 ? { needles: listingNeedles, menuIds: listingMenuIds } : {}),
          place,
        });
        if (listings.length > 0) {
          return listingsOnlyReply({
            label: what,
            where: `in ${place.label}`,
            listings,
            cantSee: () => "see when they're free",
            work,
            suggestions: [
              askChip("anywhere", "Who's free anywhere?", anyFree),
              askChip("browse", "Browse everything", "Show me all services"),
            ],
          });
        }
        // Everyone is just somewhere else, so their free times answer nothing.
        if (!narrowing.sortedByDistance) {
          return {
            text: nobodyOnCerviced(what, `in ${place.label}`),
            work,
            suggestions: [
              askChip("anywhere", "Who's free anywhere?", anyFree),
              askChip("near", "Who's nearest?", service ? `Find ${label} near me` : "Which providers are near me?"),
            ],
          };
        }
        nobodyLine = nobodyOnCerviced(what, `in ${place.label}`);
        closestNote = `${nobodyLine} Here's who's free closest to ${place.label}.\n\n`;
      }
    }

    if (dbProviders.length === 0) {
      // label is already "providers" when no service was named.
      return { text: `I couldn't find any ${service ? `${label} providers` : label} at all.` };
    }
    // " in Ealing" when the list is the people there, not the closest.
    const inPlace = place && !narrowing?.nobodyThere ? ` in ${place.label}` : "";

    // Availability is per-provider and genuinely expensive, so cap the fan-out
    // and run the checks concurrently rather than sequentially.
    const candidates = pool.slice(0, 8);
    // Resolve an actual bookable slot rather than treating a calendar day as
    // availability. This honours the provider's booking window, notice,
    // buffers and already-taken appointments.
    const checks = await Promise.allSettled(
      candidates.map((p) => AvailabilityService.resolveNextAvailableSlot(p.id)),
    );

    const free = candidates
      .map((p, i) => {
        const res = checks[i];
        const slot = res?.status === "fulfilled" ? res.value : null;
        if (!slot) return null;
        if (date && (slot.date < date.ymd || slot.date > date.endYmd)) return null;
        return { provider: p, ...slot };
      })
      .filter((x): x is { provider: (typeof candidates)[number]; date: string; time: string } => x !== null);

    if (free.length === 0) {
      return {
        text: (nobodyLine ? `${nobodyLine} ` : "") + (date
          ? `None of the ${label}${inPlace} I checked have a bookable slot ${date.label}.`
          : `I couldn't find a bookable slot with the providers${inPlace} I checked this week.`),
        suggestions: [
          askChip("all", service ? `Show all ${label}` : "Browse services", service ? `Find ${label}` : "Show me all services"),
          askChip("top", "See top-rated", service ? `Who are the best rated ${label} providers?` : "Who are the best rated providers?"),
        ],
      };
    }

    const resultLabel = service
      ? `${free.length} ${label} provider${free.length !== 1 ? "s" : ""}${inPlace}`
      : `${free.length} provider${free.length !== 1 ? "s" : ""}${inPlace}`;

    // Availability is checked against a capped sample (see `candidates`), not
    // the whole category. The empty-result branch above already says "of the
    // ones I checked"; saying a flat count here implied a complete scan and
    // undersold how many providers might actually be free.
    const moreUnchecked = pool.length - candidates.length;
    const scopeNote =
      moreUnchecked > 0
        ? `\n\nThat's from the first ${candidates.length} I checked — there ${moreUnchecked !== 1 ? "are" : "is"} ${moreUnchecked} more to look through.`
        : "";

    // Without a day, these are each provider's NEXT free slot, which can be
    // weeks out — so it's "soonest", never "this week".
    const has = free.length !== 1 ? "have" : "has";
    const text = date
      ? oneOf(
        `**${resultLabel}** ${has} a bookable time **${date.label}**.`,
        `Good news: **${resultLabel}** can fit you in **${date.label}**.`,
      )
      : oneOf(
        `**${resultLabel}** ${has} free time coming up. Soonest first:`,
        `Here’s who’s free soonest: **${resultLabel}**.`,
        `**${resultLabel}** ${has} a slot open. These are the earliest:`,
      );
    const sorted = [...free].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    return {
      text: `${closestNote}${text}${scopeNote}`,
      work: [
        ...work,
        `Checked the next free slot for ${candidates.length}`,
        date
          ? `Kept those free ${date.label}: ${free.length}`
          : `Found a free slot with ${free.length}`,
      ],
      card: {
        title: date ? `FREE ${date.label.toUpperCase()}` : "FREE SOONEST",
        meta: `${free.length} free`,
        rows: sorted.slice(0, 5).map((f) => ({
          title: f.provider.display_name,
          detail: placedDetail(`Soonest at ${formatTime12(f.time)}`, f.provider.slug, place, narrowing),
          tag: relativeDayLabel(f.date) ?? dayLabel(f.date),
          provider: providerFromDb(f.provider),
        })),
      },
      providers: free.map((f) => providerFromDb(f.provider)),
      // Recommendations used to be a dead end — the cards appeared and the
      // conversation stopped. These keep it moving: the obvious next things
      // someone asks after seeing who's available.
      suggestions: [
        ...(service ? [askChip("prices", "Compare prices", `How much do ${label} providers charge?`)] : []),
        askChip("all", service ? `All ${label}` : "Browse services", service ? `Find ${label}` : "Show me all services"),
      ],
    };
  },
};

/**
 * Turns an open-ended "help me plan" request into visible booking criteria.
 * It intentionally does not claim a provider is available or affordable until
 * the dedicated availability and price-backed searches run.
 */
const appointmentPlan: Capability = {
  id: "discover.booking_plan",
  hat: "client",
  describe: "Plan a booking around a service, date and budget",
  thinking: ({ entities }) => [`Planning your ${serviceWords(entities, "beauty")} booking…`],
  phrases: [
    "plan my appointment", "plan my", "plan a booking", "help me plan", "help me book",
    "plan my beauty appointment", "book me something", "help me find someone",
    "i need someone for", "i need a provider for", "make me a booking plan",
  ],
  needs: [{ kind: "service", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const service = entities.service!.value;
    const label = service.specific ?? CATEGORY_LABELS[service.category] ?? service.category.toLowerCase();
    const date = entities.date?.value;
    const budget = entities.money?.value;
    const budgetLabel = budget
      ? budget.max != null
        ? `up to **${money(budget.max)}**`
        : budget.min != null
          ? `from **${money(budget.min)}**`
          : "not set"
      : "not set yet";
    const availabilityQuestion = date
      ? `Which ${label} providers are free ${date.label}?`
      : `Which ${label} providers are free this week?`;
    const budgetQuestion = budget?.max != null
      ? `Find ${label} under ${budget.max}`
      : budget?.min != null
        ? `Find ${label} over ${budget.min}`
        : `Find ${label}`;

    // Nothing is looked up for a plan, so it has a card and no steps.
    return {
      text: oneOf(
        "Choose what matters most and I’ll narrow the real options down for you.",
        `Here’s your ${label} plan so far. Pick what to sort out first.`,
        `Let’s plan your ${label}. Where do you want to start?`,
      ),
      card: {
        title: `${label.toUpperCase()} PLAN`,
        rows: [
          { title: "Service", detail: label },
          { title: "Timing", detail: date ? date.label : "Flexible" },
          { title: "Budget", detail: budgetLabel.replace(/\*\*/g, "") },
        ],
      },
      suggestions: [
        askChip("available", "Check availability", availabilityQuestion),
        askChip("budget", "Match my budget", budgetQuestion),
        askChip("top", "See top-rated options", `Who are the best rated ${label} providers?`),
      ],
    };
  },
};

const reviews: Capability = {
  id: "discover.reviews",
  hat: "client",
  describe: "What do people say about a provider",
  thinking: ({ entities }) => [`Reading ${possessive(providerWords(entities, "the provider"))} reviews…`, "Working out their rating…"],
  phrases: [
    "reviews", "what do people say", "are they any good", "rating", "ratings",
    "feedback", "recommended", "are they good", "what are they like",
    "any good", "how are they rated", "what's their rating", "testimonials",
    "is she good", "is he good", "do people like",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // May have come from a pronoun/ordinal reference, which carries no UUID.
    const providerDbId = await resolveProviderDbId(provider);
    if (!providerDbId) {
      return { text: `I couldn't look ${provider.displayName} up properly.` };
    }
    const rows = await getProviderReviews(providerDbId);
    if (rows.length === 0) {
      return {
        text: `${provider.displayName} hasn't got any reviews yet.`,
        suggestions: [navChip("profile", "View profile", "ProviderProfile", { providerId: provider.slug, source: "becca" })],
      };
    }
    const avg = rows.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rows.length;
    const said = rows
      .filter((r) => r.comment?.trim())
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 3);
    return {
      text: oneOf(
        `${provider.displayName} — ${avg.toFixed(1)}★ from ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
        `Clients give **${provider.displayName}** ${avg.toFixed(1)} out of 5, across ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
        `**${provider.displayName}** averages ${avg.toFixed(1)}★ from ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
      ),
      headline: { value: `${avg.toFixed(1)}★`, label: `from ${rows.length} review${rows.length !== 1 ? "s" : ""}` },
      ...(said.length > 0
        ? {
          card: {
            title: "LATEST REVIEWS",
            meta: provider.displayName,
            rows: said.map((r) => ({
              title: "★".repeat(Math.max(1, Math.min(5, Math.round(r.rating ?? 0)))),
              detail: r.comment!.trim(),
              tag: dayLabel(r.created_at.slice(0, 10)),
            })),
          },
        }
        : {}),
      work: [`Read ${rows.length} review${rows.length !== 1 ? "s" : ""} of ${provider.displayName}`],
      suggestions: [navChip("profile", "Read reviews", "ProviderProfile", { providerId: provider.slug, source: "becca" })],
    };
  },
};

const providerServices: Capability = {
  id: "discover.provider_services",
  hat: "client",
  describe: "What a specific provider offers, and what it costs",
  thinking: ({ entities }) => [
    `Opening ${possessive(providerWords(entities, "the provider"))} menu…`,
    entities.service ? `Looking for ${serviceWords(entities, "that service")}…` : "Reading their services and prices…",
  ],
  // Carries the provider-scoped PRICE phrasings as well as the service-list
  // ones. discover.followup_price owns the same vocabulary but requires a
  // service entity, so with a provider resolved and no service named it takes
  // a -0.35 penalty and lands at 0.25 — under the matcher's 0.3 medium
  // threshold, i.e. straight into the "didn't catch that" fallback. "What do
  // they charge?" about a named provider therefore answered nothing at all
  // until these were listed here.
  phrases: [
    "what do they offer", "what does she do", "what does he do",
    "their services", "what services", "what can i book with",
    "what do they do", "their prices", "how much do they charge",
    "what do they charge", "how much are they", "how much is it with",
    "what are their prices", "how much would it be", "are they expensive",
    "their rates", "what do they cost", "how much do they cost",
    "price list", "menu",
    // The name in the middle: "what does reeslashess offer".
    "what does * offer", "what do * offer", "what services does * offer",
    "what services does * have", "what services does * do",
    "what treatments does * do", "what does * do", "what does * have",
    "how much does * charge", "what does * charge", "what does * cost",
    // Named forms: "lola studio prices".
    "prices", "price", "services", "rates", "cost",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // getProviderBySlug already filters has_gone_live + is_active, so a
    // provider who isn't live can never be described to a client here.
    const full = provider.slug ? await getProviderBySlug(provider.slug) : null;
    if (!full) {
      return {
        text: `I couldn't pull up what ${provider.displayName} offers just now.`,
      };
    }

    const services = full.services ?? [];
    if (services.length === 0) {
      return {
        text: `${provider.displayName} hasn't listed any services yet.`,
        suggestions: [
          navChip("profile", "View profile", "ProviderProfile", { providerId: provider.slug, source: "becca" }),
          // "Similar" means the same kind of provider, not the category list.
          full.service_category
            ? askChip("similar", "Find someone similar", `Find ${categoryWords(full.service_category)}`)
            : askChip("similar", "Browse services", "Show me all services"),
        ],
      };
    }

    // Cheapest first: the entry price is what someone weighing up a new
    // provider actually wants to see, and it reads as a menu rather than an
    // arbitrary ordering.
    const sorted = [...services].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));

    // STAGING, not booking. `openServiceId` opens that exact service's
    // BookingSheet on the provider's profile — the user still picks their own
    // slot and confirms. Becca prepares the step; she never completes it.
    // Same route Explore's "Book Now" uses, so there's one booking entry
    // point rather than a second Becca-specific path.
    //
    // Only offered when the user named a specific service, or the provider
    // has few enough that a chip per service is a menu rather than a wall.
    const wantedService = entities.service?.value.specific?.toLowerCase();
    // A look counts by its own word too: "Wispy Hybrid Set" is wispy lashes.
    const wantedWords = wantedService
      ? [wantedService, ...lookMenuWords(entities.service!.value.category, entities.service!.value.specific!)]
      : [];
    const named = wantedService
      ? sorted.filter((s) => wantedWords.some((w) => s.name?.toLowerCase().includes(w)))
      : [];
    const stageable = named.length > 0 ? named : sorted.length <= 3 ? sorted : [];

    // The service they asked about first, then the rest cheapest first.
    const menu = [...named, ...sorted.filter((s) => !named.includes(s))];
    const count = services.length;
    return {
      text: named.length > 0
        ? oneOf(
          `Yes, **${provider.displayName}** does ${wantedService}. Here’s their menu:`,
          `**${provider.displayName}** lists ${wantedService}, at the top here.`,
        )
        : oneOf(
          `${provider.displayName} offers **${count} service${count !== 1 ? "s" : ""}**.`,
          `Here’s what **${provider.displayName}** offers: ${count} service${count !== 1 ? "s" : ""}.`,
          `**${provider.displayName}** has ${count} service${count !== 1 ? "s" : ""} on their menu.`,
        ),
      card: {
        title: `${provider.displayName.toUpperCase()} · MENU`,
        meta: `${count} service${count !== 1 ? "s" : ""}`,
        rows: menu.slice(0, 6).map((s) => ({
          title: s.name ?? "Service",
          ...(s.duration_minutes ? { detail: `${s.duration_minutes} min` } : {}),
          tag: money(s.price ?? 0),
        })),
        ...(count > 6 ? { footer: `${count - 6} more on their profile` } : {}),
      },
      work: [`Opened ${possessive(provider.displayName)} menu`],
      suggestions: [
        ...stageable.slice(0, 3).map((s) =>
          navChip(`stage-${s.id}`, `Book ${s.name} — ${money(s.price ?? 0)}`, "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
            openServiceId: s.id,
          }),
        ),
        ...(stageable.length === 0
          ? [navChip("book", `Book with ${provider.displayName}`, "ProviderProfile", { providerId: provider.slug, source: "becca" })]
          : []),
        askChip("free", "When are they free?", `When is ${provider.displayName} free?`),
        askChip("reviews", "What do people say?", `Reviews for ${provider.displayName}`),
      ],
    };
  },
};

/**
 * Treatment-safety requirements a provider has stated on their own services.
 *
 * HEALTH-ADJACENT — read the framing before changing anything here.
 *
 * This capability REPORTS what a provider has recorded against a service
 * (patch test required, not recommended during pregnancy, minimum age,
 * contraindications). It does not assess, advise, reassure, or infer. Three
 * rules follow from that and must hold:
 *
 *  1. Wording mirrors ProviderProfileScreen's existing "Treatment Safety"
 *     block verbatim ("Patch test required before this treatment", "Not
 *     recommended during pregnancy") so Becca and the profile can never
 *     state the same fact differently.
 *  2. Silence is never reported as safety. A service with no flags set means
 *     the provider hasn't recorded anything — NOT that the treatment is safe
 *     for this person — so the empty case says exactly that and points at the
 *     provider, mirroring how `provider.consultation` handles the same gap.
 *  3. It never reads the user's own health profile (allergies, medical
 *     notes) to cross-reference against a treatment. Matching a stated
 *     allergy to a contraindication would be Becca forming a medical
 *     opinion, which engine.ts's MEDICAL_OR_DERMATOLOGY_RE guard exists to
 *     prevent her doing anywhere else.
 */
/**
 * "is gel good for weak nails", "will acrylics damage my nails".
 *
 * Whether a treatment suits someone depends on what the provider can see in
 * person, so Becca doesn't judge it — she says whose call it is and offers to
 * find them. Not health advice: anything medical (eczema, allergy, infection…)
 * is caught by the engine's MEDICAL_OR_DERMATOLOGY_RE before routing.
 */
const treatmentSuitability: Capability = {
  id: "discover.suitability",
  hat: "client",
  describe: "Is a treatment right for me",
  thinking: ["Reading your question…"],
  phrases: [
    "good for my", "good for weak", "good for thin", "good for short", "good for fine",
    "ok for", "okay for", "suitable for", "is it suitable", "right for me", "right for my",
    "damage my", "will it damage", "ruin my", "bad for my", "too harsh",
  ],
  // Asking for a PERSON who's good at something is a search or a ranking.
  excludeWhen: /\b(?:who|who's|whos|anyone|anybody|someone|somebody)\b/i,
  needs: [{ kind: "service", required: false }],
  async run({ entities }): Promise<CapabilityResult> {
    const service = entities.service?.value;
    const thing = service ? service.specific ?? categoryWords(service.category) : "a treatment";
    const people = service ? categoryWords(service.category) : undefined;
    return {
      text:
        `Whether ${thing} is right for you is one for the provider doing it. ` +
        "They can see what you're working with and tell you honestly. Many offer a consultation first.",
      suggestions: people
        ? [
          askChip("find", `Find ${people}`, `Find ${people}`),
          askChip("top", "Who's top rated?", `Who are the best rated ${people} providers?`),
        ]
        : [askChip("browse", "Show me all services", "Show me all services")],
    };
  },
};

const treatmentSafety: Capability = {
  id: "provider.safety",
  hat: "client",
  describe: "Safety requirements for a provider's treatments",
  thinking: ({ entities }) => [`Reading ${possessive(providerWords(entities, "the provider"))} treatment safety notes…`],
  // Deliberately avoids words caught by MEDICAL_OR_DERMATOLOGY_RE (allergy,
  // skin condition, reaction, treatment-as-verb...) — those are intercepted
  // before routing and can never reach any capability.
  // NOTE: "treatment safety" is deliberately absent despite being the app's
  // own heading for this content — MEDICAL_OR_DERMATOLOGY_RE matches `treat`,
  // so the phrase is intercepted before routing and could never reach here.
  // Listing it would advertise coverage that doesn't exist.
  phrases: [
    "safety info", "safety requirements", "safety notes",
    "is it safe", "safe for pregnancy", "pregnancy safe", "pregnant",
    "expecting", "age limit", "minimum age", "how old do you have to be",
    "any restrictions", "restrictions", "contraindications",
    "anything i should know before", "who can't have",
    "who cant have", "am i able to have",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities, rawMessage }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // getProviderBySlug is has_gone_live + is_active gated.
    const full = provider.slug ? await getProviderBySlug(provider.slug) : null;
    if (!full) {
      return {
        text: `I couldn't pull up ${provider.displayName}'s services just now — their profile has the current details.`,
        suggestions: [
          navChip("profile", "View profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    const services = full.services ?? [];
    // Narrow to one service when the user named it, so "is the peel safe in
    // pregnancy" answers about the peel rather than listing everything.
    const wanted = entities.service?.value.specific?.toLowerCase();
    const scoped = wanted
      ? services.filter((s) => s.name?.toLowerCase().includes(wanted))
      : services;
    const pool = scoped.length > 0 ? scoped : services;

    // Did the user actually ask about pregnancy? Checked here as well as in
    // the notes builder, because it widens what counts as "has something to
    // say": a service the provider explicitly marked pregnancy-SAFE carries
    // no restriction, so it isn't "flagged" in the normal sense — but when
    // someone asks directly, that recorded answer is exactly what they want,
    // and dropping it to the generic empty state would bury it.
    const askedPregnancy = /\b(?:pregnan|expecting|breastfeed|nursing)/i.test(rawMessage);

    const flagged = pool.filter(
      (s) =>
        s.patch_test_required ||
        s.is_pregnancy_safe === false ||
        s.min_age != null ||
        (s.contraindications?.length ?? 0) > 0 ||
        (askedPregnancy && s.is_pregnancy_safe === true),
    );

    if (flagged.length === 0) {
      // NOT "it's safe" — an empty set means nothing was recorded. Saying
      // otherwise would turn missing data into a reassurance Becca has no
      // basis for.
      return {
        text:
          `${provider.displayName} hasn't recorded any safety requirements against ` +
          `${wanted ? `**${wanted}**` : "their services"}. ` +
          `That isn't the same as there being none — if you've got something specific in mind, ask them directly before booking.`,
        suggestions: [
          navChip("chat", `Ask ${provider.displayName}`, "ProviderChat", {
            providerId: provider.slug,
            ...(full.id ? { providerDbId: full.id } : {}),
            providerName: provider.displayName,
          }),
          navChip("profile", "View profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    // Wording below is copied from ProviderProfileScreen's Treatment Safety
    // block on purpose — see rule 1 above.
    const blocks = flagged
      .slice(0, 5)
      .map((s) => {
        const notes: string[] = [];
        if (s.patch_test_required) notes.push("Patch test required before this treatment");
        if (s.is_pregnancy_safe === false) notes.push("Not recommended during pregnancy");
        // PER-FIELD SILENCE (rule 2, one level down). `is_pregnancy_safe` is
        // an opt-in flag, so `undefined` means "never filled in" — NOT "safe".
        // Omitting it from an otherwise-populated, confident-looking block let
        // a user asking "is it safe when pregnant?" read the absence as a no.
        // That's reassurance-by-silence buried inside a positive answer, which
        // is worse than the all-empty case because no caveat attaches to it.
        // Only surfaced when they actually asked, so unrelated queries don't
        // get noise about a field nobody mentioned.
        else if (askedPregnancy && s.is_pregnancy_safe == null) {
          notes.push("Pregnancy suitability not recorded — check with them");
        }
        // Provider explicitly marked it suitable. Attributed to THEM, never
        // asserted by Becca — she has no basis to judge an individual case,
        // and a direct question deserves the recorded answer rather than a
        // silence the user would read as an implied "no".
        else if (askedPregnancy && s.is_pregnancy_safe === true) {
          notes.push(`${provider.displayName} has marked this suitable during pregnancy`);
        }
        if (s.min_age != null) notes.push(`Minimum age ${s.min_age}`);
        for (const c of (s.contraindications ?? []).slice(0, 3)) notes.push(c);
        return `- **${s.name}**\n${notes.map((n) => `  - ${n}`).join("\n")}`;
      })
      .join("\n");

    return {
      text:
        `## Treatment safety\n` +
        `${provider.displayName} has recorded requirements on ` +
        `**${flagged.length}** service${flagged.length !== 1 ? "s" : ""}:\n\n${blocks}` +
        (flagged.length > 5 ? `\n\n…and ${flagged.length - 5} more on their profile.` : "") +
        `\n\nThis is only what ${provider.displayName} has filled in — a blank isn't a "no". Anything health-related beyond it is a question for them or a professional.`,
      suggestions: [
        navChip("chat", `Ask ${provider.displayName}`, "ProviderChat", {
          providerId: provider.slug,
          ...(full.id ? { providerDbId: full.id } : {}),
          providerName: provider.displayName,
        }),
        askChip("consult", "Do I need a consultation?", `Do I need a consultation with ${provider.displayName}?`),
        navChip("profile", "View profile", "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
      ],
    };
  },
};

const providerLocation: Capability = {
  id: "provider.location",
  hat: "client",
  describe: "Where a provider is based or whether they travel",
  thinking: ({ entities }) => [`Checking where ${providerWords(entities, "the provider")} works…`],
  phrases: [
    "where are they", "where is the provider", "where is their salon", "their location",
    "their address", "where are you based", "where are they based", "do they travel",
    "mobile provider", "home visit", "home visits", "come to me",
    // Named forms. Every phrase above is pronoun-shaped, so "where is lola
    // studio" matched none of them and lost to the booking breakdown.
    "where is", "where's", "based", "travel", "travels", "mobile", "address", "located", "location",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    const [mobileProviders, locations] = await Promise.all([
      getMobileProviderDisplayNames([provider.displayName]),
      getProviderLocationsByDisplayNames([provider.displayName]),
    ]);

    if (mobileProviders.has(provider.displayName)) {
      return {
        text:
          `**${provider.displayName}** offers mobile appointments. ` +
          "Open their profile to check the services and booking details for your area.",
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    const location = locations[provider.displayName];
    if (!location) {
      return {
        text:
          `I couldn’t confirm **${provider.displayName}**’s listed area just now. ` +
          "Their profile has the most up-to-date location and contact details.",
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    return {
      text:
        `**${provider.displayName}** is listed in **${location.address}**. ` +
        "Your confirmed booking will show the location details available for that appointment.",
      suggestions: [
        navChip("profile", "View provider profile", "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
      ],
    };
  },
};

/**
 * Booking-specific location answer. This only reports the provider's public
 * listed area; the booking detail screen remains the authority for any exact
 * address that has been released under that appointment's privacy policy.
 */
const bookingLocation: Capability = {
  id: "booking.location",
  hat: "client",
  describe: "Where an upcoming appointment is",
  thinking: ["Finding that appointment…", "Checking where it is…"],
  phrases: [
    "where is my appointment", "where's my appointment", "where is my booking",
    "where's my booking", "where am i going", "how do i get there", "directions",
    "where is it", "where's it",
    "address for my", "the address for", "address of my",
  ],
  needs: [{ kind: "booking", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const booking = entities.booking!.value;
    const location = (await getProviderLocationsByDisplayNames([booking.providerName]))[
      booking.providerName
    ];

    if (!location) {
      return {
        text:
          `I couldn’t confirm the listed area for **${booking.serviceName}** with **${booking.providerName}**. ` +
          "Open the booking for the latest appointment details.",
        suggestions: [navChip("booking", "View booking", "BookingDetail", { bookingId: booking.id })],
      };
    }

    return {
      text:
        oneOf(
          `**${booking.providerName}** lists **${location.address}**.`,
          `You’re heading to **${location.address}**, where ${booking.providerName} is listed.`,
        ) + " Open your booking to see the location details available for this appointment.",
      card: {
        title: "WHERE",
        stamp: ticketStamp(booking.bookingDate),
        rows: [{ title: booking.providerName, detail: location.address }],
      },
      work: ["Found your booking", `Checked ${possessive(booking.providerName)} listed area`],
      layout: "cardFirst",
      suggestions: [navChip("booking", "View booking details", "BookingDetail", { bookingId: booking.id })],
    };
  },
};

const providerDeposit: Capability = {
  id: "provider.deposit",
  hat: "client",
  describe: "Whether a provider takes a deposit",
  thinking: ({ entities }) => [`Reading ${possessive(providerWords(entities, "the provider"))} deposit policy…`],
  phrases: [
    "deposit", "do they take a deposit", "deposit required", "pay a deposit",
    "how much is the deposit", "booking deposit", "pay upfront", "pay up front",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    const policy = (await getProviderDepositPoliciesByDisplayNames([provider.displayName]))[
      provider.displayName
    ];

    const work = [`Read ${possessive(provider.displayName)} deposit policy`];
    if (!policy) {
      return {
        text: `I couldn't check ${provider.displayName}'s deposit options right now. Their booking screen will show the current payment choices.`,
        suggestions: [navChip("profile", "View provider profile", "ProviderProfile", {
          providerId: provider.slug, source: "becca",
        })],
      };
    }
    if (!policy.depositAvailable) {
      return {
        text: oneOf(
          `**${provider.displayName}** doesn’t offer a deposit option in checkout.`,
          `There’s no deposit option with **${provider.displayName}** at checkout.`,
        ),
        headline: { value: "No", label: "deposit option at checkout" },
        work,
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    const amount = policy.depositType === "fixed"
      ? money(policy.depositAmount)
      : `${policy.depositAmount}%`;
    return {
      headline: { value: "Yes", label: `${amount} deposit` },
      work,
      text:
        oneOf(
          `**${provider.displayName}** offers a **${amount} deposit** at checkout.`,
          `You can pay a **${amount} deposit** with **${provider.displayName}** at checkout.`,
        ) +
        (policy.depositOnly
          ? " This deposit is required to secure the booking."
          : " You’ll see the available payment options before you confirm."),
      suggestions: [
        navChip("profile", "View provider profile", "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
        askChip("services", "What services do they offer?", `What services does ${provider.displayName} offer?`),
      ],
    };
  },
};

const providerBookingTiming: Capability = {
  id: "provider.booking_timing",
  hat: "client",
  describe: "How far ahead or how late a provider accepts bookings",
  thinking: ({ entities }) => [`Reading ${possessive(providerWords(entities, "the provider"))} booking rules…`, "Checking their notice and booking window…"],
  phrases: [
    "how late can i book", "how far ahead can i book", "booking window",
    "minimum notice", "last minute booking", "same day booking", "book ahead",
    "when can i book", "how soon can i book",
    "last minute", "how far ahead", "how far in advance", "same day",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;

    // Resolve to the real UUID first. A display-name match is fragile after
    // a business rename; never use another provider's booking rules.
    const providerDbId = await resolveProviderDbId(provider);
    if (!providerDbId) {
      return {
        text:
          `I couldn't pull up ${provider.displayName}'s booking window — their profile has the current rules.`,
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    const rules = await getProviderSchedulingConstraints(providerDbId);
    const notice = rules.minBookingNoticeHrs > 0
      ? `${rules.minBookingNoticeHrs} hours’ notice`
      : "no minimum notice";
    // Same horizon shapes as utils/bookingHorizon: a release day replaces the
    // rolling window, and a 0 window has no limit at all.
    const bookAhead = rules.scheduleReleaseDay != null
      ? `a month at a time — next month opens on the **${ordinalSuffix(rules.scheduleReleaseDay)} at ${releaseTimeLabel(rules.scheduleReleaseTime)}**`
      : rules.bookingWindowDays > 0
        ? `up to **${rules.bookingWindowDays} days**`
        : "**no limit**";

    return {
      text:
        `## Booking timing with ${provider.displayName}\n` +
        `- **Book ahead:** ${bookAhead}\n` +
        `- **Minimum notice:** **${notice}**\n\n` +
        "Availability still depends on open slots at the time you book.",
      suggestions: [
        askChip("free", "When are they free?", `When is ${provider.displayName} free?`),
        askChip("deposit", "Do they take a deposit?", `Does ${provider.displayName} take a deposit?`),
        navChip("profile", "View provider profile", "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
      ],
    };
  },
};

const providerAvailability: Capability = {
  id: "provider.next_available",
  hat: "client",
  describe: "When a specific provider is next available",
  thinking: ({ entities }) => [`Checking ${possessive(providerWords(entities, "the provider"))} diary…`, "Finding their next free slot…"],
  phrases: [
    "when are they free", "when is she free", "when is he free", "when are you free",
    "when is the next slot", "their next slot", "next available", "when can i see them",
    "when can i book them", "when is this provider free",
    // The provider's name sits mid-phrase: "when is Lola Studio next free?"
    "when is * free", "when is * next free", "when is * available",
    "when is * next available", "when can i see *", "when can i book in with *",
    // Named forms: "is lola studio free tomorrow", "lola studio availability".
    "free", "available", "availability", "next free",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    const providerDbId = await resolveProviderDbId(provider);
    if (!providerDbId) {
      return {
        text: `I couldn’t look **${provider.displayName}** up properly.`,
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ],
      };
    }

    const slot = await AvailabilityService.resolveNextAvailableSlot(providerDbId);
    if (!slot) {
      return {
        text: `I couldn’t find a bookable slot with **${provider.displayName}** in the next 60 days.`,
        suggestions: [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
          askChip("elsewhere", "Who else is free?", "Who's free this week?"),
        ],
      };
    }

    const day = relativeDayLabel(slot.date) ?? dayLabel(slot.date);
    return {
      text: oneOf(
        `**${provider.displayName}** is next available on **${dayLabel(slot.date)}** at **${formatTime12(slot.time)}**.`,
        `The soonest you can get in with **${provider.displayName}** is ${dayLabel(slot.date)}, ${formatTime12(slot.time)}.`,
        `**${provider.displayName}** has a slot ${dayLabel(slot.date)} at ${formatTime12(slot.time)}.`,
      ),
      headline: { value: day, label: `at ${formatTime12(slot.time)} with ${provider.displayName}` },
      work: [`Checked ${possessive(provider.displayName)} diary`, "Found their next free slot"],
      suggestions: [
        navChip("profile", `Book with ${provider.displayName}`, "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
        askChip("services", "View their services", `What services does ${provider.displayName} offer?`),
      ],
    };
  },
};

const myProviders: Capability = {
  id: "discover.saved",
  hat: "client",
  describe: "Who are my saved providers",
  thinking: ["Opening your saved providers…"],
  phrases: ["my providers", "saved providers", "bookmarked", "my usual", "my regulars", "favourites", "favorites", "have i saved", "i've saved", "ive saved", "my saved"],
  async run(): Promise<CapabilityResult> {
    const rows = await getBookmarkedProviders();
    if (rows.length === 0) {
      return {
        text: "You haven't saved any providers yet. Tap the bookmark on a profile to keep them here.",
        suggestions: [
          askChip("find", "Find someone", "Find me a provider"),
          askChip("browse", "What can I book?", "Browse all services"),
          askChip("top", "Who's top rated?", "Show me top rated providers"),
        ],
      };
    }
    return {
      text: oneOf(
        `You've saved **${rows.length} provider${rows.length !== 1 ? "s" : ""}**.`,
        `Here ${rows.length !== 1 ? "are" : "is"} your **${rows.length}** saved provider${rows.length !== 1 ? "s" : ""}.`,
        `Your saved list has **${rows.length}** in it.`,
      ),
      card: {
        title: "SAVED",
        meta: `${rows.length} provider${rows.length !== 1 ? "s" : ""}`,
        rows: rows.slice(0, 8).map(providerRow),
        ...(rows.length > 8 ? { footer: `Showing 8 of ${rows.length}` } : {}),
      },
      work: ["Opened your saved providers"],
      providers: rows.map(providerFromDb),
      suggestions: [
        askChip("free", "Who's free soon?", "Who's free this week?"),
        askChip("rebook", "Rebook my last one", "Rebook my last appointment"),
      ],
    };
  },
};

const waitlist: Capability = {
  id: "discover.waitlist",
  hat: "client",
  describe: "Am I on any waitlists",
  thinking: ["Checking your waitlists…"],
  // Phrased as a QUESTION about existing entries, never a bare "waitlist" —
  // that generic form also matches "put me on the waitlist", which is a
  // request to act (see action.waitlist) rather than a status check.
  phrases: [
    "my waitlists", "any waitlists", "am i on any waitlist", "am i on a waitlist",
    "am i waitlisted", "on the waiting list", "what waitlists", "on the list",
    "cancellation list", "waitlists",
  ],
  async run({ userId }): Promise<CapabilityResult> {
    if (!userId) return { text: "I couldn't check your waitlists — try signing in again." };
    // A place whose hold ended ('expired') isn't a waitlist they're on.
    const entries = (await getMyWaitlist()).filter(place => place.status === "waiting" || place.status === "notified");
    const held = entries.filter(place => place.status === "notified").length;
    if (entries.length === 0) {
      return {
        text: "You're not on any waitlists right now.",
        suggestions: [
          askChip("free", "Who's free soon?", "Who's free this week?"),
          askChip("find", "Find someone", "Find me a provider"),
        ],
      };
    }
    return {
      text: held > 0
        ? `A slot is **held for you** right now. Confirm and pay for it in Bookings before its ${WAITLIST_HOLD_MINUTES} minutes run out.`
        : `You're on **${entries.length} waitlist${entries.length !== 1 ? "s" : ""}**. If a slot that suits you is offered to you, it's held for ${WAITLIST_HOLD_MINUTES} minutes.`,
      suggestions: [
        navChip("bookings", "Open Bookings", "Bookings"),
        askChip("free", "Anyone free sooner?", "Who's free this week?"),
      ],
    };
  },
};

const browse: Capability = {
  id: "discover.browse",
  hat: "client",
  describe: "What services are available",
  thinking: ["Gathering the service categories…"],
  phrases: [
    "all services", "what services", "browse", "explore", "what can i book",
    "what do you offer", "show me all services", "everything", "categories",
    "what's available", "whats available", "what treatments", "options",
  ],
  async run(): Promise<CapabilityResult> {
    return {
      text: "Here's what you can book:",
      suggestions: [
        chip("nails", "Nails", "Find nails"),
        chip("hair", "Hair", "Find hair"),
        chip("lashes", "Lashes", "Find lashes"),
        chip("brows", "Brows", "Find brows"),
        chip("mua", "Makeup", "Find makeup"),
        chip("aesthetics", "Aesthetics", "Find aesthetics"),
      ],
    };
  },
};

// ==================== NOTIFICATIONS & MESSAGES ====================

const notifications: Capability = {
  id: "inbox.notifications",
  hat: "client",
  describe: "Have I missed anything / any updates",
  thinking: ["Checking your notifications…", "Sorting the latest updates…"],
  phrases: [
    "notifications", "any updates", "have i missed", "anything new",
    "anything i've missed", "anything ive missed",
    "what's happened", "whats happened", "alerts", "what did i miss",
    "anything i should know", "any news", "catch me up", "what's new",
    "whats new", "unread", "any alerts",
  ],
  async run(): Promise<CapabilityResult> {
    const rows = await getMyNotifications("client");
    const unread = rows.filter((n) => !n.is_read);
    if (unread.length === 0) {
      return {
        text: `Nothing new — you're all caught up.`,
        suggestions: [askChip("next", "What's my next appointment?", "When's my next appointment?")],
      };
    }
    const u = unread.length;
    return {
      text: oneOf(
        `You've got ${u} unread update${u !== 1 ? "s" : ""}.`,
        `${u} new update${u !== 1 ? "s" : ""} since you last looked.`,
        `Here’s what you’ve missed: ${u} update${u !== 1 ? "s" : ""}.`,
      ),
      card: {
        title: "UNREAD",
        meta: `${u} new`,
        rows: unread.slice(0, 5).map((n) => ({ title: n.title, detail: n.message })),
        ...(u > 5 ? { footer: `${u - 5} more in Notifications` } : {}),
      },
      work: ["Checked your notifications"],
      suggestions: [
        ...unread
          .filter((notification) => !!notification.booking_id)
          .slice(0, 4)
          .map((notification) =>
            navChip(
              `booking-${notification.id}`,
              `View booking: ${notification.title}`,
              "BookingDetail",
              { bookingId: notification.booking_id! },
            ),
          ),
        navChip("notifs", "Open all notifications", "Notifications"),
      ],
    };
  },
};

const messages: Capability = {
  id: "inbox.messages",
  hat: "client",
  describe: "Any messages from my providers",
  thinking: ["Checking your messages…"],
  phrases: [
    "my messages", "messages", "any replies", "has anyone replied", "my inbox",
    "any messages", "unread messages", "did they reply", "have they replied",
    "heard back", "any word from", "check my messages", "dm", "chats",
    // "did lola studio reply" names a provider, which also resolves the booking;
    // the reply is still an inbox question.
    "reply", "replied", "messaged me", "anyone messaged",
  ],
  async run(): Promise<CapabilityResult> {
    const convos = await getUserConversations();
    const unread = convos.filter((c) => (c.unread_count_user ?? 0) > 0);
    if (convos.length === 0) {
      return { text: `You haven't messaged any providers yet.` };
    }
    if (unread.length === 0) {
      return {
        text: `No unread messages — you've got ${convos.length} conversation${convos.length !== 1 ? "s" : ""} on the go.`,
      };
    }
    const names = unread
      .map((c) => c.provider?.display_name)
      .filter((n): n is string => !!n);
    const from = names.length > 0 ? ` from ${names.slice(0, 3).join(", ")}` : "";
    return {
      text: oneOf(
        `You've got ${unread.length} unread message${unread.length !== 1 ? "s" : ""}${from}.`,
        `New message${unread.length !== 1 ? "s" : ""} waiting for you${from}.`,
      ),
      headline: { value: String(unread.length), label: `unread message${unread.length !== 1 ? "s" : ""}` },
      ...(names.length > 0
        ? {
          card: {
            title: "WAITING ON YOU",
            rows: unread.slice(0, 5).flatMap((c) =>
              c.provider ? [{ title: c.provider.display_name, tag: `${c.unread_count_user} new` }] : []),
          },
        }
        : {}),
      work: [`Checked your ${convos.length} conversation${convos.length !== 1 ? "s" : ""}`],
      suggestions: unread
        .slice(0, 5)
        .flatMap((conversation) => {
          const provider = conversation.provider;
          if (!provider) return [];
          return [
            navChip(`chat-${conversation.id}`, `Reply to ${provider.display_name}`, "ProviderChat", {
              providerId: provider.slug,
              providerDbId: provider.id,
              providerName: provider.display_name,
            }),
          ];
        }),
    };
  },
};

// ==================== INSPIRATION / DISCOVERY ====================

const inspiration: Capability = {
  id: "discover.inspiration",
  hat: "client",
  describe: "Show me looks / inspiration / examples of work",
  thinking: ({ entities }) => [`Searching ${serviceWords(entities, "beauty")} looks…`, "Picking out examples of work…"],
  // Longer, more specific phrases than discover.find's generic "show me" —
  // the matcher scores by matched-phrase length, so "show me nail ideas"
  // has to be beatable only by an equally specific inspiration phrase.
  phrases: [
    "inspiration", "inspo", "show me looks", "show me some looks",
    "examples", "ideas", "show me ideas", "some ideas", "design ideas",
    "portfolio", "their work", "photos", "pictures", "gallery",
    "soft glam", "glam look", "makeup look", "bridal look",
    "what does it look like", "see their work",
  ],
  // Optional, not required: "show me some inspiration" is a valid ask with no
  // service named. Declaring it at all is what matters — without it this
  // capability earns no entity score, and discover.find's required-service
  // bonus (+0.3) beats it outright whenever a service IS named, which is
  // exactly the case where inspiration is most likely what was meant.
  needs: [{ kind: "service", required: false }],
  async run({ entities, rawMessage }): Promise<CapabilityResult> {
    // A generic ask ("show me some inspiration") must NOT inherit the service
    // from an earlier turn. carryForward fills gaps from the previous
    // message, so tapping the generic "Show me some looks" chip after talking
    // about makeup silently searched for natural makeup and then reported
    // "I couldn't find any natural makeup work" — an answer to a question the
    // user never asked. When the message itself names nothing, search
    // everything.
    const namesService = !!rawMessage.match(
      /\b(?:nail|nails|hair|lash|lashes|brow|brows|makeup|mua|glam|facial|skin|wax|tan|massage|barber|beard|braid|balayage|manicure|pedicure|gel|acrylic|bridal|lamination|microblading)\w*\b/i,
    );
    const category = namesService ? entities.service?.value.category : undefined;
    const specific = namesService ? entities.service?.value.specific : undefined;
    const audience = namesService ? entities.service?.value.audience : undefined;
    // Style phrases are search terms, not service categories. Keep them intact
    // so "show me soft glam" searches for soft-glam work rather than falling
    // back to an unrelated all-category gallery.
    const styleQuery = rawMessage.match(/\b(?:soft glam|glam look|makeup look|bridal look)\b/i)?.[0];
    const term = styleQuery ?? specific;

    // TWO sources, because portfolio alone silently misses most of the app's
    // images. `portfolio_items` is provider-uploaded gallery work;
    // `service_images` are the photos attached to a bookable service, and
    // Explore's feed mixes both. Becca previously read portfolio only, so a
    // category whose photos live on services (makeup, for one) returned
    // "I couldn't find any work to show you" while Explore displayed plenty.
    //
    // searchPortfolio is also a literal caption/tag match, and captions are
    // frequently empty — so a text search alone can return nothing even when
    // matching images exist. Service NAMES are reliably populated, which is
    // what makes the service-image side able to match a style term at all.
    const [portfolioResult, serviceResult] = await Promise.allSettled([
      term ? searchPortfolio(term) : getPortfolioItems(category),
      getDiscoverServices(category, 40, audience),
    ]);

    const portfolioItems = portfolioResult.status === "fulfilled" ? portfolioResult.value : [];
    const discoverServices = serviceResult.status === "fulfilled" ? serviceResult.value : [];

    // When the user named a style, keep only services whose name/description
    // actually mentions it. Without this "soft glam" would return the whole
    // category feed and quietly pretend it had matched.
    //
    // A look ("show me wispy lashes") is written on a service as its own word
    // ("Wispy Hybrid Set"), not as the look's full name, so its menu words
    // count too.
    const needles = [
      ...(term ? [term.toLowerCase()] : []),
      ...(!styleQuery && category && specific ? lookMenuWords(category, specific) : []),
    ];
    const matchedServices = needles.length > 0
      ? discoverServices.filter((svc) =>
          needles.some(
            (n) => svc.name?.toLowerCase().includes(n) || svc.description?.toLowerCase().includes(n),
          ),
        )
      : discoverServices;

    // Flatten service images into the same shape as portfolio items so both
    // sources render through one path.
    type Shot = {
      id: string;
      imageUrl: string;
      caption?: string;
      /** Present for service images: the bookable service this photo is of. */
      serviceName?: string;
      servicePrice?: number;
      provider: { id: string; slug: string; display_name: string; service_category: string; logo_url: string | null };
    };
    const shots: Shot[] = [
      ...portfolioItems
        .filter((item) => !!item.image_url && !!item.provider)
        .map((item) => ({
          id: item.id,
          imageUrl: item.image_url,
          ...(item.caption ? { caption: item.caption } : {}),
          provider: item.provider!,
        })),
      ...matchedServices.flatMap((svc) => {
        const first = [...(svc.service_images ?? [])].sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
        )[0];
        if (!first?.url || !svc.provider) return [];
        return [{
          id: `svc-${svc.id}`,
          imageUrl: first.url,
          caption: svc.name,
          serviceName: svc.name,
          ...(typeof svc.price === "number" ? { servicePrice: svc.price } : {}),
          provider: svc.provider,
        }];
      }),
    ];

    const label = styleQuery ?? specific ?? (category ? CATEGORY_LABELS[category] : undefined);

    if (shots.length === 0) {
      // Only claim "nothing to show" when BOTH sources came back empty, and
      // say what was actually searched so it doesn't read as a flat no.
      return {
        text:
          `I couldn't find any ${label ?? ""} work to show you yet.`.replace(/\s+/g, " ") +
          (label ? ` Explore has the full gallery — it's worth a look for ${label}.` : ""),
        suggestions: [
          navChip("explore", "Browse Explore", "Explore"),
          ...(label ? [askChip("providers", `Find ${label} providers`, `Find ${label}`)] : []),
        ],
      };
    }

    // Keep `items` as the downstream name so the rest of this capability is
    // unchanged, and dedupe by image so a photo present in both sources
    // doesn't render twice.
    const items = [...new Map(shots.map((shot) => [shot.imageUrl, shot])).values()];

    // De-duplicate: one provider often has several portfolio items, and the
    // cards should show distinct people rather than the same name repeated.
    const unique = [
      ...new Map(
        items
          .map((i) => i.provider)
          .filter((p): p is NonNullable<typeof p> => !!p)
          .map((p) => [p.id, p]),
      ).values(),
    ];

    const shown = Math.min(items.length, 8);
    const shownItems = items.slice(0, shown);

    // Name what's actually on screen rather than counting it. "1 look from 1
    // provider" is technically true and tells the user nothing — who made it,
    // what it is, and what it costs are the things they'd act on.
    const named = shownItems.filter((item) => !!item.serviceName);
    const detailLines = [
      ...new Map(
        named.map((item) => [
          `${item.provider.display_name}|${item.serviceName}`,
          `- **${item.serviceName}** — ${item.provider.display_name}` +
            (item.servicePrice != null ? ` · **${money(item.servicePrice)}**` : ""),
        ]),
      ).values(),
    ].slice(0, 5);

    const heading = label
      ? `${label[0]!.toUpperCase()}${label.slice(1)}`
      : "Inspiration";

    // One result deserves a sentence, not a tally.
    const lead =
      shown === 1 && shownItems[0]
        ? `**${shownItems[0].provider.display_name}** has ` +
          (shownItems[0].serviceName ? `**${shownItems[0].serviceName}**` : "work") +
          (shownItems[0].servicePrice != null ? ` at **${money(shownItems[0].servicePrice)}**` : "") +
          "."
        : `**${shown}** look${shown !== 1 ? "s" : ""} from **${unique.length}** provider${unique.length !== 1 ? "s" : ""}` +
          (items.length > shown ? `, out of ${items.length} I found` : "") +
          ".";

    return {
      text:
        `## ${heading}\n${lead}` +
        (detailLines.length > 0 && shown > 1 ? `\n\n${detailLines.join("\n")}` : "") +
        "\n\nTap a photo to see it full size.",
      providers: unique.slice(0, 12).map((p) => ({
        id: p.slug,
        name: p.display_name,
        service: p.service_category,
        logo: p.logo_url ? { uri: p.logo_url } : null,
      })),
      inspiration: shownItems.map((item) => ({
        id: item.id,
        imageUrl: item.imageUrl,
        ...(item.caption ? { caption: item.caption } : {}),
        providerName: item.provider.display_name,
        providerSlug: item.provider.slug,
        // Say what the photo IS when it's a real bookable service, rather
        // than the same generic moodboard line on every card.
        whyItFits: item.serviceName
          ? `${item.serviceName}${item.servicePrice != null ? ` · ${money(item.servicePrice)}` : ""}`
          : label
            ? `A ${label.toLowerCase()} reference`
            : "A fresh reference for your moodboard",
      })),
      suggestions: [
        // Book what they're looking at, when there's exactly one provider.
        ...(unique.length === 1 && unique[0]
          ? [navChip("book", `See ${unique[0].display_name}`, "ProviderProfile", {
              providerId: unique[0].slug,
              source: "becca",
            })]
          : []),
        ...(label
          ? [askChip("who", `Who does ${label}?`, `Find ${label}`)]
          : []),
        navChip("explore", "Open Explore", "Explore"),
      ],
    };
  },
};

/**
 * Live offers across the marketplace.
 *
 * Distinct from `discover.promocode`, which validates ONE code against ONE
 * provider and requires a resolved provider. This is the open-ended "is
 * anything on offer?" question, which had no capability at all — promotions
 * were completely invisible to Becca despite being a real, live feature.
 */
const offers: Capability = {
  id: "discover.offers",
  hat: "client",
  describe: "What offers or deals are on right now",
  thinking: ({ entities }) => entities.service
    ? ["Checking what offers are on…", `Narrowing to ${serviceWords(entities, "services")}…`]
    : ["Checking what offers are on…"],
  // Note the bare "deals"/"offers"/"discounts" entries alongside the "any X"
  // forms: phrase matching is contiguous, so "any nail deals" does NOT match
  // "any deals" — the service word sits between them. The single-word entries
  // are what make a message with a category in the middle still resolve.
  phrases: [
    "any offers", "any deals", "any discounts", "any promotions",
    "offers", "deals", "discounts", "promotions", "promos",
    "what offers", "what deals", "offers on", "deals on",
    "whats on offer", "what's on offer", "anything on sale", "sales on",
    "special offers", "any bargains", "cheap deals", "money off",
    "anything discounted", "current offers", "discounted",
    // Plural codes. discover.promocode owns checking ONE code at a provider.
    "promo codes", "discount codes", "voucher codes", "any codes",
  ],
  // Optional: "any nail deals?" narrows by category, a bare "any offers?"
  // shows everything.
  needs: [{ kind: "service", required: false }],
  async run({ entities }): Promise<CapabilityResult> {
    const category = entities.service?.value.category;
    const label = category ? CATEGORY_LABELS[category] ?? category.toLowerCase() : undefined;

    // getActivePromotions gates on providers.has_gone_live AND is_active, and
    // filters to promotions that haven't expired — so this never surfaces an
    // unpublished provider or a dead offer.
    const rows = await getActivePromotions(category);

    if (rows.length === 0) {
      return {
        text: label
          ? `No ${label} offers running right now. They come and go, so it's worth checking back.`
          : "No offers running right now. They come and go, so it's worth checking back.",
        suggestions: [
          ...(label ? [askChip("all-offers", "Any other offers?", "Any offers on?")] : []),
          askChip("top", "Who's best rated?", "Who are the best rated providers?"),
          navChip("explore", "Browse Explore", "Explore"),
        ],
      };
    }

    // discount_text is the provider's own wording and is the most accurate
    // thing to show. Fall back to the structured fields only when they
    // haven't written one.
    const offerValue = (promo: (typeof rows)[number]) =>
      promo.discount_text ??
      (promo.discount_percent != null
        ? `${promo.discount_percent}% off`
        : promo.discount_amount != null
          ? `${money(promo.discount_amount)} off`
          : undefined);
    const n = rows.length;
    const offerProvider = (promo: (typeof rows)[number]) =>
      promo.providers?.slug
        ? providerFromDb({
          slug: promo.providers.slug,
          display_name: promo.providers.display_name ?? "Provider",
          service_category: promo.service_category ?? "OTHER",
          logo_url: promo.providers.logo_url,
        } as Parameters<typeof providerFromDb>[0])
        : undefined;

    return {
      text: label
        ? oneOf(
          `**${n}** offer${n !== 1 ? "s" : ""} on ${label} right now.`,
          `There ${n !== 1 ? "are" : "is"} **${n}** deal${n !== 1 ? "s" : ""} on ${label} at the moment.`,
        )
        : oneOf(
          `**${n}** offer${n !== 1 ? "s" : ""} running right now.`,
          `There ${n !== 1 ? "are" : "is"} **${n}** deal${n !== 1 ? "s" : ""} on at the moment.`,
          `Here’s what’s on offer: **${n}** in total.`,
        ),
      card: {
        title: label ? `${label.toUpperCase()} OFFERS` : "OFFERS ON NOW",
        meta: `${n} running`,
        rows: rows.slice(0, 6).map((promo) => {
          const value = offerValue(promo);
          const provider = offerProvider(promo);
          return {
            title: promo.providers?.display_name ?? "A provider",
            detail: promo.promo_code ? `${promo.title} · Code ${promo.promo_code}` : promo.title,
            ...(value ? { tag: value } : {}),
            ...(provider ? { provider } : {}),
          };
        }),
        ...(n > 6 ? { footer: `Showing 6 of ${n}` } : {}),
      },
      work: [label ? `Checked the ${label} offers running now` : "Checked the offers running now"],
      // Provider cards so the offers are tappable through to a real profile,
      // deduped since one provider can run several promotions at once. Built
      // via providerFromDb so the card shape stays consistent with every
      // other capability rather than hand-rolling a fourth mapper.
      providers: [
        ...new Map(
          rows
            .filter((promo) => !!promo.providers?.slug)
            .map((promo) => [
              promo.providers!.slug!,
              providerFromDb({
                slug: promo.providers!.slug!,
                display_name: promo.providers!.display_name ?? "Provider",
                service_category: promo.service_category ?? "OTHER",
                logo_url: promo.providers!.logo_url,
              } as Parameters<typeof providerFromDb>[0]),
            ]),
        ).values(),
      ].slice(0, 12),
      suggestions: [
        navChip("explore", "Browse Explore", "Explore"),
        askChip("top", "Who's best rated?", "Who are the best rated providers?"),
      ],
    };
  },
};

const topRated: Capability = {
  id: "discover.top",
  hat: "client",
  describe: "Who's best rated, newest or trending",
  thinking: ({ entities }) => [`Comparing ${serviceWords(entities, "provider")} ratings…`, "Ranking the providers…"],
  phrases: [
    "best rated", "top rated", "highest rated", "best providers", "who's the best",
    "whos the best", "the best", "any good", "new providers", "newest",
    "just joined", "trending", "popular", "well reviewed", "good reviews",
    // Ranking words as people type them around a service: "best brows in
    // london", "top lash techs", "a good nail tech", "best reviewed". Without
    // these the message matched only on its service and got a price list.
    "best", "best reviewed", "highly rated", "highly reviewed", "a good",
    "really good", "five star", "5 star", "top 3", "top 5", "top 10",
    "top techs", "top artists", "top salons", "top stylists", "top hairdressers",
    "top barbers", "top * techs", "top * tech", "top * artists", "top * artist",
    "top * providers", "top * salons", "top * stylists",
    // "Who's new" the same way — never a bare "new" (see NEW_ASK_RE).
    "anyone new", "anybody new", "someone new", "who's new", "whos new",
    "who is new", "recently joined", "newly joined", "new on here",
    "new to cerviced", "new techs", "new artists", "new salons", "new stylists",
    "new hairdressers", "new barbers", "new * techs", "new * tech",
    "new * artists", "new * artist", "new * providers", "new * salons",
  ],
  // "Best price", "the best way to look after my lashes", "is it a good
  // idea" share the words but aren't asking who is best.
  excludeWhen: /\b(?:best|good)\s+(?:price|prices|deal|deals|value|way|ways|time|times|idea|ideas)\b/i,
  // "who's top rated in lashes" names the list as well as the ranking.
  // discover.find hands every rating question over to this capability, so if
  // the service isn't read HERE it is silently dropped and the client gets
  // the best rated across everything instead.
  needs: [{ kind: "service", required: false }],
  async run({ rawMessage, verbatimMessage, clientArea, entities }): Promise<CapabilityResult> {
    const wantsNew = NEW_ASK_RE.test(rawMessage);
    const service = entities.service?.value;
    const category = service?.category;
    const inService = category ? ` for ${categoryWords(category)}` : "";
    const wantsNearby = NEAR_ME_RE.test(rawMessage);

    // "best lash techs in Ealing" ranks the people in Ealing. A place narrows
    // the list, so it reads past the usual 12 first, and reads the listings
    // in case nobody on CERVICED is there at all.
    const ask = verbatimMessage ?? rawMessage;
    const namesPlace = !wantsNearby && askedPlacePhrase(ask) != null;
    const limit = namesPlace ? 50 : 12;
    const listingNeedles = namesPlace && service?.specific ? menuNeedles(service.category, service.specific) : [];
    const [ranked, listingRows, listingMenuIds] = await Promise.all([
      wantsNew ? getNewProviders(limit, category) : getTopRatedProviders(limit, category),
      namesPlace ? readListings(category) : Promise.resolve([] as DirectoryListingRow[]),
      listingNeedles.length > 0 ? readListingMenuMatches(listingNeedles) : Promise.resolve(new Set<string>()),
    ]);
    const place = namesPlace
      ? placeInAskOrLocations(ask, [...ranked.map((p) => p.location_text), ...listingRows.map((l) => l.location_text)])
      : null;
    if (place) return rankedInPlace({ ranked, listingRows, listingMenuIds, place, wantsNew, service, inService });
    let rows = ranked;

    // "see who is near me top rated" is one question with two clauses, and
    // rating is the one that decides WHICH list. Distance then reorders it —
    // so the answer is the top-rated people, nearest first, rather than
    // silently dropping half of what was asked for.
    let proximityNote = "";
    if (wantsNearby && rows.length > 0) {
      const nearest = await sortByProximity(rows, clientArea);
      rows = nearest.providers;
      proximityNote = `\n\n${nearest.note}`;
    }

    if (rows.length > 0) {
      return {
        text:
          (wantsNew
            ? oneOf(
              `**${rows.length}** provider${rows.length !== 1 ? "s" : ""}${inService} recently joined:`,
              `Fresh faces${inService}: **${rows.length}** new provider${rows.length !== 1 ? "s" : ""}.`,
            )
            : oneOf(
              `Here are the top-rated providers${inService} right now:`,
              `These are the best reviewed${inService} on CERVICED at the moment:`,
              `The highest rated${inService} right now:`,
            )) + proximityNote,
        card: {
          title: wantsNew ? "JUST JOINED" : "TOP RATED",
          meta: `${rows.length} provider${rows.length !== 1 ? "s" : ""}`,
          rows: rows.slice(0, 8).map(providerRow),
        },
        work: [wantsNew ? `Found who joined most recently${inService}` : `Ranked providers${inService} by their reviews`],
        providers: rows.map(providerFromDb),
        suggestions: [
          askChip("free", "Who's free this week?", "Who's free this week?"),
          askChip("offers", "Any offers on?", "Any offers on?"),
          ...(wantsNearby ? [] : [askChip("near", "Who's nearest?", "Which providers are near me?")]),
        ],
      };
    }

    // getTopRatedProviders requires 3+ reviews AND a 4.0+ rating — a sensible
    // bar for a mature marketplace, but on a young one it excludes everyone,
    // including a genuinely 5-star provider with a single review. Returning
    // "I couldn't find any to show right now" then reads as "there are no good
    // providers", which is both discouraging and false.
    //
    // Fall back to showing who IS here, and say plainly why ratings aren't
    // the sort — rather than dead-ending on an empty, chipless reply.
    if (!wantsNew && category) {
      // Same honesty as below, kept to the service that was asked about —
      // falling back to everyone would drop "lashes" all over again.
      const inCategory = await getProviders(category);
      if (inCategory.length > 0) {
        return {
          text:
            `No one${inService} has built up enough reviews yet for a top-rated list — it takes a few before that means anything.\n\n` +
            `Here ${inCategory.length !== 1 ? "are" : "is"} who's on CERVICED${inService}:`,
          providers: inCategory.slice(0, 12).map(providerFromDb),
          suggestions: [
            askChip("free", "Who's free this week?", "Who's free this week?"),
            askChip("top", "Top rated overall", "Who are the best rated providers?"),
          ],
        };
      }
      return {
        text: `There isn't anyone${inService} on CERVICED yet.`,
        suggestions: [
          askChip("top", "Top rated overall", "Who are the best rated providers?"),
          navChip("explore", "Browse Explore", "Explore"),
        ],
      };
    }

    if (!wantsNew) {
      const anyone = await getProviders();
      if (anyone.length > 0) {
        // Offer a way to narrow rather than dumping everyone. "Best rated" with
        // no category is a vague ask, and the useful reply is "in what?" —
        // built from the categories that actually have providers, so every
        // option leads somewhere real rather than to an empty result.
        const categories = [
          ...new Set(anyone.map((p) => p.service_category).filter(Boolean)),
        ].slice(0, 4);

        return {
          text:
            "No one's built up enough reviews yet for a top-rated list — it takes a few before that means anything.\n\n" +
            `There ${anyone.length !== 1 ? "are" : "is"} **${anyone.length}** provider${anyone.length !== 1 ? "s" : ""} on CERVICED. ` +
            (categories.length > 1
              ? "Narrow it down and I can be more useful:"
              : "Here's who's here:"),
          providers: anyone.slice(0, 12).map(providerFromDb),
          suggestions: [
            ...categories.map((cat) => {
              const catLabel = CATEGORY_LABELS[cat] ?? cat.toLowerCase();
              return askChip(`cat-${cat}`, catLabel[0]!.toUpperCase() + catLabel.slice(1), `Find ${catLabel}`);
            }),
            askChip("free", "Who's free this week?", "Who's free this week?"),
          ],
        };
      }
    }

    return {
      text: wantsNew
        ? `No one${inService} has joined recently — but there are still providers to browse.`
        : "I couldn't find anyone to show right now.",
      suggestions: [
        askChip("browse", "Show me everything", "Show me all services"),
        navChip("explore", "Browse Explore", "Explore"),
      ],
    };
  },
};

/**
 * discover.top for a place: the best rated (or newest) there; failing that,
 * who is there at all; failing that, the businesses there not on CERVICED
 * yet, or the closest. Listings are never ranked: they have no reviews here.
 */
async function rankedInPlace(args: {
  ranked: PublicProviderSummary[];
  listingRows: DirectoryListingRow[];
  /** Listings with the treatment asked about on their menu. */
  listingMenuIds: ReadonlySet<string>;
  place: AskPlace;
  wantsNew: boolean;
  service: ServiceRef | undefined;
  inService: string;
}): Promise<CapabilityResult> {
  const { ranked, listingRows, listingMenuIds, place, wantsNew, service, inService } = args;
  const label = service ? service.specific ?? categoryWords(service.category) : null;
  const where = `in ${place.label}`;
  const title = wantsNew ? "JUST JOINED" : "TOP RATED";
  const suggestions = [
    askChip("free", `Who's free ${where}?`, service ? `Which ${label} providers are free this week ${where}?` : `Who's free this week ${where}?`),
    askChip("all", service ? `All ${label} ${where}` : `Everyone ${where}`, `Find ${label ?? "beauty"} ${where}`),
  ];
  const card = (rows: PublicProviderSummary[], narrowing: PlaceNarrowing<PublicProviderSummary>, meta: string) => ({
    title,
    meta,
    rows: rows.slice(0, 8).map((p) => ({
      ...providerRow(p),
      detail: placedDetail(providerRow(p).detail, p.slug, place, narrowing),
    })),
  });
  const count = (n: number) => `${n} provider${n !== 1 ? "s" : ""}`;

  const top = await narrowToPlace(ranked, place);
  if (!top.nobodyThere) {
    const n = top.rows.length;
    return {
      text: wantsNew
        ? `**${n}** provider${n !== 1 ? "s" : ""}${inService} ${where} recently joined:`
        : oneOf(
          `Here are the top-rated providers${inService} ${where} right now:`,
          `These are the best reviewed${inService} ${where} on CERVICED at the moment:`,
          `The highest rated${inService} ${where} right now:`,
        ),
      card: card(top.rows, top, `${count(n)} ${where}`),
      work: [
        wantsNew ? `Found who joined most recently${inService}` : `Ranked providers${inService} by their reviews`,
        placeWork(place, top),
      ],
      providers: top.rows.map(providerFromDb),
      suggestions,
    };
  }

  // Nobody ranked there. Who IS there, reviews or not: a young marketplace's
  // top-rated bar (3+ reviews, 4.0+) leaves most people off it.
  const everyone = await getProviders(service?.category);
  const there = await narrowToPlace(everyone, place);
  if (!there.nobodyThere) {
    const n = there.rows.length;
    return {
      text:
        (wantsNew
          ? `No one${inService} ${where} has joined recently.`
          : `No one${inService} ${where} has built up enough reviews yet for a top-rated list.`) +
        " Here's who's on CERVICED there:",
      card: { ...card(there.rows, there, `${count(n)} ${where}`), title: (label ?? "beauty").toUpperCase() },
      work: [placeWork(place, there)],
      providers: there.rows.slice(0, 12).map(providerFromDb),
      suggestions,
    };
  }

  const listings = listingsFor(listingRows, {
    ...(service?.specific ? { needles: menuNeedles(service.category, service.specific), menuIds: listingMenuIds } : {}),
    place,
  });
  const anywhere = askChip(
    "anywhere",
    wantsNew ? "Who's new anywhere?" : "Top rated anywhere",
    wantsNew
      ? `Anyone new${service ? ` doing ${label}` : ""}?`
      : `Who are the best rated${service ? ` ${label}` : ""} providers?`,
  );
  if (listings.length > 0) {
    return listingsOnlyReply({
      label,
      where,
      listings,
      ...(wantsNew ? {} : { cantSee: (them: string) => `see reviews for ${them}` }),
      work: [placeWork(place, there)],
      suggestions: [anywhere, askChip("browse", "Browse everything", "Show me all services")],
    });
  }
  if (there.sortedByDistance) {
    return {
      text: `${nobodyOnCerviced(label, where)} These are the closest, nearest first.`,
      card: { ...card(there.rows, there, `Closest to ${place.label}`), title: (label ?? "beauty").toUpperCase() },
      work: [placeWork(place, there)],
      providers: there.rows.slice(0, 12).map(providerFromDb),
      suggestions: [anywhere],
    };
  }
  return {
    text: nobodyOnCerviced(label, where),
    work: [placeWork(place, there)],
    suggestions: [anywhere, askChip("browse", "Browse everything", "Show me all services")],
  };
}

/**
 * "who's near me" with nothing else attached.
 *
 * `discover.find` already handles a location clause, but it REQUIRES a
 * service — so a bare proximity question scored against it only to be turned
 * back with "which service?", when "everyone close to you" is a perfectly
 * answerable question and the more useful reply. Naming a service or a
 * rating outranks this capability on phrase length, which is what keeps
 * "nail techs near me" and "near me top rated" on their own capabilities.
 */
const nearbyProviders: Capability = {
  id: "discover.nearby",
  hat: "client",
  describe: "Which providers are closest to me",
  thinking: ["Finding where you are…", "Sorting providers by distance…"],
  phrases: [
    "near me", "nearby", "closest", "close to me", "close by", "around me",
    "in my area", "my area", "local to me", "who's near", "whos near",
    "who is near", "near my", "in my city", "walking distance",
  ],
  // "see who is near me top rated" is one question with two clauses. The
  // ranking decides WHICH list; distance only reorders it — and `discover.top`
  // applies that reordering itself. Without this veto, "who is near" (11
  // chars) simply outscored "top rated" (9) and the rating clause was
  // silently dropped. A veto, not a score tweak: the two capabilities are not
  // close rivals here, one of them is plainly wrong for the sentence.
  excludeWhen:
    /\b(?:top[\s-]?rated|best[\s-]?rated|highest[\s-]?rated|best|well[\s-]?reviewed|good reviews|trending|popular|newest|new providers|just joined)\b/i,
  async run({ clientArea }): Promise<CapabilityResult> {
    const rows = await getProviders();
    if (rows.length === 0) {
      return {
        text: "There aren't any providers to show yet.",
        suggestions: [navChip("explore", "Browse Explore", "Explore")],
      };
    }

    const nearest = await sortByProximity(rows, clientArea);

    // Location refused or unknown: say so instead of presenting the default
    // rating order as "nearest", which is the one thing this answer must
    // never do. The list is still worth showing — it just isn't a distance
    // ranking, and the reply doesn't pretend it is.
    if (!nearest.ranked) {
      return {
        text: `${nearest.note}\n\nHere's who's on CERVICED in the meantime:`,
        providers: nearest.providers.slice(0, 12).map(providerFromDb),
        // No "set my city" chip: that control lives in Home's location modal,
        // which is not a destination Becca's navigation contract can reach
        // (see CLIENT_BECCA_SCREENS). A chip that resolves to nothing is worse
        // than the sentence above, which at least says where to go.
        suggestions: [
          askChip("top", "Show top-rated instead", "Who are the best rated providers?"),
          askChip("browse", "Show me everything", "Show me all services"),
        ],
      };
    }

    return {
      text: `Closest to you first:\n\n${nearest.note}`,
      providers: nearest.providers.slice(0, 12).map(providerFromDb),
      suggestions: [
        askChip("free", "Who's free this week?", "Who's free this week?"),
        askChip("top", "Best rated near me", "Who are the best rated providers near me?"),
      ],
    };
  },
};

const rescheduleStatus: Capability = {
  id: "booking.reschedule_status",
  hat: "client",
  describe: "Has my reschedule been accepted",
  thinking: ["Finding your reschedule request…", "Checking whether it’s been answered…"],
  phrases: [
    "has my reschedule", "reschedule accepted", "reschedule approved",
    "heard back about", "any word on my reschedule", "reschedule status",
    "did they accept", "have they replied about",
    "accept my new time", "accepted my new time", "accept my reschedule", "agreed to my new time",
  ],
  async run({ bookings, entities }): Promise<CapabilityResult> {
    // Only bookings actually awaiting a reschedule decision are relevant —
    // checking every upcoming booking would be a query per row for nothing.
    const pending = bookings.filter(
      (b) => b.status === BookingStatus.UPCOMING && b.isPendingReschedule,
    );
    const target = entities.booking?.value ?? pending[0];

    if (!target) {
      return {
        text: `You haven't got any reschedule requests waiting on a reply.`,
        suggestions: [askChip("next", "What's my next appointment?", "When's my next appointment?")],
      };
    }

    const request = await getActiveRescheduleRequest(target.id);
    if (!request) {
      return {
        text: `There's no open reschedule request on **${target.serviceName}** with ${target.providerName}.`,
        suggestions: [navChip("view", "View booking", "BookingDetail", { bookingId: target.id })],
      };
    }

    const header = `**${target.serviceName}** with ${target.providerName}`;
    switch (request.status) {
      case "pending":
        return {
          text: `${header}\n\nStill waiting on ${target.providerName} to respond to your reschedule request.`,
          suggestions: [navChip("view", "View booking", "BookingDetail", { bookingId: target.id })],
        };
      case "provider_responded":
        return {
          text: `${target.providerName} has come back with times for ${header}. Pick one to lock it in.`,
          suggestions: [
            navChip("pick", "Choose a time", "Reschedule", { bookingId: target.id }),
          ],
        };
      case "confirmed":
        return {
          text:
            `Your reschedule is confirmed — ${header} is now ` +
            `${dayLabel(target.bookingDate)} at ${formatTime12(target.bookingTime)}.`,
          suggestions: [navChip("view", "View booking", "BookingDetail", { bookingId: target.id })],
        };
      case "rejected":
        return {
          text: `${target.providerName} couldn't do a different time for ${header}. Your original slot still stands.`,
          suggestions: [navChip("view", "View booking", "BookingDetail", { bookingId: target.id })],
        };
      default:
        // New backend statuses should not make the assistant silently fail.
        // Keep the booking accessible while the client catches up with the API.
        return {
          text: `Your reschedule request for ${header} is currently ${request.status}.`,
          suggestions: [navChip("view", "View booking", "BookingDetail", { bookingId: target.id })],
        };
    }
  },
};

// ==================== PROVIDER DETAIL QUESTIONS ====================

const providerContact: Capability = {
  id: "provider.contact",
  hat: "client",
  describe: "How do I contact a provider",
  thinking: ({ entities }) => [`Finding how to reach ${providerWords(entities, "the provider")}…`],
  phrases: [
    "how do i contact", "contact them", "their number", "phone number",
    "their email", "get in touch", "how do i reach", "whatsapp",
    // Named forms: "message lola studio", "lola studio instagram".
    "message", "contact", "number", "phone", "instagram", "insta", "email", "reach",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities, bookings }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    const [publicContact, providerDbId] = await Promise.all([
      getProviderContactByDisplayName(provider.displayName),
      // An ordinal/pronoun reference contains slug + name but not always the
      // UUID required by ProviderChat. Resolve it before offering a message
      // action rather than navigating with an empty id that cannot load.
      resolveProviderDbId(provider),
    ]);

    // A client with a live booking gets what that booking's Contact sheet
    // shows: the provider's booked-client details from Communications, which
    // can differ from the public ones. Soonest booking first; matched by id
    // where the booking carries one, by name for older rows.
    const liveBooking = bookings
      .filter((b) =>
        (b.status === BookingStatus.UPCOMING || b.status === BookingStatus.PENDING || b.status === BookingStatus.IN_PROGRESS)
        && (b.providerId && providerDbId ? b.providerId === providerDbId : b.providerName === provider.displayName))
      .sort((a, b) =>
        a.bookingDate === b.bookingDate
          ? a.bookingTime.localeCompare(b.bookingTime)
          : a.bookingDate.localeCompare(b.bookingDate))[0];
    const contact = liveBooking
      ? await getBookedClientContact(liveBooking.id)
      : publicContact;

    // Messaging in-app is always available and keeps the thread attached to
    // the booking, so it's offered whenever we can resolve its real id. If
    // resolution fails, the public profile is a safe, useful fallback.
    const chips = providerDbId
      ? [
          navChip("chat", `Message ${provider.displayName}`, "ProviderChat", {
            providerId: provider.slug,
            providerDbId,
            providerName: provider.displayName,
          }),
        ]
      : [
          navChip("profile", "View provider profile", "ProviderProfile", {
            providerId: provider.slug,
            source: "becca",
          }),
        ];

    if (!contact) {
      return {
        text: `${provider.displayName} hasn't published contact details — message them in the app.`,
        suggestions: chips,
      };
    }

    // Only surface a channel the provider has actually opted into via
    // Communications — a stored phone/whatsapp_number/email can outlive the
    // provider disabling that channel, and every other contact-sheet reader
    // (BookingDetailScreen, BookingsScreen, ProviderProfileScreen) already
    // gates on preferred_contact_methods the same way.
    const enabled = contact.preferred_contact_methods ?? [];
    const lines: string[] = [];
    if (contact.phone && enabled.includes("phone")) lines.push(`- **Phone:** ${contact.phone}`);
    if (contact.whatsapp_number && enabled.includes("whatsapp")) lines.push(`- **WhatsApp:** ${contact.whatsapp_number}`);
    if (contact.email && enabled.includes("email")) lines.push(`- **Email:** ${contact.email}`);

    return {
      text:
        lines.length > 0
          ? `**${provider.displayName}**\n\n${lines.join("\n")}`
          : `${provider.displayName} prefers to be contacted in the app.`,
      suggestions: chips,
    };
  },
};

const consultationCheck: Capability = {
  id: "provider.consultation",
  hat: "client",
  describe: "Do I need a consultation first",
  thinking: ({ entities }) => [`Checking whether ${providerWords(entities, "the provider")} needs a consultation first…`],
  // Widened deliberately: this is the health-adjacent path (patch tests,
  // allergy testing, skin tests), so a near-miss that drops into the generic
  // "didn't catch that" fallback is the worst place to leave a user guessing.
  // Widened deliberately: this is the health-adjacent path (patch tests,
  // consultations), so a near-miss dropping into the generic "didn't catch
  // that" fallback is the worst place to leave a user guessing.
  //
  // Deliberately EXCLUDES "allergy test" and "skin test": engine.ts's
  // MEDICAL_OR_DERMATOLOGY_RE intercepts `allerg` and `skin (condition|
  // reaction|...)` before routing, so those phrases can never reach this
  // capability — listing them would look like coverage that doesn't exist.
  // "Patch test" is safe (no medical keyword) and is the term the app's own
  // provider settings use.
  phrases: [
    "consultation", "consult", "do i need a consult", "do i need a consultation",
    "patch test", "do i need a patch test", "patch tested", "patch testing",
    "sensitivity test", "do i need testing", "test first", "tested first",
    "before i book", "first appointment", "first time", "new client",
    "do they need to see me first", "do i need to see them first",
    "is a consultation required", "48 hours before", "anything before",
    "what do i need to do first", "any requirements",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // May have come from a pronoun/ordinal reference, which carries no UUID.
    const providerDbId = await resolveProviderDbId(provider);
    if (!providerDbId) {
      return { text: `I couldn't look ${provider.displayName} up properly.` };
    }

    const consult = await getProviderConsultationService(providerDbId);
    if (!consult) {
      return {
        text:
          `${provider.displayName} doesn't list a consultation service. ` +
          // Deliberately does not say "no patch test needed": patch-test and
          // contraindication requirements are health-adjacent, and the
          // absence of a bookable consultation is not evidence of their
          // absence. Point at the provider, don't infer safety.
          `If you're unsure whether they need to see you first, ask them directly.`,
        suggestions: [
          // `providerDbId` (resolved above), NOT `provider.dbId` — a provider
          // reached by pronoun or ordinal ("are they any good?", "the first
          // one") carries slug + name but no UUID, and ProviderChatScreen
          // bails early on a missing providerDbId. The chip rendered fine and
          // silently did nothing when tapped — on the one path that tells the
          // user to go ask about a health-adjacent requirement.
          navChip("chat", `Ask ${provider.displayName}`, "ProviderChat", {
            providerId: provider.slug,
            providerDbId,
            providerName: provider.displayName,
          }),
        ],
      };
    }

    return {
      text:
        oneOf(
          `${provider.displayName} offers **${consult.name}** — ${money(consult.price)}, ${consult.durationMinutes} min.`,
          `You can book a consultation with **${provider.displayName}** first: **${consult.name}**.`,
        ) +
        (consult.description ? `\n\n${consult.description}` : ""),
      card: {
        title: "CONSULTATION",
        meta: provider.displayName,
        rows: [{ title: consult.name, detail: `${consult.durationMinutes} min`, tag: money(consult.price) }],
      },
      work: [`Checked ${possessive(provider.displayName)} services for a consultation`],
      suggestions: [
        navChip("profile", "Book a consultation", "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
          openServiceId: consult.id,
        }),
      ],
    };
  },
};

const reschedulePolicy: Capability = {
  id: "provider.reschedule_policy",
  hat: "client",
  describe: "How many times can I move a booking, and how much notice",
  thinking: ({ entities }) => [`Reading ${possessive(providerWords(entities, "the provider"))} rescheduling policy…`, "Checking the notice and how many moves are allowed…"],
  // POLICY questions only. Deliberately excludes phrasings that mean "do it"
  // ("change the time", "push it back", "rearrange") — those belong to
  // booking.reschedule, which starts the actual reschedule, and someone
  // asking them wants the action, not a policy explainer. Every phrase here
  // reads as a question ABOUT the rules.
  phrases: [
    "how many times can i reschedule", "reschedule policy", "how much notice",
    "can i move it again", "notice to reschedule", "how late can i change",
    "how late can i reschedule", "how many reschedules", "reschedule rules",
    "rules for moving", "moving policy", "what's the reschedule policy",
    "whats the reschedule policy", "notice do i need to move",
  ],
  needs: [{ kind: "provider", required: false }],
  async run({ entities, bookings }): Promise<CapabilityResult> {
    const upcomingProviders = [...new Set(sortUpcoming(bookings).map((booking) => booking.providerName))];
    if (!entities.booking && !entities.provider && upcomingProviders.length > 1) {
      return {
        text: "Which provider's rescheduling policy do you mean?",
        suggestions: upcomingProviders.slice(0, 3).map((provider, index) =>
          askChip(`provider-${index}`, provider, `${provider} reschedule policy`)),
      };
    }
    const name =
      entities.booking?.value.providerName ??
      entities.provider?.value.displayName ??
      sortUpcoming(bookings)[0]?.providerName;

    if (!name) {
      return {
        text: "Which provider did you mean?",
        suggestions: [askChip("saved", "My saved providers", "Show my saved providers")],
      };
    }

    const booking = entities.booking?.value;
    const providerId = booking?.providerId ?? entities.provider?.value.dbId;
    const policy = providerId
      ? await getProviderReschedulePolicyById(providerId)
      : await getProviderReschedulePolicyByDisplayName(name);
    const times =
      policy.maxReschedules === null
        ? "as many times as you need"
        : `${policy.maxReschedules} time${policy.maxReschedules !== 1 ? "s" : ""}`;
    const notice =
      policy.rescheduleNoticeHours > 0
        ? `, with at least ${policy.rescheduleNoticeHours}h notice`
        : ", with no advance notice required before the appointment starts";
    const monthRule = policy.sameMonthOnly
      ? " A new date you request must be in the same calendar month as the original booking."
      : "";
    const used = booking && policy.maxReschedules !== null && booking.rescheduleRequest?.rescheduleCount != null
      ? ` ${booking.rescheduleRequest.rescheduleCount} of ${policy.maxReschedules} moves have been used on this booking.`
      : "";

    return {
      text: oneOf(
        `With **${name}** you can request to move a booking ${times}${notice}.`,
        `**${name}** allows reschedule requests ${times}${notice}.`,
        `You can request a move with **${name}** ${times}${notice}.`,
      ) + monthRule + used + " After a successful move, you must wait 24 hours before requesting another. The other person has 45 minutes to reply or choose a new time, ending sooner if the appointment starts. If the request expires, the original booking stays in place.",
      headline: {
        value: policy.maxReschedules === null
          ? "No limit"
          : `${policy.maxReschedules} move${policy.maxReschedules !== 1 ? "s" : ""}`,
        label: policy.rescheduleNoticeHours > 0
          ? `per booking, with ${policy.rescheduleNoticeHours}h notice`
          : "per booking, no advance notice",
      },
      work: [`Opened ${possessive(name)} policies`, "Read the rescheduling rules"],
      suggestions: [askChip("resched", "Move a booking", "Reschedule my booking")],
    };
  },
};

const promoCode: Capability = {
  id: "discover.promocode",
  hat: "client",
  describe: "Is this promo code valid",
  thinking: ["Checking that code…"],
  phrases: [
    "promo code", "promotion code", "discount code", "voucher code",
    "is this code valid", "does this code work", "coupon", "coupon code",
    "any discount", "any offers", "any deals", "do they have offers",
    "is there a discount", "redeem a code", "apply a code", "referral code",
    // "use code SAVE10": the code itself is read off the verbatim message.
    "use code", "use the code", "use a code", "apply code", "i have a code", "got a code",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities, verbatimMessage }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // Codes are conventionally uppercase/alphanumeric and stand out from
    // ordinary words; take the longest such token as the candidate.
    //
    // Read from `verbatimMessage`, NOT `rawMessage`: this is the one place
    // that identifies a token by its shape rather than its meaning, and the
    // normaliser corrects spelling case-insensitively. A provider whose code
    // is "BALAYAGE" or "SHELLAC" would otherwise have it silently rewritten
    // to lowercase before this ran, and the client — who typed the code
    // correctly — would be asked what the code was.
    const candidates = verbatimMessage.match(/\b[A-Z0-9]{4,}\b/g) ?? [];
    const code = candidates.sort((a, b) => b.length - a.length)[0];

    if (!code) {
      return { text: "What's the code? Send it to me and I'll check it." };
    }

    const promo = await validatePromoCode(provider.displayName, code);
    if (!promo) {
      return {
        text: `**${code}** isn't valid for ${provider.displayName} right now.`,
        suggestions: [navChip("profile", `View ${provider.displayName}`, "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        })],
      };
    }
    return {
      text: `**${code}** is valid for ${provider.displayName} — ${promo.title ?? "discount applied at checkout"}.`,
      suggestions: [
        navChip("profile", `Book with ${provider.displayName}`, "ProviderProfile", {
          providerId: provider.slug,
          source: "becca",
        }),
      ],
    };
  },
};

// ==================== MY ACCOUNT ====================

const eventPlans: Capability = {
  id: "account.events",
  hat: "client",
  describe: "My event plans / group bookings",
  thinking: ["Checking your event plans…"],
  phrases: [
    "my event", "event plan", "my wedding", "group booking",
    "my party", "event bookings", "my big day",
    "group bookings", "hen party", "hen do", "bridal party", "birthday party",
  ],
  async run(): Promise<CapabilityResult> {
    const plans = await getMyEventPlans();
    if (plans.length === 0) {
      return {
        text: `You haven't set up any event plans yet.`,
        suggestions: [askChip("browse", "Browse services", "Show me all services")],
      };
    }
    const lines = plans
      .slice(0, 5)
      .map((p) => `- **${p.name}**${p.event_date ? ` — ${dayLabel(p.event_date)}` : ""}`)
      .join("\n");
    return {
      text: `You've got ${plans.length} event plan${plans.length !== 1 ? "s" : ""}:\n\n${lines}`,
    };
  },
};

const savedLooks: Capability = {
  id: "account.saved_looks",
  hat: "client",
  describe: "My saved photos and looks",
  thinking: ["Opening your saved looks…"],
  phrases: [
    "my saved photos", "saved looks", "my saved looks", "my inspiration",
    "photos i saved", "my collection", "saved images", "my saves",
  ],
  async run(): Promise<CapabilityResult> {
    const ids = await getSavedPortfolioIds();
    if (ids.length === 0) {
      return {
        text: `You haven't saved any looks yet. Tap the bookmark on any photo in Explore to keep it.`,
        suggestions: [navChip("explore", "Open Explore", "Explore")],
      };
    }
    return {
      text: oneOf(
        `You've saved ${ids.length} look${ids.length !== 1 ? "s" : ""}. They're all in your profile.`,
        `${ids.length} look${ids.length !== 1 ? "s" : ""} saved so far, all kept in your profile.`,
      ),
      headline: { value: String(ids.length), label: `look${ids.length !== 1 ? "s" : ""} saved` },
      work: ["Opened your saved looks"],
      suggestions: [
        navChip("profile", "Open my saved looks", "Profile", { profileScreen: "ProfileMain" }),
        navChip("explore", "Find more", "Explore"),
      ],
    };
  },
};

const notificationSettings: Capability = {
  id: "account.notif_prefs",
  hat: "client",
  describe: "What notifications am I getting",
  thinking: ["Checking your notification settings…"],
  phrases: [
    "notification settings", "my notification preferences", "turn off notifications",
    "stop notifications", "what notifications", "email preferences", "reminders on",
  ],
  async run(): Promise<CapabilityResult> {
    const prefs = await getNotificationPreferences();
    const on = Object.entries(prefs)
      .filter(([, v]) => v)
      .map(([k]) => PREF_LABELS[k] ?? k);
    const off = Object.entries(prefs)
      .filter(([, v]) => !v)
      .map(([k]) => PREF_LABELS[k] ?? k);

    return {
      text:
        (on.length > 0 ? `**On:** ${on.join(", ")}` : "Everything's switched off.") +
        (off.length > 0 ? `\n\n**Off:** ${off.join(", ")}` : "") +
        `\n\nYou can change these in your profile settings.`,
      suggestions: [
        navChip("settings", "Open notification settings", "Profile", {
          profileScreen: "NotificationsSettings",
        }),
      ],
    };
  },
};

const beautyProfile: Capability = {
  id: "account.beauty_profile",
  hat: "client",
  describe: "What's on my beauty profile",
  thinking: ["Opening your beauty profile…"],
  phrases: [
    "my beauty profile", "my profile", "my hair type", "my skin type",
    "what do you know about me", "my preferences", "my details",
  ],
  async run({ userId }): Promise<CapabilityResult> {
    if (!userId) return { text: "I couldn't load your profile — try signing in again." };
    // The client's own row. This used to call the provider-only lookup, which
    // answers nobody but a booked provider, so it always read as empty here.
    const profile = await getUserBeautyProfile(userId);

    // Preference/style fields ONLY. `allergies` and `medicalNotes` live on
    // this same object — they are for the provider treating you, and Becca
    // neither recites nor interprets them (see BECCA_CAPABILITIES.md §2.1).
    const fields: { title: string; detail: string }[] = [];
    const hairTypes = toPickList(profile?.hair_type);
    if (hairTypes.length) fields.push({ title: "Hair type", detail: formatPickList(hairTypes) });
    const skinTypes = toPickList(profile?.skin_type);
    if (skinTypes.length) fields.push({ title: "Skin type", detail: formatPickList(skinTypes) });
    const nailShapes = toPickList(profile?.nail_shape);
    if (nailShapes.length) fields.push({ title: "Nail shape", detail: formatPickList(nailShapes) });
    const lashStyles = toPickList(profile?.lash_style);
    if (lashStyles.length) fields.push({ title: "Lash style", detail: formatPickList(lashStyles) });
    const browStyles = toPickList(profile?.brow_style);
    if (browStyles.length) fields.push({ title: "Brow style", detail: formatPickList(browStyles) });
    const styleVibes = toPickList(profile?.style_vibe);
    if (styleVibes.length) fields.push({ title: "Style", detail: formatPickList(styleVibes) });
    const bits = fields.map((f) => `- **${f.title}:** ${f.detail}`);

    if (bits.length === 0) {
      return {
        text:
          `Your beauty profile is empty. Filling it in helps providers ` +
          `prepare properly for your appointments.`,
        suggestions: [
          navChip("profile", "Set up my beauty profile", "Profile", {
            profileScreen: "BeautyProfile",
          }),
        ],
      };
    }
    // Deliberately surfaces only preference/style fields. Allergies, medical
    // notes and other health-adjacent entries live on the same profile but
    // are for the provider treating you — Becca doesn't recite them back or
    // interpret them.
    return {
      text: oneOf(
        "Here's what's on your beauty profile.",
        "Your beauty profile, at a glance.",
        `Your beauty profile has ${fields.length} thing${fields.length !== 1 ? "s" : ""} filled in.`,
      ),
      card: { title: "BEAUTY PROFILE", rows: fields },
      work: ["Opened your beauty profile"],
      suggestions: [
        navChip("profile", "Edit beauty profile", "Profile", {
          profileScreen: "BeautyProfile",
        }),
        askChip("forme", "What suits me?", "What do you suggest?"),
        askChip("saved", "My saved providers", "Show my saved providers"),
      ],
    };
  },
};

const myStats: Capability = {
  id: "account.stats",
  hat: "client",
  describe: "How many providers have I saved / am I following",
  thinking: ["Counting your saved and followed providers…"],
  phrases: [
    "how many providers have i saved", "how many do i follow",
    "how many bookmarks", "my stats", "how many providers",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    // MUST be getBookmarkedProviders(), not getMyProviderSaverCount(). The latter
    // counts how many people have bookmarked YOU **as a provider** — it
    // resolves a providers row for the signed-in user and returns 0 when
    // there isn't one, so in the client hat it reported "you've saved 0
    // providers" for every client, always, however many they'd actually
    // saved. `discover.saved` was listing those same providers correctly at
    // the same time, so the two capabilities contradicted each other.
    // getMyFollowerCount() has the identical provider-row gate and is
    // likewise meaningless here.
    const [saved, savedLooks] = await Promise.all([
      getBookmarkedProviders(),
      getSavedPortfolioIds(),
    ]);

    const completed = bookings.filter((b) => b.status === BookingStatus.COMPLETED).length;
    const upcoming = bookings.filter((b) => b.status === BookingStatus.UPCOMING).length;

    const lines = [
      `- **${saved.length}** saved provider${saved.length !== 1 ? "s" : ""}`,
      `- **${savedLooks.length}** saved look${savedLooks.length !== 1 ? "s" : ""}`,
      `- **${completed}** appointment${completed !== 1 ? "s" : ""} completed`,
      ...(upcoming > 0
        ? [`- **${upcoming}** coming up`]
        : []),
    ].join("\n");

    return {
      text: `## Your activity\n${lines}`,
      suggestions: [
        ...(saved.length > 0
          ? [askChip("saved", "Show my saved providers", "Show my saved providers")]
          : [askChip("find", "Find someone to save", "Show me all services")]),
        ...(savedLooks.length > 0
          ? [askChip("looks", "My saved looks", "Show my saved looks")]
          : []),
        askChip("bookings", "What have I got booked?", "Show all my bookings"),
      ],
    };
  },
};

// ==================== WRITE ACTIONS ====================
// Becca performs these herself, but never as a side effect of understanding a
// message: each returns a `pendingAction` that only runs once the user taps
// to confirm. A misread intent then costs a tap, not a real mutation.

const saveProvider: Capability = {
  id: "action.bookmark",
  hat: "client",
  describe: "Save or bookmark a provider",
  thinking: ({ entities }) => [`Checking whether ${providerWords(entities, "the provider")} is already saved…`],
  // Includes a bare "save"/"bookmark": on their own these are ambiguous, but
  // this capability REQUIRES a resolved provider, so "save Lola's Studio"
  // matches while a bare "save" with no provider can never run (the engine
  // asks which provider instead).
  phrases: [
    "save", "save this provider", "save them", "save provider",
    "bookmark", "bookmark them", "add to my providers",
    "add to my saved", "remember them", "keep them", "follow them",
    "to my favourites", "to my favorites", "add * to my favourites", "add * to my favorites",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // May have come from a pronoun/ordinal reference, which carries no UUID.
    const providerDbId = await resolveProviderDbId(provider);
    if (!providerDbId) {
      return { text: `I couldn't look ${provider.displayName} up properly.` };
    }

    // Check first: "save them" when they're already saved should say so
    // rather than offer a confirm that does nothing visible.
    const already = await isProviderBookmarked(providerDbId);
    if (already) {
      return {
        text: `${provider.displayName} is already in your saved providers.`,
        suggestions: [askChip("saved", "See my saved providers", "Show my saved providers")],
      };
    }

    const dbId = providerDbId;
    return {
      text: `Save **${provider.displayName}** to your providers?`,
      pendingAction: {
        id: `bookmark-${dbId}`,
        describe: `Save ${provider.displayName}`,
        confirmLabel: "Save them",
        run: async () => {
          await addBookmark(dbId);
          return `${provider.displayName} is in your saved providers now.`;
        },
      },
    };
  },
};

const joinWaitlistAction: Capability = {
  id: "action.waitlist",
  hat: "client",
  describe: "Join a provider's waitlist for a cancellation",
  thinking: ({ entities }) => [`Checking ${possessive(providerWords(entities, "the provider"))} waitlist…`],
  // Action phrasings only. Deliberately longer/more specific than
  // discover.waitlist's status-check phrasings, since the matcher scores by
  // matched-phrase length and both share the word "waitlist".
  phrases: [
    "join the waitlist", "join their waitlist", "join waitlist",
    "put me on the waitlist", "put me on their waitlist", "put me on",
    "add me to the waitlist", "add me to their waitlist",
    "waiting list for", "let me know if something opens",
    "tell me if there's a cancellation", "notify me if",
    "waitlist", "waiting list", "has a cancellation", "cancellation spot", "join * waitlist",
  ],
  needs: [{ kind: "provider", required: true }],
  async run({ entities, userId }): Promise<CapabilityResult> {
    const provider = entities.provider!.value;
    // May have come from a pronoun/ordinal reference, which carries no UUID.
    const providerDbId = await resolveProviderDbId(provider);
    if (!userId || !providerDbId) {
      return { text: `I couldn't set that up just now.` };
    }

    const service = entities.service?.value;
    const serviceLabel =
      service?.specific ??
      (service ? CATEGORY_LABELS[service.category] : undefined) ??
      "any service";

    const dbId = providerDbId;
    const uid = userId;
    return {
      text:
        `Join **${provider.displayName}**'s waitlist for ${serviceLabel}? ` +
        `If a time that suits you frees up and it's offered to you, it's held for you for ${WAITLIST_HOLD_MINUTES} minutes to confirm and pay.`,
      pendingAction: {
        id: `waitlist-${dbId}`,
        describe: `Join ${provider.displayName}'s waitlist`,
        confirmLabel: "Join waitlist",
        run: async () => {
          await joinWaitlist({
            providerId: dbId,
            userId: uid,
            // No specific service row is resolved from chat — the snapshot
            // carries what the user actually asked for, and the provider
            // sees that text when deciding who to invite.
            serviceId: null,
            serviceNameSnapshot: serviceLabel,
            providerNameSnapshot: provider.displayName,
          });
          return `You're on ${provider.displayName}'s waitlist. When a slot is offered to you it's held for ${WAITLIST_HOLD_MINUTES} minutes, and I'll tell you straight away.`;
        },
      },
    };
  },
};

const leaveReview: Capability = {
  id: "action.review",
  hat: "client",
  describe: "Leave a review for a past appointment",
  thinking: ["Finding that appointment…", "Checking whether you’ve reviewed it yet…"],
  phrases: [
    "leave a review", "write a review", "review my", "rate my",
    "give feedback", "rate them", "leave feedback",
    // "rate lola studio". "rating" (their score) stays with discover.reviews.
    "rate", "review",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    const past = bookings
      .filter((b) => b.status === BookingStatus.COMPLETED)
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
    const last = past[0];

    if (!last) {
      return {
        text: `You haven't had a completed appointment to review yet.`,
      };
    }

    const done = await hasReviewedBooking(last.id);
    if (done) {
      return {
        text: `You've already reviewed **${last.serviceName}** with ${last.providerName}.`,
        suggestions: [navChip("all", "Open Bookings", "Bookings")],
      };
    }

    // Deliberately routes rather than writing: a review needs a star rating
    // and free text, neither of which can be read reliably out of one chat
    // message. Becca's job here is to find the right booking and open it.
    return {
      text:
        `Your most recent was **${last.serviceName}** with ${last.providerName} ` +
        `on ${dayLabel(last.bookingDate)}. Open it to leave your rating and comments.`,
      suggestions: [
        navChip("review", "Leave a review", "BookingDetail", { bookingId: last.id }),
      ],
    };
  },
};

// ==================== PERSONALISATION ====================

const forMe: Capability = {
  id: "discover.forme",
  hat: "client",
  describe: "Recommend something based on what I like",
  thinking: ["Reading what you usually like…", "Matching providers to your taste…"],
  phrases: [
    "recommend something", "what should i book", "something for me",
    "surprise me", "what do you suggest", "suggest something",
    "based on what i like", "my usual", "the usual", "what do i usually",
    // "Best FOR ME" asks what suits them, not who ranks highest overall —
    // and outscores discover.top's bare "best" by being longer.
    "best for me", "what suits me", "what would suit me",
  ],
  async run({ personal, userId }): Promise<CapabilityResult> {
    // What the client's Beauty Profile says suits them (hair type, goals,
    // nails, lashes, brows, makeup; never health answers, see suitedIdeas.ts).
    // A profile that can't be read just means no profile ideas.
    let ideas: SuitedIdea[] = [];
    if (userId) {
      try {
        ideas = allSuitedIdeas(beautyDataFromRow(await getUserBeautyProfile(userId)), 2).slice(0, 6);
      } catch {
        ideas = [];
      }
    }
    const ideaChips = ideas.slice(0, 3).map((idea, i) =>
      askChip(`suits-${i}`, idea.label, `Who does ${idea.query}?`),
    );

    // Without booking history, the profile is the honest basis. Without
    // either, say so rather than dressing a generic list up as a personal
    // recommendation — a fake "just for you" is worse than none.
    if (!hasUsefulHistory(personal)) {
      if (ideas.length > 0) {
        return {
          text: oneOf(
            "Going by your beauty profile, these could suit you.",
            "From what's on your beauty profile, these could be worth a look.",
          ),
          card: {
            title: "SUITED TO YOU",
            rows: ideas.map((idea) => ({ title: idea.label, detail: idea.because })),
          },
          work: ["Read your beauty profile"],
          suggestions: [
            ...ideaChips,
            navChip("profile", "Edit beauty profile", "Profile", { profileScreen: "BeautyProfile" }),
          ],
        };
      }
      return {
        text:
          `I don't know your taste well enough yet. ` +
          `Book a few things or browse around and I'll start spotting what you go for.`,
        suggestions: [
          askChip("browse", "Browse everything", "Show me all services"),
          askChip("top", "What's popular?", "Who's the best rated?"),
        ],
      };
    }

    const category = personal!.topCategory;
    if (!category) {
      return {
        text: "I'm still working out what you go for. What are you in the mood for?",
        suggestions: [askChip("browse", "Browse everything", "Show me all services")],
      };
    }

    const rows = await getProviders(category);
    const label = CATEGORY_LABELS[category] ?? category.toLowerCase();
    if (rows.length === 0) {
      return { text: `No ${label} providers available right now.` };
    }

    const styleNote =
      personal!.styleTags.length > 0
        ? ` You tend to go for ${personal!.styleTags.slice(0, 2).join(" and ")}.`
        : "";

    // These are providers in the category, not a check of who's free — so
    // never "who's available".
    return {
      text: oneOf(
        `You book ${label} most, so here are some to look at.${styleNote}`,
        `Going by what you usually book, these ${label} providers could suit you.${styleNote}`,
        `${label[0]!.toUpperCase()}${label.slice(1)} is your thing, so start with these.${styleNote}`,
      ),
      card: {
        title: `PICKED FOR YOU · ${label.toUpperCase()}`,
        meta: `${Math.min(rows.length, 8)} of ${rows.length}`,
        rows: rows.slice(0, 8).map(providerRow),
      },
      work: [`Looked at what you book most: ${label}`],
      providers: rows.slice(0, 12).map(providerFromDb),
      suggestions: [
        askChip("free", `Who's free soon?`, `Which ${label} providers are free this week?`),
        ...ideaChips,
      ],
    };
  },
};

const help: Capability = {
  id: "meta.help",
  hat: "client",
  describe: "What can Becca do",
  thinking: ["Getting my options ready…"],
  phrases: [
    "what can you do", "help", "how do you work", "what are you", "who are you",
    "what can you help with", "how can you help", "what do you do",
    "hi", "hello", "hey", "what now", "options", "menu",
  ],
  async run(): Promise<CapabilityResult> {
    return {
      text:
        "## What I can do for you\n" +
        "I’m not perfect yet, so I won’t always get it right first time. Here’s where I can help:\n" +
        "- **Bookings** — see what’s next, costs, forms, payment details, or open the exact booking to reschedule or cancel\n" +
        "- **Book again** — put your last appointment back in your cart, with or without its add-ons\n" +
        "- **Find a provider** — search by service, budget, availability, reviews, prices, or portfolio work\n" +
        "- **Plan a booking** — set the service, timing and budget, then narrow real options down\n" +
        "- **Provider details** — check services, prices, contact details, consultations, promo codes and reschedule policies\n" +
        "- **Your activity** — saved providers and looks, waitlists, messages, notifications, event plans and beauty profile\n" +
        "- **Personal picks** — recommendations based on what you usually book\n\n" +
        "Ask naturally, or choose an action below.",
      suggestions: [
        askChip("next", "When's my next appointment?", "When's my next appointment?"),
        askChip("bookings", "Break down my bookings", "Show my bookings"),
        askChip("find", "Find me someone", "Show me all services"),
        askChip("plan", "Plan a booking", "Help me plan a nail appointment"),
        askChip("free", "Who's free soon?", "Who is free this week?"),
        askChip("forms", "Anything I need to do?", "Do I need to fill anything in?"),
        askChip("messages", "Any messages?", "Do I have any messages?"),
      ],
    };
  },
};

/**
 * Becca is also the plain-English index for account areas. These answers do
 * not need a database read; the useful outcome is taking the client to the
 * exact settings screen they asked for, rather than telling them to hunt
 * through Profile themselves.
 */
const appNavigation: Capability = {
  id: "meta.app_navigation",
  hat: "client",
  describe: "Open an account, support, or settings area",
  thinking: ["Finding the right screen…"],
  phrases: [
    "change password", "change my password", "reset password", "my password",
    "notification settings", "turn off notifications", "manage notifications",
    "payment methods", "payment method", "my card", "my cards", "add a card",
    "my cart", "my basket", "open cart", "open basket", "checkout", "check out",
    "edit my profile", "edit profile", "my account", "account details", "profile details",
    "my points", "loyalty points",
    "help centre", "help center", "report a problem", "report problem",
    "terms and conditions", "terms", "about the app", "about cerviced",
    "contact support", "support", "settings", "open settings", "log out", "logout", "sign out",
    "privacy policy", "delete my account", "dark mode", "face id",
    "text size", "font size", "language", "change language",
    "beauty profile", "activity centre", "activity center",
    "become a provider", "provider mode",
  ],
  async run({ rawMessage }): Promise<CapabilityResult> {
    // The places and their paths live in clientNavigation.ts, which the
    // matcher also reads to route "where is…" asks here.
    const destination = clientDestination(rawMessage);
    if (!destination) {
      return {
        text: "## Help Centre\nI’m not sure which page you mean, so here’s the Help Centre. You can also ask me “where do I change my language?” and I’ll take you there.",
        suggestions: [
          navChip("open", "Open Help Centre", "Profile", { profileScreen: "HelpCentre" }),
          askChip("help", "What else can you do?", "What can you help with?"),
        ],
      };
    }
    return {
      text: `## ${destination.title}\nGo to **${destination.path}**. ${destination.detail}`,
      suggestions: [
        navChip("open", `Open ${destination.title}`, destination.screen, destination.params),
        askChip("help", "What else can you do?", "What can you help with?"),
      ],
    };
  },
};

// ==================== SHARED HELPERS ====================

/** A ticket's date block for one appointment: "MON / 10 / NOV". */
function ticketStamp(ymd: string): { top: string; big: string; bottom: string } {
  const date = toLocalDate(ymd);
  return {
    top: (DAY_NAMES_ABBREV[date.getDay()] ?? "").toUpperCase(),
    big: String(date.getDate()),
    bottom: (MONTH_NAMES_ABBREV[date.getMonth()] ?? "").toUpperCase(),
  };
}

/** One appointment as a ticket card. */
function bookingTicket(booking: ConfirmedBooking, meta?: string) {
  return {
    title: booking.serviceName.toUpperCase(),
    stamp: ticketStamp(booking.bookingDate),
    ...(meta ? { meta } : {}),
    rows: [{
      title: booking.serviceName,
      detail: `${booking.providerName} · ${formatTime12(booking.bookingTime)}`,
      tag: money(booking.price),
    }],
  };
}

function sortUpcoming(bookings: ConfirmedBooking[]): ConfirmedBooking[] {
  return bookings
    .filter((b) => b.status === BookingStatus.UPCOMING)
    .sort((a, b) =>
      a.bookingDate === b.bookingDate
        ? a.bookingTime.localeCompare(b.bookingTime)
        : a.bookingDate.localeCompare(b.bookingDate),
    );
}

/** Only auto-target a booking when there's exactly one — never guess between several. */
function soleUpcoming(bookings: ConfirmedBooking[]): ConfirmedBooking | undefined {
  const up = sortUpcoming(bookings);
  return up.length === 1 ? up[0] : undefined;
}

/**
 * Appointment-specific chat actions. Keeping the date in the label matters
 * when the same service appears more than once: clients can choose the exact
 * appointment to discuss before deciding whether to open its full record.
 */
type BookingChoiceIntent = "details" | "cost" | "cancel" | "reschedule";

function bookingChoiceMessage(
  booking: ConfirmedBooking,
  intent: BookingChoiceIntent,
): string {
  const appointment = `my ${booking.serviceName} appointment with ${booking.providerName}`;
  switch (intent) {
    case "cost":
      return `How much is ${appointment}?`;
    case "cancel":
      return `Cancel ${appointment}`;
    case "reschedule":
      return `Reschedule ${appointment}`;
    default:
      return `Tell me about ${appointment}`;
  }
}

function bookingChoices(
  bookings: ConfirmedBooking[],
  verb = "Check",
  intent: BookingChoiceIntent = "details",
) {
  return bookings.slice(0, 6).map((booking) => {
    const date = relativeDayLabel(booking.bookingDate) ?? dayLabel(booking.bookingDate);
    // Once the client has selected the exact appointment, cancellation and
    // rescheduling are screen-owned confirmation flows. Going through chat a
    // second time is both unnecessary and vulnerable to losing that choice.
    if (intent === "reschedule") {
      return navChip(
        `booking-${booking.id}`,
        `${verb}: ${booking.serviceName} · ${date}`,
        "Reschedule",
        { bookingId: booking.id },
      );
    }
    if (intent === "cancel") {
      return navChip(
        `booking-${booking.id}`,
        `${verb}: ${booking.serviceName} · ${date}`,
        "BookingDetail",
        { bookingId: booking.id },
      );
    }
    return askChip(
      `booking-${booking.id}`,
      `${verb}: ${booking.serviceName} · ${date}`,
      bookingChoiceMessage(booking, intent),
      { bookingId: booking.id },
    );
  });
}

// ==================== EVERYDAY ASKS ====================
//
// Asks that got "I didn't catch that" on 2026-12-02. Each answer is the
// Help Centre's own (helpCentre.faq.*) or names the button that does it, so
// Becca and the Help Centre can't tell a client two different things.

const runningLate: Capability = {
  id: "booking.running_late",
  hat: "client",
  describe: "I'm running late for my appointment",
  thinking: ["Finding your next appointment…"],
  phrases: [
    "running late", "going to be late", "be late", "late for my", "running behind",
    "stuck in traffic", "won't make it on time", "wont make it on time",
  ],
  async run({ bookings }): Promise<CapabilityResult> {
    const next = sortUpcoming(bookings)[0];
    if (!next) {
      return {
        text: "You haven’t got anything booked, so you’re all good.",
        suggestions: [navChip("all", "Open bookings", "Bookings")],
      };
    }
    // ProviderChat needs the provider's real id; older bookings may not
    // carry it, and the booking page has its own way to get in touch.
    const chat = next.providerId
      ? [navChip("chat", `Message ${next.providerName}`, "ProviderChat", {
          providerDbId: next.providerId,
          providerName: next.providerName,
        })]
      : [];
    return {
      text:
        `No problem, let ${next.providerName} know. In your chat, tap **Running late** to send a quick message.`,
      card: bookingTicket(next, "YOUR NEXT"),
      suggestions: [
        ...chat,
        navChip("view", "Open booking", "BookingDetail", { bookingId: next.id }),
      ],
    };
  },
};

type PaymentsTopic = "receipt" | "tip" | "gift" | "friend" | "pay";

function paymentsTopic(message: string): PaymentsTopic {
  const m = message.toLowerCase();
  if (/\breceipts?\b/.test(m)) return "receipt";
  if (/\btip(?:s|ping)?\b/.test(m)) return "tip";
  if (/\bgift\b|\bvouchers?\b/.test(m)) return "gift";
  if (/\bfriend|\bsomeone\b|\bplus one\b|\btwo people\b|\bbring\b/.test(m)) return "friend";
  return "pay";
}

const paymentsHelp: Capability = {
  id: "account.payments_help",
  hat: "client",
  describe: "Paying, tips, receipts and booking for someone else",
  thinking: ["Finding that for you…"],
  phrases: [
    "how do i pay", "how to pay", "how does paying work", "pay in cash", "pay cash", "pay by card",
    "can i tip", "tip", "tipping", "leave a tip", "tip my provider",
    "receipt", "receipts", "my receipts",
    "gift card", "gift cards", "gift voucher",
    "bring a friend", "book for a friend", "book for someone", "bring someone", "plus one",
  ],
  async run({ rawMessage }): Promise<CapabilityResult> {
    const bookingsChip = navChip("bookings", "Open bookings", "Bookings");
    switch (paymentsTopic(rawMessage)) {
      case "receipt":
        return {
          text: "## Receipts\nOpen your booking and tap **View Receipt**. You can share it from there too.",
          suggestions: [bookingsChip],
        };
      case "tip":
        return {
          text: "## Tipping\nYes! Open your booking and tap **Tip**. You can tip for 2 days after your appointment, and your provider gets all of it.",
          suggestions: [bookingsChip],
        };
      case "gift":
        return {
          text: "We don't have gift cards yet.",
          suggestions: [askChip("find", "Find someone", "Find me a provider")],
        };
      case "friend":
        return {
          text:
            "Each booking is just for you, so your friend can book their own. " +
            "Going together? Message the provider and they’ll let you know if they can fit you both in.",
          suggestions: [askChip("find", "Find someone", "Find me a provider")],
        };
      default:
        return {
          text:
            "## Paying\nYou pay in the app when you check out. " +
            "If a provider only takes a deposit, you sort the rest out with them directly.",
          suggestions: [
            navChip("cards", "Payment methods", "Profile", { profileScreen: "PaymentMethods" }),
            navChip("cart", "Open cart", "CartMain"),
          ],
        };
    }
  },
};

export const CLIENT_CAPABILITIES: Capability[] = [
  currentTime,
  nextBooking,
  listBookings,
  bookingDetails,
  bookingInfoPacks,
  upcomingBookingSummary,
  bookingCost,
  cancelBooking,
  // Before `rescheduleBooking`: "has my reschedule been accepted?" is a
  // STATUS question — routing it to the reschedule flow would offer to start
  // another one on a booking that already has a request open.
  rescheduleStatus,
  rescheduleBooking,
  runningLate,
  bookingPrep,
  bookingLocation,
  bookingRoutine,
  // After `bookingRoutine`: "what do I usually book" is answerable from the
  // already-loaded window, so it shouldn't pay for an extra query. This one
  // only earns its place when the user explicitly asks to go further back.
  bookingHistory,
  rebook,
  // Follow-ups first: both REQUIRE entities that usually arrive via carried
  // context, so they only score mid-conversation and can't win cold.
  // Pointing at a shown result beats a generic follow-up question.
  pickFromList,
  followUpDay,
  followUpPrice,
  appointmentPlan,
  findAvailable,
  // Before `findProviders`: "show me nail ideas" is a request for WORK, not
  // for a provider list — findProviders' generic "show me" would otherwise
  // win on an equal score by registration order alone.
  inspiration,
  // Before `findProviders` and `promoCode`: "any nail deals?" is a request to
  // BROWSE offers, not to find a provider or validate one specific code —
  // both of which would otherwise take it on a generic phrase match.
  offers,
  findProviders,
  // Before `reviews`: both need a provider, and "what do they do" should
  // resolve to their service list rather than falling through to feedback.
  // Before `providerServices`: "is the peel safe in pregnancy" is a safety
  // question, not a request for their price list, and both need a provider.
  treatmentSafety,
  treatmentSuitability,
  providerServices,
  providerLocation,
  providerDeposit,
  providerBookingTiming,
  providerAvailability,
  reviews,
  // A business not on CERVICED yet, by name: needs a listing, which only
  // ever resolves where no live provider has the name, so it never competes
  // with the provider questions above for the same name.
  listingInfo,
  // Provider-detail questions: all require a resolved provider, so they only
  // ever win when one is actually named.
  providerContact,
  consultationCheck,
  reschedulePolicy,
  promoCode,
  // Before `myProviders`: "add Lola to my providers" contains "my providers"
  // but is a request to SAVE, not to list. saveProvider requires a resolved
  // provider, so it only wins when one is actually named.
  saveProvider,
  myProviders,
  // Account questions. `myStats` before `myProviders` would be wrong — "my
  // providers" should list them, not count them — so it sits after.
  myStats,
  savedLooks,
  eventPlans,
  notificationSettings,
  beautyProfile,
  // Write action BEFORE the read-only `waitlist`: "put me on the waitlist" is
  // a request to ACT, and would otherwise be answered by `waitlist`'s
  // "here's what you're already on" report.
  joinWaitlistAction,
  waitlist,
  leaveReview,
  notifications,
  messages,
  // Before `topRated`: "recommend something" is a request for a PERSONAL
  // suggestion, not a popularity ranking.
  forMe,
  // Before `topRated` and `browse`: a bare "who's near me" is answerable on
  // its own terms. Both of those would otherwise take it on a generic phrase
  // and answer a question about ranking or categories instead of distance.
  nearbyProviders,
  topRated,
  browse,
  paymentsHelp,
  appNavigation,
  help,
];
