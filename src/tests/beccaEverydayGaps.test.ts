import { normalizeAsk } from "../services/becca/askNormaliser";
import { understand } from "../services/becca/matcher";
import { getCapability } from "../services/becca/registry";
import { isBeccaNavigationSuggestion } from "../services/becca/navigationContract";
import type { BeccaHat, CapabilityContext, ChatSuggestion } from "../services/becca/types";
import { BookingStatus, type ConfirmedBooking } from "../types/booking";
import { rescheduleCandidateDates } from "../utils/rescheduleWindow";
import {
  getBookingById,
  getProviderReschedulePolicyById,
  getMyProviderProfile,
  getProviderBookingsByDateRange,
  getProviderUpcomingBookings,
} from "../services/databaseService";
import { AvailabilityService } from "../services/AvailabilityService";
import { converse } from "../services/becca/engine";

jest.mock("../services/databaseService", () => ({
  getMyProviderProfile: jest.fn(),
  getProviderUpcomingBookings: jest.fn(),
  getProviderBookingsByDateRange: jest.fn(),
  getBookingById: jest.fn(),
  getProviderReschedulePolicyById: jest.fn(),
  getProviderReschedulePolicyByDisplayName: jest.fn(),
}));
jest.mock("../services/AvailabilityService", () => ({
  AvailabilityService: { getAvailableSlotTimes: jest.fn() },
}));

const mockedProfile = getMyProviderProfile as jest.Mock;
const mockedUpcoming = getProviderUpcomingBookings as jest.Mock;
const mockedRange = getProviderBookingsByDateRange as jest.Mock;
const mockedBooking = getBookingById as jest.Mock;
const mockedSlots = AvailabilityService.getAvailableSlotTimes as jest.Mock;
const mockedPolicy = getProviderReschedulePolicyById as jest.Mock;

/**
 * Everyday asks that got "I didn't catch that" on 2026-12-02, starting with a
 * provider's "can i reschedule" in the live miss log. Each one now goes to an
 * answer that points at the control that really does it.
 */
const route = (message: string, hat: BeccaHat) =>
  understand(normalizeAsk(message), {}, hat).capabilityId;

describe("a provider acting on a booking", () => {
  it.each([
    "can i reschedule",
    "move a booking",
    "can i move a clients appointment",
    "cancel a booking",
    "can i cancel on a client",
    "client didnt show up",
    "mark as no show",
    "charge a no show fee",
    "charge a late fee",
    "refund a client",
    "how do i refund",
    "any pending requests",
    "accept a request",
    "decline a request",
  ])("%p → pv.booking_action", (message) => {
    expect(route(message, "provider")).toBe("pv.booking_action");
  });

  it.each(["add a booking", "book a client in", "walk in"])("%p → pv.add_booking", (message) => {
    expect(route(message, "provider")).toBe("pv.add_booking");
  });

  it.each([
    "change my password",
    "log out",
    "delete my account",
    "go live",
    "verify my id",
    "tax",
  ])("%p → pv.account", (message) => {
    expect(route(message, "provider")).toBe("pv.account");
  });

  it.each([
    ["how much have i earned", "pv.analytics"],
    ["where is my money", "pv.app_navigation"],
    ["message a client", "pv.inbox"],
    ["who hasnt been back", "pv.lapsed"],
    ["reply to a review", "pv.reviews"],
    ["promo code", "pv.app_navigation"],
    ["make a discount", "pv.app_navigation"],
  ])("%p → %s", (message, capabilityId) => {
    expect(route(message, "provider")).toBe(capabilityId);
  });

  it.each([
    ["what's my cancellation policy", "pv.automations"],
    ["where do i set walk-ins", "pv.app_navigation"],
    ["any messages", "pv.inbox"],
    ["my reviews", "pv.reviews"],
    ["what's on today", "pv.today"],
  ])("leaves %p where it was", (message, capabilityId) => {
    expect(route(message, "provider")).toBe(capabilityId);
  });
});

describe("a client's everyday asks", () => {
  it.each([
    ["running late", "booking.running_late"],
    ["im going to be late", "booking.running_late"],
    ["how do i pay", "account.payments_help"],
    ["can i tip", "account.payments_help"],
    ["receipt", "account.payments_help"],
    ["my receipts", "account.payments_help"],
    ["gift card", "account.payments_help"],
    ["can i bring a friend", "account.payments_help"],
    ["my saved", "discover.saved"],
    ["book with the same person", "booking.rebook"],
    ["who's open today", "discover.available"],
    ["what should i do before", "booking.prep"],
  ])("%p → %s", (message, capabilityId) => {
    expect(route(message, "client")).toBe(capabilityId);
  });

  it.each([
    ["cancel my booking", "booking.cancel"],
    ["can i reschedule", "booking.reschedule"],
    ["my saved looks", "account.saved_looks"],
    ["my favourites", "discover.saved"],
  ])("leaves %p where it was", (message, capabilityId) => {
    expect(route(message, "client")).toBe(capabilityId);
  });
});

