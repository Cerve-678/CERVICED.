// Provider-hat capabilities.
//
// Previously provider-Becca was pure navigation — ten regex branches that only
// said "that's over there", reading zero business data. These answer from the
// provider's actual bookings, clientele, waitlist and inbox.
//
// Two boundaries hold throughout:
//  - Money: only what the app's own processor handled. Becca never totals,
//    reports or attests to off-app payments (BECCA_CAPABILITIES.md §2.2).
//  - Client data: a provider sees their own clients only, via the provider-
//    scoped queries in databaseService. No cross-provider reads.

import {
  addClientContact,
  getUnbookedContacts,
  countProviderBookingsOnDate,
  countProviderServices,
  getMyFollowerCount,
  getMyNotifications,
  getMyProviderFullAddress,
  getMyProviderIntakeForms,
  getMyProviderMessageTemplates,
  getMyProviderReviews,
  getMyProviderServices,
  getProviderAvailability,
  getProviderBySlug,
  getProviderBlockedDates,
  getProviderBookingCapSettings,
  getProviderBookingPoliciesById,
  getProviderBookings,
  getProviderBookingsByDate,
  getProviderBookingsByDateRange,
  getProviderClientele,
  getProviderConversations,
  getProviderFormLibrary,
  getProviderPortfolio,
  getProviderSpecialties,
  getProviderUpcomingBookings,
  getBookingById,
  getProviderWaitlist,
  getMyProviderProfile,
} from "../../databaseService";
import {
  DAY_NAMES_FULL,
  dateToYMD,
  formatTime12,
  formatTime12Safe,
} from "../../../utils/dateUtils";
import type { Capability, CapabilityResult } from "../types";
import { navChip, askChip, dayLabel, money, oneOf } from "./shared";
import { getDirectoryListingDetail } from "../../directoryListingService";
import { listingAnswer } from "./listing";
import { bookingReply } from "../manualBooking";
import { parseClientContact } from "../clientContact";
import { providerDestination } from "../providerNavigation";
import { AvailabilityService } from "../../AvailabilityService";
import { spreadTimes, type RescheduleSlotDay } from "../../../features/bookings/suggestedRescheduleSlots";
import { providerWebPageUrl } from "../../../utils/providerProfileLink";

// Link-only providers (booking_mode 'external') take bookings on their own
// booking site, so they only get capabilities marked `fitsLinkOnly`. Those
// capabilities read `ctx.linkOnly` to keep their follow-ups to asks that also
// fit — a chip offering "What's on today?" would only lead to "that isn't part
// of your setup". Every message here routes to a fitting capability; see
// beccaLinkOnly.test.ts.
const linkOnlyInboxChip = askChip("inbox", "Any unread messages?", "Any unread messages?");
const linkOnlyUpdatesChip = askChip("notifs", "Anything I've missed?", "Any updates?");
const linkOnlyHoursChip = askChip("hours", "What are my hours?", "What are my working hours?");
const linkOnlyReachChip = askChip("reach", "How's my reach?", "How many followers have I got?");

const appNavigation: Capability = {
  id: "pv.app_navigation",
  hat: "provider",
  describe: "Where do I set or change a business setting in the app",
  thinking: ["Finding the right setting…"],
  // Password, log out and delete account are pv.account's: "how do I
  // change my password" shouldn't win here on "how do i change" alone.
  excludeWhen: /\b(?:password|log ?out|sign ?out|(?:delete|close) (?:my )?account)\b/i,
  phrases: [
    "where do i set", "where can i change", "how do i change", "how can i set", "take me to", "show me where",
    "payouts", "payout", "get paid", "bank details", "where is my money", "where's my money",
    "branding", "page style", "my logo",
    "promo code", "promo codes", "promotion", "promotions", "discount", "discounts",
  ],
  fitsLinkOnly: true,
  async run({ rawMessage, linkOnly }): Promise<CapabilityResult> {
    const destination = providerDestination(rawMessage);
    if (!destination) {
      return {
        text: "Which setting would you like to find? I can take you to your schedule, walk-ins, booking rules or services.",
        suggestions: [
          askChip("find-schedule", "My schedule", "Where do I set my schedule?"),
          ...(!linkOnly ? [askChip("find-walkins", "Walk-ins", "Where do I set walk-ins?")] : []),
        ],
      };
    }
    if (linkOnly && destination.fullBookingOnly) {
      return {
        text: `**${destination.title}** is managed on your own booking site for your current setup. You can change the opening hours shown on your CERVICED profile here.`,
        suggestions: [navChip("opening-hours", "Open Opening Hours", "schedule")],
      };
    }
    const title = linkOnly && destination.screen === "schedule" ? "Opening Hours" : destination.title;
    const detail = linkOnly && destination.screen === "schedule"
      ? "Change the opening hours shown on your About tab there."
      : destination.detail;
    return {
      text: `## ${title}\nGo to **${destination.path}**. ${detail}`,
      suggestions: [navChip(`open-${destination.screen}`, `Open ${title}`, destination.screen)],
    };
  },
};

const todaySchedule: Capability = {
  id: "pv.today",
  hat: "provider",
  describe: "What's on today / my schedule",
  thinking: ["Checking today’s diary…", "Reading the appointment details…"],
  phrases: [
    "today", "what's on", "whats on", "my day", "schedule", "agenda",
    "diary", "appointments", "bookings", "who's coming", "whos coming", "next client",
    // A named day is read off the message: "anyone booked in tomorrow".
    "first appointment", "last appointment", "next appointment",
    "first booking", "last booking", "next booking", "who's next", "whos next",
    "first client", "last client", "booked in", "who's in", "whos in",
  ],
  async run({ now, entities, rawMessage }): Promise<CapabilityResult> {
    const ymd = entities.date?.value.ymd ?? dateToYMD(now);
    const label = entities.date?.value.label ?? "today";

    const profile = await getMyProviderProfile();
    if (!profile) {
      return { text: "I couldn't load your provider profile just now." };
    }

    // Only a bare "what's on" defaults to today; once the provider has named a
    // day, the natural next question is the other side of it, not "tomorrow"
    // again.
    const askedForToday = !entities.date;
    const otherDayChip = askedForToday
      ? askChip("tomorrow", "What's on tomorrow?", "What's on tomorrow?")
      : askChip("today", "What's on today?", "What's on today?");

    const position = rawMessage.match(/\b(first|last|next) (?:client|appointment|booking)\b/i)?.[1]?.toLowerCase()
      ?? (/\bwho[’']?s next\b/i.test(rawMessage) ? "next" : undefined);
    const acrossDays = position === "next" && !entities.date;
    const rows = acrossDays
      ? await getProviderUpcomingBookings(profile.id, ymd, 50)
      : await getProviderBookingsByDate(profile.id, ymd);
    if (position) {
      const eligible = rows.filter(row =>
        row.status !== "cancelled" && row.status !== "no_show" && row.status !== "provider_no_show" &&
        (position !== "next" || (row.status === "confirmed" && !startHasPassed(row, now))),
      );
      const booking = position === "last" ? eligible[eligible.length - 1] : eligible[0];
      if (!booking) {
        return {
          text: acrossDays
            ? "I can't see a confirmed appointment coming up."
            : position === "next" ? `No more confirmed appointments ${label}.` : `No appointments ${label}.`,
          suggestions: [otherDayChip, askChip("week", "Show my week", "How's my week looking?")],
        };
      }
      const when = `${dayLabel(booking.booking_date)} at ${formatTime12(booking.booking_time)}`;
      const status = booking.status === "pending" ? " (awaiting confirmation)" : "";
      const duration = bookingMinutes(booking.booking_time, booking.end_time ?? null);
      return {
        text: `Your ${position} ${position === "next" ? "confirmed " : ""}booking is **${booking.customer_name ?? "Client"}** on **${when}**${status}.`,
        card: {
          title: booking.service_name_snapshot ?? "Booking",
          rows: [{ title: booking.customer_name ?? "Client", detail: when, ...(duration ? { tag: `${duration} min` } : {}) }],
        },
        suggestions: [bookingChip(booking), otherDayChip, askChip("week", "Show my week", "How's my week looking?")],
      };
    }
    if (rows.length === 0) {
      return {
        text: `Nothing booked ${label}.`,
        suggestions: [
          otherDayChip,
          askChip("week", "How's my week looking?", "How's my week looking?"),
          askChip("waitlist", "Anyone on my waitlist?", "Who's on my waitlist?"),
          askChip("messages", "Any unread messages?", "Any unread messages?"),
        ],
      };
    }

    // Deliberately counts bookings, not revenue: takings depend on how each
    // booking was actually paid, which isn't Becca's to assert.
    const n = rows.length;
    return {
      text: oneOf(
        `${n} booking${n !== 1 ? "s" : ""} ${label}. Here’s your schedule:`,
        `You’ve got **${n}** ${label}.`,
        `${label[0]!.toUpperCase()}${label.slice(1)} you’re seeing **${n}** client${n !== 1 ? "s" : ""}.`,
      ),
      card: {
        title: label.toUpperCase(),
        meta: `${n} booking${n !== 1 ? "s" : ""}`,
        rows: rows.slice(0, 8).map((b) => ({
          title: b.service_name_snapshot ?? "Booking",
          detail: b.customer_name ?? "Client",
          tag: formatTime12(b.booking_time),
        })),
        ...(n > 8 ? { footer: `${n - 8} more in your diary` } : {}),
      },
      work: [`Checked your diary for ${label}`],
      suggestions: [
        // Each booking Becca lists opens directly, labelled by who it's for —
        // the service is already in the answer above, the client is what a
        // provider scans for. Capped so the follow-up questions below stay
        // on screen instead of being pushed under a wall of cards.
        ...rows.slice(0, 4).map((booking) =>
          navChip(
            `booking-${booking.id}`,
            `${formatTime12(booking.booking_time)} · ${booking.customer_name ?? "Client"}`,
            "BookingDetail",
            { bookingId: booking.id },
          ),
        ),
        ...(rows.length > 4 ? [navChip("home", `See all ${rows.length} bookings`, "home")] : []),
        otherDayChip,
        askChip("forms", "Anyone missing a form?", "Who hasn't filled their form in?"),
        askChip("week", "How's my week looking?", "How's my week looking?"),
      ],
    };
  },
};

const weekAhead: Capability = {
  id: "pv.week",
  hat: "provider",
  describe: "How busy am I this week",
  thinking: ["Checking this week’s diary…", "Counting your bookings…"],
  phrases: [
    "this week", "how busy", "week ahead", "rest of the week", "next few days",
    "how's my week", "hows my week", "busy week", "what's my week like",
    "whats my week like", "coming week", "next 7 days", "how many this week",
    "my week", "week looking", "bookings this week", "booked this week",
  ],
  async run({ now }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    // One range query for the whole week, grouped client-side. Seven per-day
    // queries would be seven round trips for exactly the same rows.
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      return dateToYMD(d);
    });
    const rows = await getProviderBookingsByDateRange(
      profile.id,
      days[0]!,
      days[days.length - 1]!,
    );

    const byDate = new Map<string, number>();
    for (const r of rows) {
      byDate.set(r.booking_date, (byDate.get(r.booking_date) ?? 0) + 1);
    }
    const counts = days.map((ymd) => ({ ymd, count: byDate.get(ymd) ?? 0 }));
    const total = rows.length;

    if (total === 0) {
      return {
        text: "Nothing booked over the next 7 days.",
        suggestions: [
          askChip("waitlist", "Who's waiting?", "Who's on my waitlist?"),
          askChip("lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
          askChip("reach", "How's my reach?", "How many followers have I got?"),
        ],
      };
    }

    const busiest = [...counts].sort((a, b) => b.count - a.count)[0]!;
    return {
      text: oneOf(
        `**${total} booking${total !== 1 ? "s" : ""}** in total · busiest on **${dayLabel(busiest.ymd)}**.`,
        `Your busiest day is **${dayLabel(busiest.ymd)}**, out of ${total} booking${total !== 1 ? "s" : ""} this week.`,
        `${total} booking${total !== 1 ? "s" : ""} over the next 7 days, with **${dayLabel(busiest.ymd)}** the fullest.`,
      ),
      headline: { value: String(total), label: `booking${total !== 1 ? "s" : ""} in the next 7 days` },
      // One bar per day on a shared scale, so the shape of the week shows.
      card: {
        title: "NEXT 7 DAYS",
        meta: `Busiest ${dayLabel(busiest.ymd)}`,
        rows: counts.map((c) => ({
          title: dayLabel(c.ymd),
          tag: `${c.count}`,
          range: { min: 0, max: c.count },
          ...(c.ymd === busiest.ymd ? { highlight: true } : {}),
        })),
        scale: { min: 0, max: Math.max(1, busiest.count), labels: ["0", String(Math.max(1, busiest.count))] },
      },
      work: ["Checked your diary for the next 7 days"],
      suggestions: [
        navChip("home", "Open bookings", "home"),
        askChip("today", "Just today?", "What's on today?"),
        askChip("capacity", "Am I near my cap?", "Am I full today?"),
        askChip("waitlist", "Who's waiting?", "Who's on my waitlist?"),
      ],
    };
  },
};

/** A practical schedule insight: identifies quieter days, never imaginary slots. */
const scheduleGaps: Capability = {
  id: "pv.gaps",
  hat: "provider",
  describe: "Which upcoming days are quiet or have booking gaps",
  thinking: ["Checking the days ahead…", "Finding the quiet ones…"],
  phrases: [
    "where are my gaps", "where are the gaps", "my gaps", "quiet days",
    "quiet day", "empty days", "free days", "slow days", "days with space",
    "when am i quiet", "where can i fit someone in", "fill my diary",
    "any gaps", "gaps this week", "free slots", "free slot", "spare slots", "any space", "openings",
  ],
  async run({ now }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now);
      day.setDate(day.getDate() + index);
      return dateToYMD(day);
    });
    const rows = await getProviderBookingsByDateRange(profile.id, days[0]!, days[days.length - 1]!);
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.booking_date, (counts.get(row.booking_date) ?? 0) + 1);

    // A booking count is a dependable signal. We deliberately avoid calling a
    // day "free" at a particular time because hours, blocks and service
    // duration still decide that on the schedule screen.
    const quiet = days
      .map((ymd) => ({ ymd, count: counts.get(ymd) ?? 0 }))
      .filter((day) => day.count <= 1);

    if (quiet.length === 0) {
      return {
        text: "## Your next 7 days\nEvery day already has at least 2 bookings — your diary is looking healthy.",
        suggestions: [
          askChip("capacity", "Am I near my cap?", "Am I full today?"),
          navChip("schedule", "Open schedule", "schedule"),
        ],
      };
    }

    return {
      text:
        oneOf(
          `These ${quiet.length === 1 ? "day has" : "days have"} the most room in your next 7 days.`,
          `You’ve got ${quiet.length} quieter day${quiet.length !== 1 ? "s" : ""} coming up.`,
        ) + " Open your schedule to confirm the actual slots before offering one.",
      card: {
        title: "QUIETER DAYS",
        meta: "Next 7 days",
        rows: quiet.map((day) => ({
          title: dayLabel(day.ymd),
          detail: day.count === 0 ? "No bookings yet" : "1 booking",
        })),
      },
      work: ["Counted your bookings for the next 7 days", `Found ${quiet.length} with 1 or none`],
      suggestions: [
        navChip("schedule", "Open schedule", "schedule"),
        askChip("waitlist", "Who’s on my waitlist?", "Who's on my waitlist?"),
        askChip("lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
      ],
    };
  },
};

