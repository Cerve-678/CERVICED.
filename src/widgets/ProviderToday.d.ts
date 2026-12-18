import type { WidgetEntry, ProviderTodayProps } from "./widgetProps";

/** Resolved per platform: ProviderToday.ios.tsx, ProviderToday.android.tsx, ProviderToday.web.ts. */
declare const ProviderToday: {
  updateSnapshot(props: ProviderTodayProps): void;
  updateTimeline(entries: WidgetEntry<ProviderTodayProps>[]): void;
};
export default ProviderToday;
