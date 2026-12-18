import {
  buildProviderTodayTimeline,
  buildRemindersTimeline,
  buildUpcomingTimeline,
  REMINDERS_CLEAR,
  UPCOMING_EMPTY,
  type ProviderBookingLike,
} from "../widgets/widgetProps";
import { parseWidgetLink } from "../widgets/widgetLinks";

// Friday 18 December 2026, 9:00 local.
const now = new Date(2026, 11, 18, 9, 0, 0);

describe("next appointment widget", () => {
  const candidates = [
    { date: "2026-12-22", time: "10:00:00", service: "Brow tint", provider: "Mia", status: "confirmed" },
    { date: "2026-12-18", time: "14:30:00", service: "Gel infill", provider: "Amara", status: "requested" },
    { date: "2026-12-17", time: "10:00:00", service: "Past", provider: "Old", status: "confirmed" },
  ];

  it("shows the soonest appointment still to come, with a big date", () => {
    const [first] = buildUpcomingTimeline(candidates, now);
    expect(first!.date).toEqual(now);
    expect(first!.props).toEqual({
      weekday: "FRI",
      day: "18",
      month: "DEC",
      service: "Gel infill",
      detail: "with Amara · 2:30pm",
      status: "requested",
    });
  });

  it("moves on to the next appointment once one has begun", () => {
    const entries = buildUpcomingTimeline(candidates, now);
    const after = entries.find((e) => e.date.getTime() === new Date(2026, 11, 18, 14, 31).getTime());
    expect(after?.props.service).toBe("Brow tint");
    expect(entries.at(-1)!.props).toEqual(UPCOMING_EMPTY);
  });

  it("has an empty state with nothing booked", () => {
    expect(buildUpcomingTimeline([], now)).toEqual([{ date: now, props: UPCOMING_EMPTY }]);
  });
});

describe("what's due widget", () => {
  it("counts the days to the soonest item, then names the next", () => {
    const [first] = buildRemindersTimeline(
      [
        { title: "Brow tint", dueOn: "2027-01-03", who: null },
        { title: "Lash infill", dueOn: "2026-12-22", who: "Mia" },
      ],
      now,
    );
    expect(first!.props).toEqual({
      heading: "you're due",
      count: "4",
      unit: "days",
      lead: "Lash infill",
      due: "22 Dec · Mia",
      second: "Brow tint · 3 Jan",
    });
  });

  it("counts down at each midnight without the app open", () => {
    const entries = buildRemindersTimeline([{ title: "Lash infill", dueOn: "2026-12-22" }], now);
    expect(entries).toHaveLength(8);
    expect(entries.map((e) => `${e.props.count} ${e.props.unit}`.trim())).toEqual([
      "4 days", "3 days", "2 days", "1 day", "today", "1 day ago", "2 days ago", "3 days ago",
    ]);
    expect(entries[5]!.props.heading).toBe("you're overdue");
  });

  it("is all clear with nothing due", () => {
    expect(buildRemindersTimeline([], now)[0]!.props).toEqual(REMINDERS_CLEAR);
  });
});

describe("provider's day widget", () => {
  const booking = (id: string, date: string, time: string, name: string | null, service: string, status = "confirmed"): ProviderBookingLike => ({
    id, booking_date: date, booking_time: time, customer_name: name, service_name_snapshot: service, status,
  });
  const bookings = [
    booking("b1", "2026-12-18", "08:00:00", "Ana Lopez", "Brows"),
    booking("b2", "2026-12-18", "11:00:00", "Jade Smith", "Lash lift", "pending"),
    booking("b3", "2026-12-18", "13:30:00", "Priya", "Brow lamination"),
    booking("b4", "2026-12-18", "15:00:00", null, "Classic lashes"),
    booking("b5", "2026-12-18", "17:15:00", "Ella", "Lash infill"),
    booking("b6", "2026-12-18", "18:30:00", "Zoe", "Lash infill"),
    booking("b7", "2026-12-19", "10:00:00", "Kim", "Nails"),
  ];

  it("shows today's count, the next client by first name, and who's after", () => {
    const [first] = buildProviderTodayTimeline(bookings, now);
    expect(first!.props).toMatchObject({
      dayName: "friday",
      count: "6 clients",
      nextTime: "11:00am",
      nextName: "Jade",
      nextService: "Lash lift",
      nextTag: "requested",
      later: "then 1:30pm, 3:00pm, 5:15pm",
      t1: "1:30pm", n1: "Priya", s1: "Brow lamination",
      n2: "A client",
      more: "+1 more",
      url: "cerviced://widget/today/b2/2026-12-18",
    });
  });

  it("rolls to the next client, to the end of the day, then to tomorrow", () => {
    const entries = buildProviderTodayTimeline(bookings, now);
    const at = (h: number, m: number) =>
      entries.find((e) => e.date.getTime() === new Date(2026, 11, 18, h, m).getTime())!.props;
    expect(at(11, 1).nextName).toBe("Priya");
    expect(at(18, 31).nextName).toBe("That's everyone");
    const tomorrow = entries.find((e) => e.date.getTime() === new Date(2026, 11, 19).getTime())!.props;
    expect(tomorrow).toMatchObject({ count: "1 client", nextName: "Kim", url: "cerviced://widget/today/b7/2026-12-19" });
  });

  it("says when nothing is booked", () => {
    expect(buildProviderTodayTimeline([], now)[0]!.props).toMatchObject({
      count: "nothing booked",
      nextTime: "",
      nextName: "A free day",
      url: "cerviced://widget/today",
    });
  });
});

describe("widget tap links", () => {
  it("reads each widget's link", () => {
    expect(parseWidgetLink("cerviced://widget/upcoming")).toEqual({ kind: "upcoming" });
    expect(parseWidgetLink("cerviced://widget/reminders")).toEqual({ kind: "reminders" });
    expect(parseWidgetLink("cerviced://widget/today")).toEqual({ kind: "today", bookingId: null, date: null });
    expect(parseWidgetLink("cerviced://widget/today/b2/2026-12-18")).toEqual({
      kind: "today",
      bookingId: "b2",
      date: "2026-12-18",
    });
  });

  it("ignores links that aren't from a widget", () => {
    expect(parseWidgetLink("cerviced://provider/amara")).toBeNull();
    expect(parseWidgetLink("cerviced://widget/other")).toBeNull();
    expect(parseWidgetLink("cerviced://widget/upcoming/b2/2026-12-18")).toBeNull();
  });
});