const waitlist: Capability = {
  id: "pv.waitlist",
  hat: "provider",
  describe: "Who's waiting on a cancellation",
  thinking: ["Checking your waitlist…"],
  phrases: [
    "waitlist", "waiting list", "cancellation list", "who's waiting",
    "whos waiting", "fill a gap", "anyone waiting", "who wants a slot",
    "my waitlist", "people waiting", "queue", "anyone on the list",
  ],
  async run(): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const entries = await getProviderWaitlist(profile.id);
    const waiting = entries.filter((e) => e.status === "waiting");

    if (waiting.length === 0) {
      return {
        text: "Nobody's waiting on a cancellation right now.",
        suggestions: [askChip("today", "What's on today?", "What's on today?")],
      };
    }

    // Name who's waiting and for what — "3 people are waiting" isn't
    // actionable, but "Sarah for a gel manicure" tells you whether the gap
    // you have is worth offering to anyone.
    return {
      text:
        oneOf(
          `${waiting.length} client${waiting.length !== 1 ? "s are" : " is"} waiting for a slot.`,
          `There’s ${waiting.length} on your waitlist.`,
        ) + " To offer one of them a slot, open your booking history and pick a time.",
      headline: { value: String(waiting.length), label: "waiting for a cancellation" },
      card: {
        title: "WAITLIST",
        rows: waiting.slice(0, 5).map((e) => ({
          title: e.user_name_snapshot ?? "A client",
          detail: e.service_name_snapshot ?? "",
        })),
        ...(waiting.length > 5 ? { footer: `${waiting.length - 5} more` } : {}),
      },
      work: ["Checked your waitlist"],
      suggestions: [
        navChip("history", "Invite from waitlist", "history"),
        askChip("gaps", "Where are my gaps?", "Where are my gaps this week?"),
      ],
    };
  },
};

const addClient: Capability = {
  id: "pv.add_client",
  hat: "provider",
  describe: "Save a new client in Clientele before their first booking",
  thinking: ["Checking the client details…"],
  phrases: [
    "add a client", "add client", "add a new client", "add new client", "add a cleint",
    "save a client", "create a client", "add a customer", "add to my client list",
  ],
  excludeWhen: /\b(?:bookings?|appointments?|waitlist|calendar|diary)\b/i,
  async run({ verbatimMessage, userId }) {
    const contact = parseClientContact(verbatimMessage);
    if (!contact) return {
      text: "Send the client's name, email and mobile number together, like this\n\nAlex Smith, alex@example.com, 07700 900123\n\nI'll ask you to check the details before saving.",
    };
    const provider = await getMyProviderProfile();
    if (!userId || !provider || provider.user_id !== userId) {
      return { text: "I couldn't verify your provider profile. Please sign in again." };
    }
    return {
      text: `Save **${contact.name}** to Clientele?\n\n${contact.email}\n${contact.phone}\n\nThis only saves a private contact. No appointment, account or invitation will be created.`,
      pendingAction: {
        id: `add-client-${Date.now()}`,
        describe: "Save this contact to Clientele",
        confirmLabel: "Save client",
        async run() {
          const saved = await addClientContact(provider.id, contact);
          return {
            text: saved ? `Saved **${contact.name}** to Clientele.` : "That email is already in Clientele. I left the existing details unchanged.",
            suggestions: [navChip("clients", "Open Clientele", "clients"), askChip("book", "Add a booking", "Add a booking")],
          };
        },
      },
    };
  },
};

const clientele: Capability = {
  id: "pv.clients",
  hat: "provider",
  describe: "My clients / clientele",
  thinking: ["Opening your client list…"],
  phrases: [
    "my clients", "clientele", "how many clients", "regulars", "client list",
    "customers", "my customers", "client base", "who are my clients",
    "how many customers", "my regulars", "client count",
    "best clients", "top clients", "most loyal",
  ],
  async run(): Promise<CapabilityResult> {
    const [members, provider] = await Promise.all([getProviderClientele(), getMyProviderProfile()]);
    const contacts = provider ? await getUnbookedContacts(provider.id, members) : [];
    const count = members.length + contacts.length;
    if (!count) return {
      text: "You haven't got any clients on record yet. You can save a client before their first booking.",
      suggestions: [askChip("add-client", "Add a client", "Add a client")],
    };
    return {
      text: `You've got ${count} client${count !== 1 ? "s" : ""} on record.`,
      headline: { value: String(count), label: `client${count !== 1 ? "s" : ""} on record` },
      work: ["Opened your client list"],
      suggestions: [
        askChip("lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
        askChip("add-client", "Add a client", "Add a client"),
        askChip("waitlist", "Anyone on my waitlist?", "Who's on my waitlist?"),
        navChip("clients", "Open Clientele", "clients"),
      ],
    };
  },
};

const inbox: Capability = {
  id: "pv.inbox",
  hat: "provider",
  describe: "Any unread messages",
  thinking: ["Checking your messages…"],
  phrases: [
    "messages", "inbox", "unread", "replies", "anyone messaged", "dm",
    "any messages", "unread messages", "has anyone messaged", "my inbox",
    "client messages", "anyone got in touch", "new messages",
    "enquiries", "enquiry", "inquiries",
    "message a client", "message my client", "message a customer", "text a client",
  ],
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    const convos = await getProviderConversations();
    const unread = convos.filter((c) => (c.unread_count_provider ?? 0) > 0);
    if (unread.length === 0) {
      return {
        text: `No unread messages. You've got ${convos.length} conversation${convos.length !== 1 ? "s" : ""} in total.`,
        suggestions: linkOnly
          ? [navChip("messages", "Open Inbox", "messages"), linkOnlyUpdatesChip, linkOnlyHoursChip]
          : [
            navChip("messages", "Open Inbox", "messages"),
            askChip("today", "What's on today?", "What's on today?"),
            askChip("forms", "Anyone missing a form?", "Who hasn't filled their form in?"),
          ],
      };
    }
    return {
      text: oneOf(
        `You've got ${unread.length} unread conversation${unread.length !== 1 ? "s" : ""}.`,
        `${unread.length} client${unread.length !== 1 ? "s are" : " is"} waiting on a reply.`,
      ),
      headline: { value: String(unread.length), label: `unread conversation${unread.length !== 1 ? "s" : ""}` },
      card: {
        title: "WAITING ON YOU",
        rows: unread.slice(0, 5).flatMap((c) =>
          c.client ? [{ title: c.client.name, tag: `${c.unread_count_provider} new` }] : []),
      },
      work: [`Checked your ${convos.length} conversation${convos.length !== 1 ? "s" : ""}`],
      suggestions: [
        ...unread.slice(0, 5).flatMap((conversation) => {
          const client = conversation.client;
          if (!client) return [];
          return [
            navChip(`conversation-${conversation.id}`, `Reply to ${client.name}`, "conversation", {
              conversationId: conversation.id,
              clientUserId: client.id,
              clientName: client.name,
            }),
          ];
        }),
        navChip("messages", "Open Inbox", "messages"),
        ...(linkOnly
          ? [linkOnlyUpdatesChip]
          : [
            askChip("waitlist", "Anyone on my waitlist?", "Who's on my waitlist?"),
            askChip("today", "What's on today?", "What's on today?"),
          ]),
      ],
    };
  },
};

