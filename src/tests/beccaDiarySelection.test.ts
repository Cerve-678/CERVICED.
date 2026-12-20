import { converse } from "../services/becca/engine";
import { getProviderBookingsByDate, getProviderUpcomingBookings } from "../services/databaseService";

jest.mock("../services/databaseService", () => ({
  getMyProviderProfile: jest.fn(async () => ({ id: "owner" })),
  getProviderBookingsByDate: jest.fn(),
  getProviderUpcomingBookings: jest.fn(),
  searchProviders: jest.fn(async () => []),
}));

const say = (message: string) => converse({
  message, hat: "provider", bookings: [], now: new Date(2026, 10, 26, 12),
});
const booking = (id: string, time: string, status = "confirmed") => ({
  id, booking_date: "2026-11-26", booking_time: time, customer_name: id,
  service_name_snapshot: "Gel nails", status,
});

beforeEach(() => {
  jest.clearAllMocks();
  (getProviderBookingsByDate as jest.Mock).mockResolvedValue([
    booking("Anna", "09:00"), booking("Alex", "13:00"), booking("Sam", "16:00"),
  ]);
  (getProviderUpcomingBookings as jest.Mock).mockResolvedValue([
    booking("Anna", "09:00"), booking("Kim", "14:00", "pending"),
    { ...booking("Lee", "10:00"), booking_date: "2026-11-27", end_time: "10:45" },
  ]);
});

it.each([
  ["what time is my first client", "Anna"],
  ["who is my last appointment today", "Sam"],
  ["who is my next client today", "Alex"],
  ["who's next", "Lee"],
])("opens the exact booking for %s", async (ask, name) => {
  const { message } = await say(ask);
  expect(message.content).toContain(name);
  expect(message.suggestions?.[0]?.data).toMatchObject({ screen: "BookingDetail", params: { bookingId: name } });
  if (name === "Lee") expect(message.answer?.card?.rows?.[0]?.tag).toBe("45 min");
});

it("never presents a pending request as confirmed", async () => {
  (getProviderUpcomingBookings as jest.Mock).mockResolvedValue([booking("Kim", "14:00", "pending")]);
  const { message } = await say("my next appointment");
  expect(message.content).toContain("can't see a confirmed appointment");
  expect(message.content).not.toContain("Kim");
});
