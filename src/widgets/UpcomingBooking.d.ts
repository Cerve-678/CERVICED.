import type { WidgetEntry, UpcomingBookingProps } from "./widgetProps";

/** Resolved per platform: UpcomingBooking.ios.tsx, UpcomingBooking.android.tsx, UpcomingBooking.web.ts. */
declare const UpcomingBooking: {
  updateSnapshot(props: UpcomingBookingProps): void;
  updateTimeline(entries: WidgetEntry<UpcomingBookingProps>[]): void;
};
export default UpcomingBooking;