const outstandingForms: Capability = {
  id: "pv.forms",
  hat: "provider",
  describe: "Which clients haven't filled their forms in",
  thinking: ["Checking your intake forms…", "Finding who hasn’t filled theirs in…"],
  phrases: [
    "forms", "intake", "consultation form", "not filled", "outstanding forms",
    "consent", "who hasn't filled", "who hasnt filled", "missing forms",
    "pending forms", "incomplete forms", "waiting on forms",
  ],
  async run(): Promise<CapabilityResult> {
    const forms = await getMyProviderIntakeForms();
    const pending = forms.filter((f) => f.status === "pending");
    if (pending.length === 0) {
      return {
        text: forms.length === 0
          ? "You haven't sent any forms to clients yet."
          : "Every form you've sent has been filled in.",
        suggestions: [
          askChip("today", "What's on today?", "What's on today?"),
          navChip("infopacks", "Manage Info Packs", "infopacks"),
        ],
      };
    }
    return {
      text: oneOf(
        `${pending.length} form${pending.length !== 1 ? "s haven't" : " hasn't"} been filled in yet.`,
        `Still waiting on ${pending.length} form${pending.length !== 1 ? "s" : ""} from clients.`,
      ),
      headline: { value: String(pending.length), label: `form${pending.length !== 1 ? "s" : ""} not filled in yet` },
      work: [`Checked the ${forms.length} form${forms.length !== 1 ? "s" : ""} you’ve sent`],
      suggestions: [
        navChip("home", "Open bookings", "home"),
        askChip("inbox", "Any unread messages?", "Any unread messages?"),
        navChip("infopacks", "Manage Info Packs", "infopacks"),
      ],
    };
  },
};

const lapsedClients: Capability = {
  id: "pv.lapsed",
  hat: "provider",
  describe: "Which clients haven't been back in a while",
  thinking: ["Opening your client list…", "Finding who hasn’t been back in a while…"],
  phrases: [
    "hasn't been back", "havent been back", "lapsed", "haven't seen",
    "havent seen", "win back", "not returned", "stopped coming", "quiet clients",
    "hasnt been back", "not been back",
  ],
  async run({ now }): Promise<CapabilityResult> {
    const members = await getProviderClientele();
    if (members.length === 0) {
      return {
        text: "You haven't got any clients on record yet.",
        suggestions: [
          askChip("reach", "How's my reach?", "How many followers have I got?"),
          navChip("services", "Check my services", "services"),
        ],
      };
    }

    // 8 weeks with no booking — long enough to be meaningful across most
    // beauty service cycles without flagging someone mid-routine.
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - 56);
    const cutoffYmd = dateToYMD(cutoff);

    const lapsed = members
      .filter((m) => m.last_booking_date && m.last_booking_date < cutoffYmd)
      .sort((a, b) => a.last_booking_date.localeCompare(b.last_booking_date));

    if (lapsed.length === 0) {
      return {
        text: "Nobody's drifted — every client on your books has been in within the last 8 weeks.",
        suggestions: [
          navChip("clients", "Open Clientele", "clients"),
          askChip("week", "How's my week?", "How busy am I this week?"),
        ],
      };
    }

    return {
      text: oneOf(
        `${lapsed.length} client${lapsed.length !== 1 ? "s haven't" : " hasn't"} been back in over 8 weeks.`,
        `${lapsed.length} regular${lapsed.length !== 1 ? "s" : ""} could do with a nudge: nothing booked in over 8 weeks.`,
      ),
      headline: { value: String(lapsed.length), label: "not back in over 8 weeks" },
      card: {
        title: "NOT BACK YET",
        meta: "Longest first",
        rows: lapsed.slice(0, 6).map((m) => ({
          title: m.customer_name,
          detail: `Last in ${dayLabel(m.last_booking_date)}`,
        })),
        ...(lapsed.length > 6 ? { footer: `${lapsed.length - 6} more` } : {}),
      },
      work: [`Checked when each of your ${members.length} client${members.length !== 1 ? "s" : ""} last came in`],
      suggestions: [
        navChip("clients", "Open Clientele", "clients"),
        askChip("reach", "How's my reach?", "How many followers have I got?"),
        navChip("messages", "Open Inbox", "messages"),
      ],
    };
  },
};

const myServices: Capability = {
  id: "pv.myservices",
  hat: "provider",
  describe: "What services and prices do I offer",
  thinking: ["Reading your services and prices…"],
  // Read-only phrasings only. An "edit"/"add"/"change" intent belongs to
  // `services`, which opens the editor — answering it with a price list is
  // technically responsive and practically useless.
  phrases: [
    "my services", "my prices", "my price list", "what do i charge",
    "my menu", "what do i offer", "my treatments", "how much do i charge",
    "list my services", "what are my prices",
    "what services do i", "services do i offer",
  ],
  excludeWhen: /\b(edit|add|change|update|remove|delete|new)\b/i,
  async run(): Promise<CapabilityResult> {
    const rows = await getMyProviderServices();
    const active = rows.filter((s) => s.is_active);

    if (active.length === 0) {
      return {
        text: "You haven't got any active services yet — add some so clients can book you.",
        suggestions: [
          navChip("services", "Add a service", "services"),
          navChip("schedule", "Set my hours", "schedule"),
        ],
      };
    }

    return {
      text: oneOf(
        `You've got ${active.length} active service${active.length !== 1 ? "s" : ""}.`,
        `${active.length} service${active.length !== 1 ? "s are" : " is"} live on your menu.`,
        `Here’s your menu: ${active.length} active service${active.length !== 1 ? "s" : ""}.`,
      ),
      card: {
        title: "YOUR MENU",
        meta: `${active.length} active`,
        rows: active.slice(0, 8).map((s) => ({
          title: s.name,
          detail: `${s.duration_minutes} min`,
          tag: s.price_max && s.price_max > s.price ? `${money(s.price)}–${money(s.price_max)}` : money(s.price),
        })),
        ...(active.length > 8 ? { footer: `${active.length - 8} more` } : {}),
      },
      work: ["Opened your services"],
      suggestions: [
        navChip("services", "Edit My Services", "services"),
        askChip("reviews", "How are my reviews?", "How are my reviews?"),
        askChip("capacity", "How's my capacity?", "Am I full today?"),
      ],
    };
  },
};

const providerNotifications: Capability = {
  id: "pv.notifications",
  hat: "provider",
  describe: "Any updates or notifications I've missed",
  thinking: ["Checking your notifications…"],
  phrases: [
    "notifications", "any updates", "have i missed", "anything new", "alerts",
    "what did i miss", "any news", "catch me up", "what's new", "whats new",
    "anything i should know", "any alerts",
  ],
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    const rows = await getMyNotifications("provider");
    const unread = rows.filter((n) => !n.is_read);
    if (unread.length === 0) {
      return {
        text: "Nothing new — you're all caught up.",
        suggestions: linkOnly
          ? [linkOnlyInboxChip, linkOnlyHoursChip, linkOnlyReachChip]
          : [
            askChip("today", "What's on today?", "What's on today?"),
            askChip("inbox", "Any unread messages?", "Any unread messages?"),
            askChip("week", "How's my week?", "How busy am I this week?"),
          ],
      };
    }
    return {
      text: oneOf(
        `${unread.length} unread update${unread.length !== 1 ? "s" : ""}.`,
        `Here’s what you’ve missed: ${unread.length} update${unread.length !== 1 ? "s" : ""}.`,
      ),
      card: {
        title: "UNREAD",
        meta: `${unread.length} new`,
        rows: unread.slice(0, 5).map((n) => ({ title: n.title, detail: n.message })),
        ...(unread.length > 5 ? { footer: `${unread.length - 5} more in Notifications` } : {}),
      },
      work: ["Checked your notifications"],
      suggestions: linkOnly
        // No booking chips: a link-only pro's bookings aren't held by
        // CERVICED, so there's no booking screen for them to open.
        ? [navChip("notifs", "Open Notifications", "Notifications"), linkOnlyInboxChip, linkOnlyHoursChip]
        : [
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
          navChip("notifs", "Open Notifications", "Notifications"),
          askChip("inbox", "Any unread messages?", "Any unread messages?"),
          askChip("today", "What's on today?", "What's on today?"),
        ],
    };
  },
};