// ── What the new answers say and where they lead ──────────────────────────

const NOW = new Date("2026-12-02T15:00:00");

function ctx(
  hat: BeccaHat,
  message: string,
  bookings: ConfirmedBooking[] = [],
  extra: Partial<CapabilityContext> = {},
): CapabilityContext {
  return {
    entities: {},
    hat,
    rawMessage: message,
    verbatimMessage: message,
    bookings,
    now: NOW,
    ...extra,
  } as unknown as CapabilityContext;
}

function row(id: string, status: string, date: string, time: string, name: string) {
  return { id, status, booking_date: date, booking_time: time, customer_name: name, service_name_snapshot: "Lash lift" };
}

const navTargetsValid = (hat: BeccaHat, suggestions: ChatSuggestion[] = []) =>
  suggestions.every((s) => isBeccaNavigationSuggestion(hat, s));

describe("pv.booking_action", () => {
  const run = (message: string, extra: Partial<CapabilityContext> = {}) =>
    getCapability("pv.booking_action", "provider")!.run(ctx("provider", message, [], extra));

  beforeEach(() => {
    jest.resetAllMocks();
    mockedProfile.mockResolvedValue({ id: "prov-1" });
  });

  describe("moving a booking", () => {
    const amara = {
      id: "b1", provider_id: "prov-1", status: "confirmed", booking_date: "2026-12-03",
      booking_time: "10:00:00", end_time: "11:30:00", service_id: "svc-1",
      customer_name: "Amara", service_name_snapshot: "Lash lift", group_booking_id: null,
    };

    it("asks which booking when there's more than one, and never offers a request", async () => {
      mockedUpcoming.mockResolvedValue([
        row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara"),
        row("b3", "confirmed", "2026-12-05", "12:00:00", "Kemi"),
        row("b2", "pending", "2026-12-04", "11:00:00", "Jo"),
      ]);
      const result = await run("can i reschedule");
      expect(result.text).toMatch(/Which one/);
      const chips = result.suggestions ?? [];
      const choice = chips.find((s) => s.id === "move-b1");
      expect(choice?.data).toMatchObject({ bookingId: "b1" });
      // Tapping it comes back here, to the same booking.
      expect(route(String(choice?.data?.message), "provider")).toBe("pv.booking_action");
      expect(chips.some((s) => s.id === "move-b2")).toBe(false);
      expect(navTargetsValid("provider", chips)).toBe(true);
    });

    it("finds free times for the chosen booking and puts them in the sheet", async () => {
      mockedUpcoming.mockResolvedValue([]);
      mockedBooking.mockResolvedValue(amara);
      mockedSlots.mockImplementation(async (_p: string, ymd: string) =>
        ymd === "2026-12-03" ? ["09:00", "10:00", "12:00", "14:00", "16:00"]
          : ymd === "2026-12-05" ? ["11:00"]
          : ymd === "2026-12-06" ? ["13:00", "15:00"]
          : []);
      const result = await run("Reschedule Amara's booking", { selectedBookingId: "b1" });

      expect(mockedSlots).toHaveBeenCalledWith("prov-1", "2026-12-03", 90, "svc-1");
      expect(result.text).toMatch(/Free times for Amara/);
      const offer = (result.suggestions ?? []).find((s) => s.id === "offer");
      const slots = (offer?.data?.params as { suggestedSlots: { date: string; times: string[] }[] }).suggestedSlots;
      // Its own current time is never suggested, and times are spread out.
      expect(slots[0]).toEqual({ date: "2026-12-03", times: ["09:00", "14:00", "16:00"] });
      expect(slots.map((d) => d.date)).toEqual(["2026-12-03", "2026-12-05", "2026-12-06"]);
      expect(offer?.data).toMatchObject({ screen: "BookingDetail", params: { bookingId: "b1", openReschedule: true } });
      expect(navTargetsValid("provider", result.suggestions)).toBe(true);
    });

    it("goes straight to free times when only one booking is coming up", async () => {
      mockedUpcoming.mockResolvedValue([row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara")]);
      mockedBooking.mockResolvedValue(amara);
      mockedSlots.mockResolvedValue(["15:00"]);
      const result = await run("can i reschedule");
      expect(mockedBooking).toHaveBeenCalledWith("b1");
      expect(result.text).toMatch(/Free times for Amara/);
    });

    it("never reads another provider's booking", async () => {
      mockedUpcoming.mockResolvedValue([]);
      mockedBooking.mockResolvedValue({ ...amara, provider_id: "someone-else" });
      const result = await run("Reschedule Amara's booking", { selectedBookingId: "b1" });
      expect(result.text).toMatch(/couldn't find that booking/);
      expect(mockedSlots).not.toHaveBeenCalled();
    });

    it("says so when the next 2 weeks are full, and still lets them pick", async () => {
      mockedUpcoming.mockResolvedValue([]);
      mockedBooking.mockResolvedValue(amara);
      mockedSlots.mockResolvedValue([]);
      const result = await run("Reschedule Amara's booking", { selectedBookingId: "b1" });
      expect(result.text).toMatch(/couldn't find a free time/);
      expect(mockedSlots).toHaveBeenCalledTimes(14);
      expect((result.suggestions ?? []).map((s) => s.id)).toEqual(["pick"]);
    });

    it("leaves a group booking to its own sheet", async () => {
      mockedUpcoming.mockResolvedValue([]);
      mockedBooking.mockResolvedValue({ ...amara, group_booking_id: "g1" });
      const result = await run("Reschedule Amara's booking", { selectedBookingId: "b1" });
      expect(result.text).toMatch(/group booking/);
      expect(mockedSlots).not.toHaveBeenCalled();
    });

    it("hands a tapped booking through to the provider's answer", async () => {
      mockedUpcoming.mockResolvedValue([]);
      mockedBooking.mockResolvedValue(amara);
      mockedSlots.mockResolvedValue(["15:00"]);
      await converse({
        message: "Reschedule Amara's booking",
        hat: "provider",
        bookings: [],
        selectedBookingId: "b1",
        conversation: { entities: {} },
      } as Parameters<typeof converse>[0]);
      expect(mockedBooking).toHaveBeenCalledWith("b1");
    });
  });

  it("lists only the requests still waiting for an answer", async () => {
    mockedUpcoming.mockResolvedValue([
      row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara"),
      row("b2", "pending", "2026-12-04", "11:00:00", "Jo"),
    ]);
    const result = await run("any pending requests");
    expect(result.text).toMatch(/\*\*1\*\* request waiting\. Open it to accept or decline/);
    expect((result.suggestions ?? []).map((s) => s.id)).toContain("booking-b2");
    expect((result.suggestions ?? []).map((s) => s.id)).not.toContain("booking-b1");
  });

  it("says so plainly when no request is waiting", async () => {
    mockedUpcoming.mockResolvedValue([row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara")]);
    const result = await run("any pending requests");
    expect(result.text).toMatch(/No requests waiting/);
  });

  it("offers a no-show only for appointments that have already started", async () => {
    mockedRange.mockResolvedValue([
      row("past", "confirmed", "2026-12-02", "09:00:00", "Amara"),
      row("later", "confirmed", "2026-12-02", "18:00:00", "Jo"),
    ]);
    const result = await run("client didnt show up");
    expect(result.text).toMatch(/No Show/);
    const ids = (result.suggestions ?? []).map((s) => s.id);
    expect(ids).toContain("booking-past");
    expect(ids).not.toContain("booking-later");
  });

  it("points a refund at the booking's own menu", async () => {
    const result = await run("how do i refund");
    expect(result.text).toMatch(/Issue a refund/);
    expect(navTargetsValid("provider", result.suggestions)).toBe(true);
  });
});

describe("pv.add_booking and pv.account", () => {
  it("opens Add Booking, and mentions the walk-ins setting for a walk-in", async () => {
    const result = await getCapability("pv.add_booking", "provider")!.run(ctx("provider", "walk in"));
    expect(result.text).toMatch(/Walk-ins welcome/);
    expect(result.suggestions?.[0]?.data).toMatchObject({ screen: "addBooking" });
    expect(navTargetsValid("provider", result.suggestions)).toBe(true);
  });

  it.each([
    ["change my password", /Change Password/],
    ["log out", /Log Out/],
    ["delete my account", /Delete Account/],
    ["go live", /Home screen/],
    ["verify my id", /setting up getting paid|set up getting paid/],
    ["tax", /yours to sort/],
  ])("%p", async (message, expected) => {
    const result = await getCapability("pv.account", "provider")!.run(ctx("provider", message));
    expect(result.text).toMatch(expected);
    expect(navTargetsValid("provider", result.suggestions)).toBe(true);
  });
});

describe("booking.running_late and account.payments_help", () => {
  const upcoming = {
    id: "bk-1",
    providerId: "prov-uuid",
    providerName: "Lola Studio",
    serviceName: "Lash lift",
    status: BookingStatus.UPCOMING,
    bookingDate: "2026-12-02",
    bookingTime: "16:00",
    price: 40,
  } as unknown as ConfirmedBooking;

  it("opens the chat with the provider of the next booking", async () => {
    const result = await getCapability("booking.running_late", "client")!.run(ctx("client", "running late", [upcoming]));
    expect(result.text).toMatch(/Running late/);
    const chat = (result.suggestions ?? []).find((s) => s.data?.screen === "ProviderChat");
    expect(chat?.data?.params).toMatchObject({ providerDbId: "prov-uuid", providerName: "Lola Studio" });
    expect(navTargetsValid("client", result.suggestions)).toBe(true);
  });

  it("has nothing to tell anyone when there's no booking", async () => {
    const result = await getCapability("booking.running_late", "client")!.run(ctx("client", "running late"));
    expect(result.text).toMatch(/haven.t got anything booked/);
  });

  it.each([
    ["how do i pay", /check out/],
    ["can i tip", /2 days/],
    ["my receipts", /View Receipt/],
    ["gift card", /gift cards/],
    ["can i bring a friend", /just for you/],
  ])("%p", async (message, expected) => {
    const result = await getCapability("account.payments_help", "client")!.run(ctx("client", message));
    expect(result.text).toMatch(expected);
    expect(navTargetsValid("client", result.suggestions)).toBe(true);
  });
});

describe("booking.reschedule suggests the client's free times", () => {
  const lashLift = {
    id: "bk-1",
    providerId: "prov-uuid",
    providerName: "Lola Studio",
    serviceName: "Lash lift",
    serviceId: "svc-1",
    status: BookingStatus.UPCOMING,
    bookingDate: "2026-12-10",
    bookingTime: "10:00",
    price: 40,
  } as unknown as ConfirmedBooking;
  const run = (booking: ConfirmedBooking) =>
    getCapability("booking.reschedule", "client")!.run(ctx("client", "can i reschedule", [booking]));
  // The days the reschedule screen itself would check, in order.
  const days = rescheduleCandidateDates(lashLift.bookingDate, NOW);

  beforeEach(() => {
    jest.resetAllMocks();
    mockedPolicy.mockResolvedValue(null);
  });

  it("offers free times that open the reschedule screen with that time picked", async () => {
    mockedSlots.mockImplementation(async (_p: string, ymd: string) =>
      ymd === days[0] ? ["09:00", "11:00", "13:00", "15:00", "17:00"] : ymd === days[2] ? ["12:00"] : []);
    const result = await run(lashLift);
    expect(result.text).toMatch(/Free times with Lola Studio/);
    const first = (result.suggestions ?? []).find((s) => s.id === `time-${days[0]}`);
    expect(first?.data).toMatchObject({
      screen: "Reschedule",
      params: { bookingId: "bk-1", preselect: { date: days[0], time: "09:00" } },
    });
    expect(result.card?.rows?.[0]?.detail).toBe("09:00am · 1:00pm · 5:00pm");
    expect((result.suggestions ?? []).map((s) => s.id)).toContain("resched");
    expect(navTargetsValid("client", result.suggestions)).toBe(true);
  });

  it("keeps to the provider's same-month rule", async () => {
    mockedPolicy.mockResolvedValue({ sameMonthOnly: true });
    const nextMonth = days.find((d) => d.slice(0, 7) !== lashLift.bookingDate.slice(0, 7));
    const sameMonth = days.find((d) => d.slice(0, 7) === lashLift.bookingDate.slice(0, 7));
    mockedSlots.mockImplementation(async (_p: string, ymd: string) =>
      ymd === nextMonth || ymd === sameMonth ? ["10:30"] : []);
    const result = await run(lashLift);
    const dates = (result.card?.rows ?? []).map((r) => r.title);
    expect(dates).toHaveLength(sameMonth ? 1 : 0);
  });

  it("leaves a move that's already been asked for alone", async () => {
    const result = await run({ ...lashLift, rescheduleRequest: { status: "pending" } } as unknown as ConfirmedBooking);
    expect(result.text).toMatch(/already asked to move/);
    expect(mockedSlots).not.toHaveBeenCalled();
  });

  it("still lets them see every option when nothing's free soon", async () => {
    mockedSlots.mockResolvedValue([]);
    const result = await run(lashLift);
    expect(result.text).toMatch(/couldn.t see a free time/);
    expect((result.suggestions ?? [])[0]?.data).toMatchObject({ screen: "Reschedule", params: { bookingId: "bk-1" } });
  });
});
