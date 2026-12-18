import type { WidgetEntry, BeautyRemindersProps } from "./widgetProps";

/** Resolved per platform: BeautyReminders.ios.tsx, BeautyReminders.android.tsx, BeautyReminders.web.ts. */
declare const BeautyReminders: {
  updateSnapshot(props: BeautyRemindersProps): void;
  updateTimeline(entries: WidgetEntry<BeautyRemindersProps>[]): void;
};
export default BeautyReminders;