const timeOff: Capability = {
  id: "pv.timeoff",
  hat: "provider",
  describe: "Am I off / what days have I blocked out",
  thinking: ["Checking your blocked-out days…"],
  phrases: [
    "day off", "days off", "time off", "am i off", "blocked out",
    "holiday", "annual leave", "closed on", "not working",
    "have i blocked", "days blocked", "blocked",
  ],
  async run({ now }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const blocked = await getProviderBlockedDates(profile.id);
    const todayYmd = dateToYMD(now);
    const upcoming = blocked
      .filter((b) => b.blocked_date >= todayYmd)
      .sort((a, b) => a.blocked_date.localeCompare(b.blocked_date));

    if (upcoming.length === 0) {
      return {
        text: "You haven't blocked out any upcoming days.",
        suggestions: [
          navChip("schedule", "Block out a day", "schedule"),
          askChip("hours", "What are my hours?", "What are my working hours?"),
          askChip("week", "How's my week?", "How busy am I this week?"),
        ],
      };
    }

    return {
      text: oneOf(
        `You've got ${upcoming.length} day${upcoming.length !== 1 ? "s" : ""} blocked out.`,
        `${upcoming.length} day${upcoming.length !== 1 ? "s" : ""} off coming up.`,
      ),
      card: {
        title: "DAYS OFF",
        meta: `${upcoming.length} coming up`,
        rows: upcoming.slice(0, 6).map((b) => ({
          title: dayLabel(b.blocked_date),
          ...(b.reason ? { detail: b.reason } : {}),
        })),
        ...(upcoming.length > 6 ? { footer: `${upcoming.length - 6} more` } : {}),
      },
      work: ["Checked your blocked-out days"],
      suggestions: [
        navChip("schedule", "Open Schedule", "schedule"),
        askChip("hours", "What are my hours?", "What are my working hours?"),
        askChip("week", "How's my week?", "How busy am I this week?"),
      ],
    };
  },
};

const myReviews: Capability = {
  id: "pv.reviews",
  hat: "provider",
  describe: "What are my clients saying / my rating",
  thinking: ["Reading your reviews…", "Working out your rating…"],
  phrases: [
    "my reviews", "my rating", "what are clients saying", "my feedback",
    "how am i rated", "my stars", "any new reviews", "what do clients say",
    // There's no way to reply to a review in the app, so these get that
    // said plainly, ahead of the reviews themselves.
    "reply to a review", "reply to reviews", "respond to a review", "reply to my reviews",
  ],
  async run({ rawMessage }): Promise<CapabilityResult> {
    const replyNote = /\b(?:reply|respond)\b/i.test(rawMessage)
      ? "You can't reply to reviews in CERVICED yet. "
      : "";
    const rows = await getMyProviderReviews();
    if (rows.length === 0) {
      return {
        text: `${replyNote}No reviews yet — they'll show up here once clients start leaving them.`,
        suggestions: [
          askChip("clients", "How many clients have I got?", "How many clients have I got?"),
          navChip("services", "Check my services", "services"),
        ],
      };
    }
    const avg = rows.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rows.length;
    const recent = rows.slice(0, 3).filter((r) => r.comment);
    return {
      text: replyNote + oneOf(
        `You're rated **${avg.toFixed(1)}★** from ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
        `Clients give you ${avg.toFixed(1)} out of 5, across ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
        `${avg.toFixed(1)}★ on average, from ${rows.length} review${rows.length !== 1 ? "s" : ""}.`,
      ),
      headline: { value: `${avg.toFixed(1)}★`, label: `from ${rows.length} review${rows.length !== 1 ? "s" : ""}` },
      ...(recent.length > 0
        ? {
          card: {
            title: "MOST RECENT",
            rows: recent.map((r) => ({
              title: "★".repeat(Math.max(1, Math.min(5, Math.round(r.rating ?? 0)))),
              detail: r.comment!,
            })),
          },
        }
        : {}),
      work: [`Read your ${rows.length} review${rows.length !== 1 ? "s" : ""}`],
      suggestions: [
        navChip("analytics", "Open Analytics", "analytics"),
        askChip("clients", "How many clients?", "How many clients have I got?"),
        askChip("reach", "How's my reach?", "How many followers have I got?"),
      ],
    };
  },
};

const myHours: Capability = {
  id: "pv.hours",
  hat: "provider",
  describe: "What are my working hours",
  thinking: ["Checking your working hours…"],
  phrases: [
    "my hours", "my working hours", "when am i open", "what time do i open",
    "what time do i close", "my opening hours", "my working days",
    "what time do i start", "when do i start", "when do i open", "what time do i finish", "when do i finish", "when do i close",
  ],
  excludeWhen: /\b(set|change|update|edit|add)\b/i,
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const rows = await getProviderAvailability(profile.id);
    const open = rows.filter((r) => !r.is_closed);

    if (open.length === 0) {
      if (linkOnly) {
        return {
          text: "You haven't set your opening hours yet. They show on your About tab, and you need them to go live.",
          suggestions: [navChip("schedule", "Set my hours", "schedule"), linkOnlyInboxChip],
        };
      }
      return {
        text: "You haven't set any working hours yet — clients can't book until you do.",
        suggestions: [
          navChip("schedule", "Set my hours", "schedule"),
          navChip("services", "Check my services", "services"),
        ],
      };
    }

    const days = open.sort((a, b) => a.day_of_week - b.day_of_week);
    return {
      text: oneOf(
        `You're open ${open.length} day${open.length !== 1 ? "s" : ""} a week.`,
        `You work ${open.length} day${open.length !== 1 ? "s" : ""} a week. Here are your hours:`,
      ),
      card: {
        title: "YOUR HOURS",
        meta: `${open.length} day${open.length !== 1 ? "s" : ""} a week`,
        rows: days.map((r) => ({
          title: DAY_NAMES_FULL[r.day_of_week] ?? "",
          tag: `${formatTime12(r.open_time)} – ${formatTime12(r.close_time)}`,
        })),
      },
      work: ["Checked your working hours"],
      suggestions: linkOnly
        ? [navChip("schedule", "Change my hours", "schedule"), linkOnlyInboxChip, linkOnlyUpdatesChip]
        : [
          navChip("schedule", "Change my hours", "schedule"),
          askChip("timeoff", "When am I off?", "What days off have I got?"),
          askChip("capacity", "What's my daily limit?", "Am I full today?"),
        ],
    };
  },
};

const myCapacity: Capability = {
  id: "pv.capacity",
  hat: "provider",
  describe: "How many bookings can I take a day / am I full",
  thinking: ["Checking your daily booking limit…"],
  phrases: [
    "how many bookings a day", "my daily limit", "am i full", "my capacity",
    "max bookings", "booking limit", "how many can i take", "fully booked",
    "bookings can i take", "how many bookings can i",
  ],
  async run({ now }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const [settings, todayCount] = await Promise.all([
      getProviderBookingCapSettings(profile.id),
      countProviderBookingsOnDate(profile.id, dateToYMD(now)),
    ]);

    const cap = settings.max_per_day;
    const acceptance = settings.auto_accept
      ? "Bookings are auto-accepted."
      : "You're approving bookings manually.";

    if (cap <= 0) {
      return {
        text: `You haven't set a daily limit — you'll take as many as fit your hours.\n\n${todayCount} booked today. ${acceptance}`,
        suggestions: [
          // The cap is enforced in Scheduling → Booking Rules, not
          // Automations. Sending providers there made this otherwise useful
          // action look broken because no daily-limit control exists there.
          navChip("booking-rules", "Set a daily limit", "bookingRules"),
          askChip("hours", "What are my hours?", "What are my working hours?"),
          askChip("week", "How's my week?", "How busy am I this week?"),
        ],
      };
    }

    const left = Math.max(0, cap - todayCount);
    return {
      headline: left === 0
        ? { value: "Full", label: `${todayCount} of ${cap} booked today` }
        : { value: `${left} left`, label: `of your ${cap} a day, today` },
      card: {
        title: "TODAY",
        stats: [
          { value: String(todayCount), label: "booked" },
          { value: String(cap), label: "daily limit" },
        ],
      },
      work: ["Checked your daily limit", "Counted today’s bookings"],
      text:
        `Your limit is **${cap} a day**. You've got ${todayCount} today — ` +
        (left === 0 ? "you're full." : `room for ${left} more.`) +
        `\n\n${acceptance}`,
      suggestions: [
        navChip("booking-rules", "Change daily limit", "bookingRules"),
        askChip("today", "What's on today?", "What's on today?"),
        askChip("waitlist", "Anyone waiting?", "Who's on my waitlist?"),
      ],
    };
  },
};

const myReach: Capability = {
  id: "pv.reach",
  hat: "provider",
  describe: "How many followers do I have / how many services",
  thinking: ["Counting your followers and services…"],
  phrases: [
    "my followers", "how many followers", "how many people follow me",
    "how many services do i have", "my reach", "my audience",
    "who follows me", "my following", "how visible am i",
    "how many people see me", "my profile reach", "am i getting seen",
    "saved me", "saved my profile", "bookmarked me",
  ],
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    if (linkOnly) {
      // No price list, so no service count to report.
      const followers = await getMyFollowerCount();
      return {
        text: `**${followers}** client${followers !== 1 ? "s" : ""} follow you.`,
        suggestions: [linkOnlyInboxChip, linkOnlyUpdatesChip],
      };
    }
    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };

    const [followers, serviceCount] = await Promise.all([
      getMyFollowerCount(),
      countProviderServices(profile.id),
    ]);

    return {
      text: oneOf(
        `**${followers}** client${followers !== 1 ? "s" : ""} follow you, and you're offering **${serviceCount}** service${serviceCount !== 1 ? "s" : ""}.`,
        `You've got **${followers}** follower${followers !== 1 ? "s" : ""} and **${serviceCount}** service${serviceCount !== 1 ? "s" : ""} on your menu.`,
      ),
      headline: { value: String(followers), label: `follower${followers !== 1 ? "s" : ""}` },
      work: ["Counted your followers", "Counted your services"],
      suggestions: [
        askChip("reviews", "What are they saying?", "What are my reviews?"),
        navChip("services", "My services", "services"),
      ],
    };
  },
};

/**
 * "share my profile link", "my qr code". The link is the one the QR sheet on
 * My Profile prints and Share sends (providerWebPageUrl), so Becca can just
 * give it rather than send them looking.
 */
