import { Column, Row, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  fillMaxWidth,
  openURL,
  paddingAll,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { ProviderTodayProps } from "./widgetProps";

/**
 * A provider's day, look A, for Android (4×2): who's next and the times after.
 * Android has no locked-phone redaction for widgets, so the home screen only:
 * this widget doesn't offer a lock-screen size there.
 */
const ProviderToday = (props: ProviderTodayProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";

  return (
    <Column
      modifiers={[fillMaxSize(), background(bg), cornerRadius(22), paddingAll(16), openURL(props.url)]}
      verticalArrangement="spaceBetween"
    >
      <Row modifiers={[fillMaxWidth()]} horizontalArrangement="spaceBetween">
        <Text color={ink} style={{ fontSize: 18, fontFamily: "serif" }}>{props.dayName}</Text>
        <Text color={soft} style={{ fontSize: 12, fontWeight: "bold" }}>{props.count}</Text>
      </Row>
      <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 12 }}>
        {props.nextTime ? (
          <Text color={ink} style={{ fontSize: 28, fontWeight: "900" }} maxLines={1}>{props.nextTime}</Text>
        ) : null}
        <Column>
          <Text color={ink} style={{ fontSize: 16, fontWeight: "bold" }} maxLines={1} overflow="ellipsis">
            {props.nextTag ? `${props.nextName} · ${props.nextTag}` : props.nextName}
          </Text>
          <Text color={soft} style={{ fontSize: 13 }} maxLines={1} overflow="ellipsis">
            {props.nextService}
          </Text>
        </Column>
      </Row>
      <Text color={soft} style={{ fontSize: 12 }} maxLines={1} overflow="ellipsis">
        {props.later || " "}
      </Text>
    </Column>
  );
};

export default createWidget<ProviderTodayProps>("ProviderToday", ProviderToday, {
  dayName: "today",
  count: "",
  nextTime: "",
  nextName: "Open CERVICED",
  nextService: "Your day shows here",
  nextTag: "",
  later: "",
  t1: "", n1: "", s1: "",
  t2: "", n2: "", s2: "",
  t3: "", n3: "", s3: "",
  more: "",
  url: "cerviced://widget/today",
});
