import { normalizeAsk } from "../services/becca/askNormaliser";
import { understand } from "../services/becca/matcher";
import { getCapability } from "../services/becca/registry";
import { isBeccaNavigationSuggestion } from "../services/becca/navigationContract";
import type { BeccaHat, CapabilityContext, ChatSuggestion } from "../services/becca/types";
import { BookingStatus, type ConfirmedBooking } from "../types/booking";
import {
  getMyProviderProfile,
  getProviderBookingsByDateRange,
  getProviderUpcomingBookings,
} from "../services/databaseService";

jest.mock("../services/databaseService", () => ({
  getMyProviderProfile: jest.fn(),
  getProviderUpcomingBookings: jest.fn(),
  getProviderBookingsByDateRange: jest.fn(),
}));

const mockedProfile = getMyProviderProfile as jest.Mock;
const mockedUpcoming = getProviderUpcomingBookings as jest.Mock;
const mockedRange = getProviderBookingsByDateRange as jest.Mock;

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

function ctx(hat: BeccaHat, message: string, bookings: ConfirmedBooking[] = []): CapabilityContext {
  return {
    entities: {},
    hat,
    rawMessage: message,
    verbatimMessage: message,
    bookings,
    now: NOW,
  } as unknown as CapabilityContext;
}

function row(id: string, status: string, date: string, time: string, name: string) {
  return { id, status, booking_date: date, booking_time: time, customer_name: name, service_name_snapshot: "Lash lift" };
}

const navTargetsValid = (hat: BeccaHat, suggestions: ChatSuggestion[] = []) =>
  suggestions.every((s) => isBeccaNavigationSuggestion(hat, s));

describe("pv.booking_action", () => {
  const run = (message: string) => getCapability("pv.booking_action", "provider")!.run(ctx("provider", message));

  beforeEach(() => {
    jest.resetAllMocks();
    mockedProfile.mockResolvedValue({ id: "prov-1" });
  });

  it("opens each upcoming booking straight into its reschedule sheet", async () => {
    mockedUpcoming.mockResolvedValue([
      row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara"),
      row("b2", "pending", "2026-12-04", "11:00:00", "Jo"),
    ]);
    const result = await run("can i reschedule");
    expect(result.text).toMatch(/Reschedule/);
    const chips = result.suggestions ?? [];
    const amara = chips.find((s) => s.id === "booking-b1");
    expect(amara?.data).toMatchObject({ screen: "BookingDetail", params: { bookingId: "b1", openReschedule: true } });
    // A request nobody has accepted yet can't be moved, only answered.
    expect(chips.some((s) => s.id === "booking-b2")).toBe(false);
    expect(navTargetsValid("provider", chips)).toBe(true);
  });

  it("lists only the requests still waiting for an answer", async () => {
    mockedUpcoming.mockResolvedValue([
      row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara"),
      row("b2", "pending", "2026-12-04", "11:00:00", "Jo"),
    ]);
    const result = await run("any pending requests");
    expect(result.text).toMatch(/\*\*1\*\* request waiting\. Open it/);
    expect(result.text).toMatch(/Confirm Booking/);
    expect((result.suggestions ?? []).map((s) => s.id)).toContain("booking-b2");
    expect((result.suggestions ?? []).map((s) => s.id)).not.toContain("booking-b1");
  });

  it("says so plainly when no request is waiting", async () => {
    mockedUpcoming.mockResolvedValue([row("b1", "confirmed", "2026-12-03", "10:00:00", "Amara")]);
    const result = await run("any pending requests");
    expect(result.text).toMatch(/No booking requests/);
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
    ["verify my id", /Stripe/],
    ["tax", /responsible for your own tax/],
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
    expect(result.text).toMatch(/don.t have an upcoming booking/);
  });

  it.each([
    ["how do i pay", /checkout/],
    ["can i tip", /48 hours/],
    ["my receipts", /View Receipt/],
    ["gift card", /gift cards/],
    ["can i bring a friend", /one person/],
  ])("%p", async (message, expected) => {
    const result = await getCapability("account.payments_help", "client")!.run(ctx("client", message));
    expect(result.text).toMatch(expected);
    expect(navTargetsValid("client", result.suggestions)).toBe(true);
  });
});