const shareLink: Capability = {
  id: "pv.share_link",
  hat: "provider",
  describe: "What's my page link to share",
  thinking: ["Finding your page link…"],
  phrases: [
    "share my profile", "share my page", "share my link", "my profile link", "my page link",
    "link to my page", "link to my profile", "my link", "my qr", "qr code", "my website link",
  ],
  // Link-only pros too: the website page supports them (Book opens their own
  // booking site), so the link and its QR work. Their app has no My Profile,
  // so for them Becca's reply is the place to get it.
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile?.slug) {
      return {
        text: linkOnly
          ? "I couldn't load your page link just now. Try again in a moment."
          : "I couldn't load your page link just now. It's on My Profile — tap the QR button at the top.",
      };
    }
    const link = providerWebPageUrl(profile.slug).replace(/^https:\/\/(www\.)?/, "");
    return {
      text:
        `Your page link is **${link}**. ` +
        (profile.has_gone_live
          ? "It opens in any phone's browser, with or without the app."
          : "It starts working once your profile is live.") +
        (linkOnly ? "" : " To copy it or show your QR code, tap the QR button at the top of My Profile."),
      suggestions: [askChip("branding", "Change how my page looks", "Change my branding")],
    };
  },
};

const myAddress: Capability = {
  id: "pv.address",
  hat: "provider",
  describe: "What address are clients seeing",
  thinking: ["Checking the address clients see…"],
  phrases: [
    "my address", "what address", "my location", "where do clients think",
    "my studio address", "do clients see my address",
  ],
  async run(): Promise<CapabilityResult> {
    const address = await getMyProviderFullAddress();
    if (!address) {
      return {
        text: "You haven't set a full address yet — clients only see your general area.",
        suggestions: [
          navChip("services", "Set my address", "services"),
          navChip("policies", "Address-release policy", "policies"),
        ],
      };
    }
    // A provider reading their OWN address is the documented exception to the
    // private-fields rule. Release to clients is policy-gated server-side
    // (client_bookings view), which is why this states the policy rather than
    // implying the address is simply public.
    return {
      text:
        `Your full address is on file:\n\n${address}\n\n` +
        `Clients only see it once your address-release policy allows it — not at booking time by default.`,
      suggestions: [
        navChip("services", "Change it", "services"),
        navChip("policies", "Address-release policy", "policies"),
      ],
    };
  },
};

// Navigation-only capabilities. These stay because they're genuinely the right
// answer — the work happens on a dedicated screen, and Becca's job is to get
// the provider there in one tap rather than re-implement it in chat.

const availability: Capability = {
  id: "pv.availability",
  hat: "provider",
  describe: "Set working hours, days off, availability",
  thinking: ["Finding your availability settings…"],
  phrases: ["availability", "working hours", "day off", "time off", "holiday", "block out", "open hours", "close"],
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    if (linkOnly) {
      // Their schedule is Opening Hours only: no blocked dates, no slots.
      return {
        text: "Set your opening hours in Opening Hours. They show on your About tab. Days off and bookings are handled on your own booking site.",
        suggestions: [navChip("schedule", "Open Opening Hours", "schedule"), linkOnlyHoursChip],
      };
    }
    return {
      text: "Set your working hours, days off and availability in your schedule.",
      suggestions: [
        navChip("schedule", "Open Schedule", "schedule"),
        askChip("hours", "What are my hours?", "What are my working hours?"),
        askChip("timeoff", "When am I off?", "What days off have I got?"),
      ],
    };
  },
};

const services: Capability = {
  id: "pv.services",
  hat: "provider",
  describe: "Edit my services, prices, portfolio",
  thinking: ["Finding your services editor…"],
  phrases: [
    "my services", "my prices", "price list", "menu", "portfolio",
    "add a service", "edit profile", "my profile", "my listing",
    "my photos", "my portfolio", "my specialties", "my specialisms",
    "edit my services", "change my prices", "update my profile",
    "how does my profile look", "what do clients see",
  ],
  // Reads the shape of the provider's own listing before routing, so "edit my
  // services" answers with what there IS to edit rather than only where the
  // button lives. Everything here is the caller's own record.
  async run(): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) {
      return {
        text: "I couldn't load your provider profile just now.",
        suggestions: [navChip("services", "Open My Services", "services")],
      };
    }

    // Independent reads — run together rather than in sequence.
    const [rows, photos, specialties] = await Promise.all([
      getMyProviderServices(),
      getProviderPortfolio(profile.id),
      getProviderSpecialties(profile.id),
    ]);
    // Work gallery only. Venue/workspace shots aren't work a client browses —
    // they sit in Additional Information on the profile and never reach
    // Explore — so counting them here would both inflate the number and
    // silence the "no portfolio photos" gap for a provider whose gallery is
    // genuinely empty. getProviderPortfolio excludes them in SQL unless
    // includeVenue is asked for, which this count deliberately doesn't.
    const portfolio = photos.work;
    const active = rows.filter((s) => s.is_active);
    const inactive = rows.length - active.length;


    // The gaps are what a provider actually wants flagged: an empty portfolio
    // or no services is why a listing underperforms, and neither is obvious
    // from inside the editor.
    const gaps: string[] = [];
    if (active.length === 0) gaps.push("You've got no active services, so clients can't book you yet.");
    if (portfolio.length === 0) gaps.push("You haven't added any portfolio photos — listings with work shown get browsed far more.");
    if (specialties.length === 0) gaps.push("No specialities set, so you won't surface in those searches.");

    return {
      text: gaps.length > 0
        ? `${oneOf("A few things would help your listing:", "Your listing has some gaps worth filling:")}\n\n${gaps.map((g) => `- ${g}`).join("\n")}`
        : oneOf(
          `Your listing looks complete.${specialties.length > 0 ? ` You’re listed for ${specialties.slice(0, 4).join(", ")}.` : ""}`,
          `Nothing missing from your listing.${specialties.length > 0 ? ` Specialities: ${specialties.slice(0, 4).join(", ")}.` : ""}`,
        ),
      card: {
        title: "YOUR LISTING",
        ...(inactive > 0 ? { meta: `${inactive} service${inactive !== 1 ? "s" : ""} hidden` } : {}),
        stats: [
          { value: String(active.length), label: `active service${active.length !== 1 ? "s" : ""}` },
          { value: String(portfolio.length), label: `photo${portfolio.length !== 1 ? "s" : ""}` },
          { value: String(specialties.length), label: `specialit${specialties.length !== 1 ? "ies" : "y"}` },
        ],
      },
      work: ["Counted your services", "Counted your portfolio photos", "Checked your specialities"],
      layout: "cardFirst",
      suggestions: [
        navChip("services", "Edit My Services", "services"),
        ...(active.length > 0
          ? [askChip("prices", "What do I charge?", "What do I charge?")]
          : []),
        askChip("reviews", "How are my reviews?", "How are my reviews?"),
        askChip("reach", "What's my reach?", "How many followers have I got?"),
      ],
    };
  },
};

/** Weeks the weekly view looks back over. Inside getProviderBookings(90)'s window. */
const WEEKS_BACK = 8;

/**
 * pv.analytics asked by the week. Rolling 7-day weeks ending yesterday, the
 * same edge the 30-day figure uses, so "the past 7 days" is always a whole
 * week and never a Monday-morning near-zero. Counts bookings only: the money
 * boundary on pv.analytics applies here unchanged.
 */
function weeklyAnalytics(
  rows: { booking_date: string }[],
  todayYmd: string,
  cutoff: (days: number) => string,
): CapabilityResult {
  const weeks = Array.from({ length: WEEKS_BACK }, (_, i) => {
    const from = cutoff(7 * (i + 1));
    const to = i === 0 ? todayYmd : cutoff(7 * i);
    const count = rows.filter((b) => b.booking_date >= from && b.booking_date < to).length;
    return { from, count };
  }).reverse(); // oldest first, so the card reads as a trend

  const thisWeek = weeks[weeks.length - 1]!.count;
  const lastWeek = weeks[weeks.length - 2]!.count;
  const suggestions = [
    navChip("analytics", "Open Analytics", "analytics"),
    askChip("month", "And this month?", "How many bookings this month?"),
    askChip("week", "What's coming up?", "How busy am I this week?"),
  ];

  // A provider newer than eight weeks shouldn't have their average dragged
  // down by weeks before they started: only count weeks since the first booking.
  const firstBooking = rows.reduce<string | null>(
    (min, b) => (min == null || b.booking_date < min ? b.booking_date : min),
    null,
  );
  const weeksSoFar = weeks.filter((w, i) =>
    firstBooking != null && (i === weeks.length - 1 || weeks[i + 1]!.from > firstBooking),
  );
  const total = weeksSoFar.reduce((sum, w) => sum + w.count, 0);

  if (total === 0) {
    return {
      text:
        `No bookings in the past ${WEEKS_BACK} weeks, so there's no weekly pattern to read yet. ` +
        "Analytics has the full picture as it builds up.",
      suggestions,
    };
  }

  const trend =
    lastWeek === 0
      ? undefined
      : thisWeek > lastWeek
        ? `up from **${lastWeek}** the week before`
        : thisWeek < lastWeek
          ? `down from **${lastWeek}** the week before`
          : "level with the week before";
  const average = Math.round((total / weeksSoFar.length) * 10) / 10;
  const best = [...weeks].sort((a, b) => b.count - a.count)[0]!;
  const plural = (n: number) => `booking${n !== 1 ? "s" : ""}`;

  return {
    text:
      `**${thisWeek}** ${plural(thisWeek)} in the past 7 days${trend ? `, ${trend}` : ""}.` +
      (weeksSoFar.length > 1
        ? ` You average about **${average}** a week over the last ${weeksSoFar.length} weeks.`
        : "") +
      "\n\nEarnings and payment breakdowns are in Analytics — I only count bookings here.",
    headline: { value: String(thisWeek), label: `${plural(thisWeek)} in the past 7 days` },
    // One bar per week on a shared scale, so the shape of the last two months shows.
    card: {
      title: `LAST ${WEEKS_BACK} WEEKS`,
      meta: `About ${average} a week`,
      rows: weeks.map((w, i) => ({
        title: i === weeks.length - 1 ? "Past 7 days" : `From ${dayLabel(w.from)}`,
        tag: String(w.count),
        range: { min: 0, max: w.count },
        ...(w.from === best.from ? { highlight: true } : {}),
      })),
      scale: { min: 0, max: Math.max(1, best.count), labels: ["0", String(Math.max(1, best.count))] },
    },
    work: [`Counted your bookings week by week for the last ${WEEKS_BACK} weeks`],
    suggestions,
  };
}

const analytics: Capability = {
  id: "pv.analytics",
  hat: "provider",
  describe: "How my business is doing — booking volume and patterns",
  thinking: ["Looking through your bookings…", "Spotting the patterns…"],
  // "how many bookings can I take a day" is the daily cap (pv.capacity). Both
  // capabilities' phrases hit the 0.6 length cap and tied on registration order.
  excludeWhen: /\bcan i take\b/i,
  phrases: [
    "earnings", "revenue", "income", "analytics", "stats", "performance",
    "insights", "how am i doing", "how's business", "hows business",
    "how many bookings", "booking trends", "busiest day", "my numbers",
    "how was last month", "how many clients this month", "am i growing",
    "my busiest", "how many appointments",
    // Money, the same question "earnings" above already routes here.
    "how much did i make", "how much have i made", "made this month", "takings",
    "how much have i earned", "earned", "how much do i make",
    // The same question in the other ways people put it. Each of these got
    // "I didn't catch that": the list had "how am i doing" and nothing with a
    // word in the middle ("how WELL am i doing").
    "how well am i doing", "am i doing well", "how am i getting on",
    "how am i performing", "how's my business", "hows my business",
    "my business doing", "business going", "is business good",
    "how did i do", "how was my month", "how was this month",
    // Looking BACK at a week is this question, not the diary ahead (pv.week):
    // "how was my week" used to read the next 7 days.
    "how was my week", "how was this week", "how was last week",
    "how did last week go", "the week been", "last week",
    "weekly", "per week", "a week", "each week", "every week",
    "weekly bookings", "weekly stats", "weekly numbers",
  ],
  async run({ now, rawMessage }): Promise<CapabilityResult> {
    // MONEY BOUNDARY: this answers booking VOLUME and patterns only, and
    // never totals prices into an earnings figure. The app can only see what
    // its own processor handled — anything settled directly with the provider
    // is invisible here — so a "you've earned £X" answer would be wrong in a
    // way the provider couldn't detect. Analytics presents that distinction
    // properly, so anything about money routes there instead.
    // See BECCA_CAPABILITIES.md §2.2 and CLAUDE.md's payment rules.
    const rows = await getProviderBookings(90);

    if (rows.length === 0) {
      return {
        text:
          "You've had no bookings in the last 90 days, so there's no pattern to read yet. " +
          "Analytics has the full picture as it builds up.",
        suggestions: [
          navChip("analytics", "Open Analytics", "analytics"),
          askChip("services", "How's my listing?", "How does my profile look?"),
        ],
      };
    }

    const ymd = dateToYMD(now);
    const dayMs = 86_400_000;
    const cutoff = (days: number) => dateToYMD(new Date(now.getTime() - days * dayMs));

    // "How well am I doing weekly", "how was last week": the same question
    // asked by the week, so answer it by the week, from the rows already here.
    if (/\bweek(?:ly|s)?\b/i.test(rawMessage)) {
      return weeklyAnalytics(rows, ymd, cutoff);
    }

    const last30 = cutoff(30);
    const prev30 = cutoff(60);

    const inRange = (from: string, to: string) =>
      rows.filter((b) => b.booking_date >= from && b.booking_date < to).length;

    const recent = inRange(last30, ymd);
    const previous = inRange(prev30, last30);
    const completed = rows.filter((b) => b.status === "completed").length;
    const cancelled = rows.filter((b) => b.status === "cancelled").length;
    const noShows = rows.filter((b) => b.status === "no_show").length;

    // Distinct clients, not bookings — a repeat client shouldn't inflate this.
    const distinctClients = new Set(rows.map((b) => b.user_id).filter(Boolean)).size;

    // Busiest weekday across the whole window.
    const byDay = new Map<number, number>();
    for (const b of rows) {
      const day = new Date(`${b.booking_date}T00:00:00`).getDay();
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
    }
    const busiest = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];

    const trend =
      previous === 0
        ? undefined
        : recent > previous
          ? `up from **${previous}** the month before`
          : recent < previous
            ? `down from **${previous}** the month before`
            : `level with the month before`;

    return {
      text:
        oneOf(
          `**${recent}** booking${recent !== 1 ? "s" : ""} in the last 30 days${trend ? `, ${trend}` : ""}.`,
          `You’ve had ${recent} booking${recent !== 1 ? "s" : ""} this past month${trend ? `, ${trend}` : ""}.`,
        ) +
        "\n\nEarnings and payment breakdowns are in Analytics — I only count bookings here.",
      headline: { value: String(recent), label: `booking${recent !== 1 ? "s" : ""} in the last 30 days` },
      card: {
        title: "LAST 90 DAYS",
        stats: [
          { value: String(rows.length), label: `booking${rows.length !== 1 ? "s" : ""}` },
          { value: String(distinctClients), label: `client${distinctClients !== 1 ? "s" : ""}` },
          { value: String(completed), label: "completed" },
        ],
        rows: [
          ...(cancelled > 0 ? [{ title: "Cancelled", tag: String(cancelled) }] : []),
          ...(noShows > 0 ? [{ title: "No-shows", tag: String(noShows) }] : []),
          ...(busiest ? [{ title: "Busiest day", detail: DAY_NAMES_FULL[busiest[0]] ?? "", tag: `${busiest[1]} booking${busiest[1] !== 1 ? "s" : ""}` }] : []),
        ],
      },
      work: ["Looked through 90 days of bookings"],
      suggestions: [
        navChip("analytics", "Open Analytics", "analytics"),
        navChip("history", "Booking History", "history"),
        askChip("week", "How's my week?", "How busy am I this week?"),
        askChip("reviews", "What are people saying?", "What are clients saying?"),
        askChip("lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
      ],
    };
  },
};

const automations: Capability = {
  id: "pv.automations",
  hat: "provider",
  describe: "My deposit, cancellation and reschedule policies",
  thinking: ["Reading your booking policies…"],
  phrases: [
    "automation", "automations", "reminders", "deposit", "my deposit",
    "policy", "policies", "my policies", "auto message", "settings",
    "cancellation policy", "my cancellation policy", "reschedule policy",
    "do i take a deposit", "how much notice do i need", "notice period",
    "what's my policy", "whats my policy", "no show policy", "my terms",
  ],
  async run(): Promise<CapabilityResult> {
    const profile = await getMyProviderProfile();
    if (!profile) {
      return {
        text: "I couldn't load your provider profile just now.",
        suggestions: [navChip("policies", "Open Policies", "policies")],
      };
    }

    const policies = await getProviderBookingPoliciesById(profile.id);

    if (!policies) {
      return {
        text:
          "You haven't set any booking policies yet — no deposit, and no notice period for cancellations or reschedules. " +
          "Setting these protects you against late drop-outs.",
        suggestions: [
          navChip("policies", "Set my policies", "policies"),
          navChip("infopacks", "Info Packs", "infopacks"),
        ],
      };
    }

    // booking_policies is an untyped JSON blob, so every read is narrowed
    // rather than cast. A malformed/absent value must read as "not set"
    // instead of rendering "undefined" at a provider.
    const num = (key: string): number | undefined => {
      const raw = policies[key];
      const parsed = typeof raw === "string" ? parseInt(raw, 10) : raw;
      return typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0
        ? parsed
        : undefined;
    };
    const str = (key: string): string | undefined => {
      const raw = policies[key];
      return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
    };

    const depositRequired = policies["depositRequired"] === true;
    const depositAmount = num("depositAmount");
    const depositType = str("depositType");
    const cancelNotice = num("cancelNotice");
    const noticeSetting = str("rescheduleNotice");
    const rescheduleNotice = noticeSetting === "same_day" ? 0
      : /^(24|48|72)h$/.test(noticeSetting ?? "") ? Number.parseInt(noticeSetting!, 10) : undefined;
    const maxSetting = str("maxReschedules");
    const maxReschedules = maxSetting === "unlimited" ? "unlimited"
      : maxSetting === "1" || maxSetting === "2" ? maxSetting : undefined;
    const sameMonthOnly = str("rescheduleWithin") === "same_month";
    const noShowGrace = num("noShowGraceMinutes");

    const rows: { title: string; detail?: string; tag?: string }[] = [
      depositRequired && depositAmount != null
        ? { title: "Deposit", tag: depositType === "percentage" ? `${depositAmount}%` : money(depositAmount), detail: "to book" }
        : { title: "Deposit", detail: "Not required" },
      cancelNotice != null
        ? { title: "Cancellations", tag: `${cancelNotice}h`, detail: "notice" }
        : { title: "Cancellations", detail: "No notice period set" },
      rescheduleNotice != null || maxReschedules != null || sameMonthOnly
        ? {
          title: "Reschedules",
          ...(rescheduleNotice != null ? { tag: rescheduleNotice === 0 ? "Same day" : `${rescheduleNotice}h` } : {}),
          detail: [
            rescheduleNotice != null ? "notice" : undefined,
            maxReschedules != null ? `${maxReschedules === "unlimited" ? "unlimited moves" : `up to ${maxReschedules} per booking`}` : undefined,
            sameMonthOnly ? "new date in same month" : undefined,
          ].filter(Boolean).join(", "),
        }
        : { title: "Reschedules", detail: "No rescheduling limits set" },
      ...(noShowGrace != null ? [{ title: "No-shows", tag: `${noShowGrace} min`, detail: "marked after" }] : []),
    ];

    const note = str("depositNote") ?? str("cancelNote");

    return {
      text:
        oneOf("Here are your booking policies.", "These are the rules clients book under.") +
        (note ? `\n\nYou tell clients: "${note}"` : ""),
      card: { title: "BOOKING POLICIES", rows },
      work: ["Read your booking policies"],
      suggestions: [
        navChip("policies", "Edit my policies", "policies"),
        navChip("infopacks", "Info Packs", "infopacks"),
        askChip("capacity", "What's my booking cap?", "Am I full today?"),
      ],
    };
  },
};

const infoPacks: Capability = {
  id: "pv.infopacks",
  hat: "provider",
  describe: "Info packs, forms and message templates I send clients",
  thinking: ["Finding your info packs and templates…"],
  phrases: [
    "info pack", "info packs", "aftercare", "prep notes", "instructions",
    "prep info", "care instructions", "what i send clients", "my packs",
    "my forms", "my form library", "intake forms", "consent forms",
    "message templates", "my templates", "canned replies", "quick replies",
    "saved replies", "what forms do i have",
    "forms do i send", "what do i send",
  ],
  async run(): Promise<CapabilityResult> {
    // Both are self-scoped (own provider id resolved inside), and independent.
    const [forms, templates] = await Promise.all([
      getProviderFormLibrary(),
      getMyProviderMessageTemplates(),
    ]);

    if (forms.length === 0 && templates.length === 0) {
      return {
        text:
          "You haven't set up any forms or message templates yet. " +
          "Templates save you retyping the same replies, and forms collect what you need before a client arrives.",
        suggestions: [
          navChip("infopacks", "Open Info Packs", "infopacks"),
          navChip("automations", "Automations", "automations"),
        ],
      };
    }

    const lines: string[] = [];
    if (forms.length > 0) {
      // autoSend is the detail worth surfacing: a form that isn't auto-sent
      // only goes out if the provider remembers to send it manually.
      const auto = forms.filter((f) => f.autoSend).length;
      lines.push(
        `- **${forms.length}** form${forms.length !== 1 ? "s" : ""} in your library` +
          (auto > 0 ? ` (**${auto}** sent automatically)` : " — none sent automatically"),
      );
      lines.push(...forms.slice(0, 4).map((f) => `  - ${f.title}`));
    }
    if (templates.length > 0) {
      lines.push(`- **${templates.length}** message template${templates.length !== 1 ? "s" : ""}`);
      lines.push(...templates.slice(0, 4).map((t) => `  - ${t.label}`));
    }

    return {
      text: `## What you send clients\n${lines.join("\n")}`,
      suggestions: [
        navChip("infopacks", "Open Info Packs", "infopacks"),
        askChip("forms", "Anyone missing a form?", "Who hasn't filled their form in?"),
        navChip("automations", "Automations", "automations"),
      ],
    };
  },
};

const help: Capability = {
  id: "pv.help",
  hat: "provider",
  describe: "What can Becca do for my business",
  thinking: ["Getting my options ready…"],
  phrases: ["what can you do", "help", "how do you work", "what are you", "who are you"],
  fitsLinkOnly: true,
  async run({ linkOnly }): Promise<CapabilityResult> {
    if (linkOnly) {
      return {
        text:
          "## Your business assistant\n" +
          "I’m not perfect yet, but I can help with:\n" +
          "- **Messages** — unread messages from clients\n" +
          "- **Updates** — notifications you've missed\n" +
          "- **Opening hours** — what clients see on your About tab\n" +
          "- **Reach** — how many clients follow you\n\n" +
          "Your bookings, clients and prices live on your own booking site, so I can't see those. Ask a question, or choose a shortcut below.",
        suggestions: [linkOnlyInboxChip, linkOnlyUpdatesChip, linkOnlyHoursChip, linkOnlyReachChip],
      };
    }
    return {
      text:
        "## Your business assistant\n" +
        "I’m not perfect yet, but I can help with:\n" +
        "- **Diary & capacity** — today’s bookings, quieter days, working hours, days off and daily limits\n" +
        "- **Bookings** — requests waiting for you, and how to move, cancel, refund or add one\n" +
        "- **Clients** — client list, lapsed clients, waitlist and outstanding forms\n" +
        "- **Communication** — unread messages and notifications\n" +
        "- **Business setup** — services, prices, address, reviews, automations and info packs\n" +
        "- **Performance** — reach and a direct route to analytics\n\n" +
        "Ask a question, or choose a shortcut below.",
      suggestions: [
        askChip("today", "What's on today?", "What's on today?"),
        askChip("requests", "Any requests waiting?", "Any pending requests?"),
        askChip("week", "How's my week?", "How busy am I this week?"),
        askChip("gaps", "Where are my gaps?", "Where are my gaps this week?"),
        askChip("waitlist", "Who's on my waitlist?", "Who's on my waitlist?"),
        askChip("lapsed", "Who hasn't been back?", "Who hasn't been back in a while?"),
        askChip("reviews", "How are my reviews?", "How are my reviews?"),
        navChip("analytics", "Open Analytics", "analytics"),
      ],
    };
  },
};

// ==================== ACTING ON A BOOKING ====================
//
// "can i reschedule" was the first provider ask in the live miss log: Becca
// could describe a provider's diary but not help them change anything in it.
// These answer with the control that really does it, and open the bookings
// it applies to rather than a bare screen. Every label quoted here is the
// one on the provider's booking page (providerBookings.ts), and the money
// rules are the Help Centre's (helpCentre.providerFaq.lateFees/payouts).

type ProviderBookingAct = "reschedule" | "cancel" | "noShow" | "fee" | "refund" | "requests";

/** Which of the booking actions the ask is about. */
export function providerBookingAct(message: string): ProviderBookingAct {
  const m = message.toLowerCase();
  const noShow = /\bno[- ]?shows?\b|\b(?:did ?n[o']?t|never|not) (?:show|turn|come)|\bdidnt (?:show|turn|come)/.test(m);
  if (/\b(?:fees?|charge)\b/.test(m)) return "fee";
  if (noShow) return "noShow";
  if (/\brefund/.test(m)) return "refund";
  if (/\b(?:requests?|accept|decline|approve|pending)\b/.test(m)) return "requests";
  if (/\bcancel/.test(m)) return "cancel";
  return "reschedule";
}

type DiaryRow = Awaited<ReturnType<typeof getProviderUpcomingBookings>>[number];

function bookingChip(row: DiaryRow, params: Record<string, unknown> = {}) {
  return navChip(
    `booking-${row.id}`,
    `${dayLabel(row.booking_date)} · ${formatTime12Safe(row.booking_time) ?? row.booking_time} · ${row.customer_name ?? "Client"}`,
    "BookingDetail",
    { bookingId: row.id, ...params },
  );
}

function startHasPassed(row: DiaryRow, now: Date): boolean {
  const [h, m] = row.booking_time.split(":").map(Number);
  const [y, mo, d] = row.booking_date.split("-").map(Number);
  if (!y || !mo || !d || h === undefined || Number.isNaN(h)) return false;
  return new Date(y, mo - 1, d, h, m ?? 0).getTime() <= now.getTime();
}

/** Minutes from a booking's start to its end ("HH:MM:SS"); undefined if unknown. */
function bookingMinutes(start: string, end: string | null): number | undefined {
  if (!end) return undefined;
  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h === undefined || Number.isNaN(h) ? NaN : h * 60 + (m ?? 0);
  };
  const minutes = toMinutes(end) - toMinutes(start);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : undefined;
}

const SUGGEST_WINDOW_DAYS = 14;
const SUGGEST_DAYS = 3;
const SUGGEST_TIMES_PER_DAY = 3;

/**
 * Free times to move one booking to, found the way the reschedule sheet finds
 * them (the same availability check clients book against), and handed to the
 * sheet already filled in. The provider can still change them before sending.
 */
async function suggestRescheduleTimes(providerId: string, bookingId: string, now: Date): Promise<CapabilityResult> {
  const booking = await getBookingById(bookingId);
  const diaryChip = navChip("home", "See my diary", "home");
  if (!booking || booking.provider_id !== providerId) {
    return { text: "I couldn't find that booking just now.", suggestions: [diaryChip] };
  }
  const name = booking.customer_name ?? "your client";
  const openChip = navChip("view", "Open booking", "BookingDetail", { bookingId });
  if (booking.status !== "confirmed") {
    return { text: `${name}'s booking can't be moved right now. Open it to see what you can do.`, suggestions: [openChip] };
  }
  const pickOwn = navChip("pick", "Pick my own times", "BookingDetail", { bookingId, openReschedule: true });
  // A group booking moves as one, in its own sheet.
  if (booking.group_booking_id) {
    return {
      text: `## Move ${name}'s booking\nThis one's a group booking, so pick the new times in its own sheet.`,
      suggestions: [pickOwn],
    };
  }

  const minutes = bookingMinutes(booking.booking_time, booking.end_time ?? null);
  const currentTime = booking.booking_time.slice(0, 5);
  const found: RescheduleSlotDay[] = [];
  // A week at a time, in parallel, stopping once there's enough to offer:
  // most diaries have room in the first week, so the second is rarely read.
  for (let start = 0; start < SUGGEST_WINDOW_DAYS && found.length < SUGGEST_DAYS; start += 7) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(now);
      day.setDate(day.getDate() + start + i);
      return dateToYMD(day);
    });
    const perDay = await Promise.all(
      days.map((ymd) =>
        AvailabilityService.getAvailableSlotTimes(providerId, ymd, minutes, booking.service_id ?? undefined),
      ),
    );
    days.forEach((ymd, i) => {
      if (found.length >= SUGGEST_DAYS) return;
      const times = (perDay[i] ?? [])
        .filter((t) => /^\d{2}:\d{2}$/.test(t) && !(ymd === booking.booking_date && t === currentTime));
      if (times.length > 0) found.push({ date: ymd, times: spreadTimes(times, SUGGEST_TIMES_PER_DAY) });
    });
  }

  const service = booking.service_name_snapshot ? ` ${booking.service_name_snapshot}` : "";
  if (found.length === 0) {
    return {
      text: `## Move ${name}'s booking\nI couldn't find a free time in the next 2 weeks. You can still offer any time you like.`,
      suggestions: [pickOwn],
    };
  }
  return {
    text:
      `## Free times for ${name}\n` +
      `Here's when you're free for their${service}. Tap **Offer these times** and ${name} picks the one that suits. ` +
      "You can change them before you send.",
    card: {
      title: "FREE TIMES",
      meta: `Now ${dayLabel(booking.booking_date)}, ${formatTime12Safe(booking.booking_time) ?? currentTime}`,
      rows: found.map((day) => ({
        title: dayLabel(day.date),
        detail: day.times.map((t) => formatTime12Safe(t) ?? t).join(" · "),
      })),
    },
    work: ["Checked your free times for the next 2 weeks"],
    suggestions: [
      navChip("offer", "Offer these times", "BookingDetail", { bookingId, openReschedule: true, suggestedSlots: found }),
      pickOwn,
    ],
  };
}

const bookingAction: Capability = {
  id: "pv.booking_action",
  hat: "provider",
  describe: "Reschedule, cancel, refund or answer a booking",
  thinking: ["Checking your diary…"],
  phrases: [
    "reschedule", "move a booking", "move * booking", "move * appointment", "move a client",
    "change a booking", "change * booking",
    "cancel a booking", "cancel * booking", "cancel * appointment", "cancel on a client", "cancel a client",
    "no show", "no-show", "didnt show", "didn't show", "didnt turn up", "didn't turn up", "never showed",
    "late fee", "cancellation fee", "no show fee", "charge a client", "charge the client",
    "refund", "issue a refund", "refund a client",
    "pending requests", "booking requests", "any requests", "new requests",
    "accept a request", "accept a booking", "decline a request", "decline a booking",
    "confirm a booking", "approve a booking",
  ],
  async run({ rawMessage, now, selectedBookingId }): Promise<CapabilityResult> {
    const act = providerBookingAct(rawMessage);
    const historyChip = navChip("history", "Booking history", "history");

    if (act === "refund") {
      return {
        text:
          "## Refund a client\n" +
          "Open the booking, tap **⋯** and choose **Issue a refund**. You can refund all of it or just part.",
        suggestions: [historyChip, navChip("payments", "Payments & payouts", "payments")],
      };
    }

    const profile = await getMyProviderProfile();
    if (!profile) return { text: "I couldn't load your provider profile just now." };
    const today = dateToYMD(now);

    if (act === "noShow" || act === "fee") {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const rows = (await getProviderBookingsByDateRange(profile.id, dateToYMD(yesterday), today, 20))
        .filter((r) => (r.status === "confirmed" || r.status === "in_progress" || r.status === "no_show") && startHasPassed(r, now))
        .reverse()
        .slice(0, 4);
      const text = act === "noShow"
        ? "## No-show\nOpen the booking and tap **No Show**. If you have a no-show fee, you can charge it from the same booking."
        : "## Late or no-show fee\nOpen the booking and tap **Charge**. " +
          "You'll see it if your policies include that fee, and you've got 24 hours after the appointment ends.";
      return {
        text: rows.length > 0 ? `${text}\n\nYour latest appointments:` : text,
        suggestions: [
          ...rows.map((r) => bookingChip(r)),
          historyChip,
          navChip("policies", "Policies & Info", "policies"),
        ],
      };
    }

    const upcoming = await getProviderUpcomingBookings(profile.id, today, 30);

    if (act === "requests") {
      const requests = upcoming.filter((r) => r.status === "pending" && !startHasPassed(r, now));
      if (requests.length === 0) {
        return {
          text: "No requests waiting. You're all caught up.",
          suggestions: [
            askChip("today", "What's on today?", "What's on today?"),
            navChip("automations", "Auto-confirm settings", "automations"),
          ],
        };
      }
      const n = requests.length;
      return {
        text:
          `You've got **${n}** request${n === 1 ? "" : "s"} waiting. ` +
          `Open ${n === 1 ? "it" : "one"} to accept or decline.`,
        card: {
          title: "REQUESTS",
          meta: `${n} waiting`,
          rows: requests.slice(0, 8).map((r) => ({
            title: r.customer_name ?? "Client",
            detail: `${r.service_name_snapshot ?? "Booking"} · ${dayLabel(r.booking_date)}`,
            tag: formatTime12Safe(r.booking_time) ?? r.booking_time,
          })),
        },
        work: ["Checked your diary for requests"],
        suggestions: requests.slice(0, 4).map((r) => bookingChip(r)),
      };
    }

    // Reschedule and cancel act on bookings already accepted. A request is
    // answered, not moved, so it isn't offered here.
    const accepted = upcoming.filter((r) => r.status === "confirmed").slice(0, 4);

    if (act === "reschedule") {
      // One booking (tapped, or the only one coming up) gets real free times.
      const chosenId = selectedBookingId ?? (accepted.length === 1 ? accepted[0]!.id : undefined);
      if (chosenId) return suggestRescheduleTimes(profile.id, chosenId, now);
      if (accepted.length === 0) {
        return { text: "## Move a booking\nYou've got nothing coming up to move right now.", suggestions: [historyChip] };
      }
      return {
        text: "## Move a booking\nWhich one? I'll find you some free times.",
        suggestions: [
          ...accepted.map((r) =>
            askChip(
              `move-${r.id}`,
              `${dayLabel(r.booking_date)} · ${formatTime12Safe(r.booking_time) ?? r.booking_time} · ${r.customer_name ?? "Client"}`,
              `Reschedule ${r.customer_name ?? "this client"}'s booking`,
              { bookingId: r.id },
            ),
          ),
          navChip("home", "See my diary", "home"),
        ],
      };
    }

    const text = "## Cancel a booking\nOpen the booking and tap **Cancel Booking**. If it's still a request, tap **Decline Booking**.";
    if (accepted.length === 0) {
      return {
        text: `${text}\n\nYou've got nothing coming up right now.`,
        suggestions: [historyChip],
      };
    }
    return {
      text: `${text}\n\nYour next bookings:`,
      suggestions: [
        ...accepted.map((r) => bookingChip(r)),
        navChip("home", "See my diary", "home"),
      ],
    };
  },
};

const addBooking: Capability = {
  id: "pv.add_booking",
  hat: "provider",
  describe: "Add a booking myself, like a walk-in",
  thinking: ["Opening Add Booking…"],
  phrases: [
    "add a booking", "add booking", "add a booking for a client", "add a booking for", "book a new client", "add an appointment", "new booking for", "manual booking",
    "book a client in", "book in a client", "book someone in", "book a client", "book them in",
    "walk in", "walk-in", "walkin",
  ],
  async run({ rawMessage, now }) {
    return bookingReply(rawMessage, now)!;
  },
};

type AccountTopic = "password" | "logout" | "delete" | "live" | "verify" | "tax";

function accountTopic(message: string): AccountTopic {
  const m = message.toLowerCase();
  if (/\bpassword\b/.test(m)) return "password";
  if (/\b(?:delete|close|remove)\b.*\baccount\b/.test(m)) return "delete";
  if (/\blog ?out\b|\bsign ?out\b/.test(m)) return "logout";
  if (/\btax|\bhmrc\b|self[- ]assessment/.test(m)) return "tax";
  if (/\bverif|\bidentity\b|\bid\b/.test(m)) return "verify";
  return "live";
}

const account: Capability = {
  id: "pv.account",
  hat: "provider",
  describe: "My account: password, log out, going live, ID checks and tax",
  thinking: ["Finding that for you…"],
  fitsLinkOnly: true,
  phrases: [
    "change my password", "change password", "reset my password", "my password",
    "log out", "logout", "sign out",
    "delete my account", "delete account", "close my account",
    "go live", "going live", "get live", "am i live",
    "verify my id", "verify my identity", "id check", "identity check", "verification",
    "tax", "taxes", "hmrc", "self assessment",
  ],
  async run({ rawMessage, linkOnly }): Promise<CapabilityResult> {
    const topic = accountTopic(rawMessage);
    // Link-only pros get the directions without a button: the Profile tab is
    // theirs too, but only the full app's tab switch is covered by tests.
    const profileChip = linkOnly ? [] : [navChip("account", "Open Profile", "account")];
    switch (topic) {
      case "password":
        return {
          text: "## Change your password\nGo to **Profile**, then **Change Password**.",
          suggestions: linkOnly ? [] : [navChip("password", "Open Change Password", "changePassword")],
        };
      case "logout":
        return { text: "## Log out\nGo to **Profile** and tap **Log Out** at the bottom.", suggestions: profileChip };
      case "delete":
        return {
          text:
            "## Delete your account\nGo to **Profile**, then **Account Info**, and tap **Delete Account**. " +
            "It'll explain what happens before anything's deleted.",
          suggestions: linkOnly ? [] : [navChip("account-info", "Open Account Info", "accountInfo")],
        };
      case "verify":
        return {
          text:
            "## ID check\nThis happens when you set up getting paid. If anything else is needed, you'll see it in **Payments & payouts**.",
          suggestions: linkOnly ? [] : [navChip("payments", "Payments & payouts", "payments")],
        };
      case "tax":
        return {
          text:
            "## Tax\nYour tax is yours to sort. " +
            (linkOnly
              ? "We don't see bookings on your own booking site."
              : "We let HMRC know what you've earned through CERVICED each year, and everything you've been paid is in **Payments & payouts**."),
          suggestions: linkOnly ? [] : [navChip("payments", "Payments & payouts", "payments")],
        };
      default:
        return {
          text: linkOnly
            ? "## Going live\nYour Home screen shows what's left: your logo, About, opening hours and a portfolio photo. Once they're done, clients can find you."
            : "## Going live\nYour Home screen shows what's left to do. Once it's all done, clients can find you.",
          suggestions: linkOnly ? [] : [navChip("home", "Open Home", "home")],
        };
    }
  },
};

// Public menus only. Keep booking and profile actions on the client side.
const publicMenu: Capability = {
  id: "pv.public_menu",
  onlyWith: "provider",
  hat: "provider",
  fitsLinkOnly: true,
  describe: "What another named business publicly lists as its services",
  phrases: ["what does * do", "what does * offer", "what services does * offer"],
  thinking: ["Checking their public services…"],
  async run({ entities }) {
    const listing = entities.listing?.value;
    if (listing) {
      const page = await getDirectoryListingDetail(listing.id);
      if (!page) return { text: `I couldn't open ${listing.displayName}’s listing just now.` };
      const answer = listingAnswer(page, page.menu?.services.length ? "menu" : "overview", {});
      // The overview's profile row links to a client-only screen.
      if (answer.card?.rows) answer.card.rows = answer.card.rows.filter(row => !row.provider);
      return answer;
    }
    const provider = entities.provider?.value;
    const page = provider?.slug ? await getProviderBySlug(provider.slug) : null;
    if (!provider || !page) return { text: "I couldn't open that public menu just now." };
    const services = page.services ?? [];
    if (!services.length) return { text: `${provider.displayName} hasn't listed any services yet.` };
    return {
      text: `**${provider.displayName}** offers ${services.slice(0, 3).map(s => s.name).join(", ")}${services.length > 3 ? " and more" : ""}.`,
      card: {
        title: `${provider.displayName.toUpperCase()} · MENU`,
        rows: services.slice(0, 6).map(s => ({
          title: s.name ?? "Service",
          ...(s.price != null ? { tag: money(s.price) } : {}),
        })),
      },
    };
  },
};

export const PROVIDER_CAPABILITIES: Capability[] = [
  publicMenu,
  appNavigation,
  todaySchedule,
  weekAhead,
  scheduleGaps,
  waitlist,
  // Before `clientele`: "who hasn't been back" is a specific question that
  // would otherwise fall through to the generic client-count answer.
  lapsedClients,
  addClient,
  clientele,
  inbox,
  providerNotifications,
  outstandingForms,
  // Before `availability`: "am I off Friday" is answerable from real blocked
  // dates, whereas `availability` only routes to the schedule screen.
  timeOff,
  // Before `availability`: "what are my hours?" is answerable from the real
  // schedule rows; `availability` only routes to the editor.
  myHours,
  availability,
  // Before `services`: "what do I charge?" is answerable from the real
  // service rows, whereas `services` only routes to the editor screen.
  myServices,
  services,
  myReviews,
  myCapacity,
  myReach,
  shareLink,
  myAddress,
  analytics,
  automations,
  infoPacks,
  bookingAction,
  addBooking,
  account,
  help,
];
