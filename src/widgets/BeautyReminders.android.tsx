import { Column, Row, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxHeight,
  fillMaxSize,
  openURL,
  paddingAll,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { BeautyRemindersProps } from "./widgetProps";

/** Look A, "Diary", for Android: the countdown and what's after it (4×2). */
const BeautyReminders = (props: BeautyRemindersProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";
  const rule = dark ? "#3A3238" : "#E8CBCF";

  return (
    <Row
      modifiers={[
        fillMaxSize(),
        background(bg),
        cornerRadius(22),
        paddingAll(16),
        openURL("cerviced://widget/reminders"),
      ]}
      verticalAlignment="center"
      horizontalArrangement={{ spacedBy: 14 }}
    >
      {props.count ? (
        <Column modifiers={[width(96)]}>
          <Text color={ink} style={{ fontSize: props.count === "today" ? 30 : 44, fontWeight: "900" }} maxLines={1}>
            {props.count}
          </Text>
          {props.unit ? <Text color={ink} style={{ fontSize: 13, fontWeight: "bold" }}>{props.unit}</Text> : null}
        </Column>
      ) : null}
      {props.count ? <Column modifiers={[width(1), fillMaxHeight(), background(rule)]} /> : null}
      <Column modifiers={[fillMaxHeight()]} verticalArrangement="spaceBetween">
        <Text color={ink} style={{ fontSize: 17, fontFamily: "serif" }}>{props.heading}</Text>
        <Column>
          <Text color={ink} style={{ fontSize: 17, fontWeight: "bold" }} maxLines={1} overflow="ellipsis">
            {props.lead}
          </Text>
          <Text color={soft} style={{ fontSize: 13 }} maxLines={1} overflow="ellipsis">
            {props.due}
          </Text>
        </Column>
        <Text color={soft} style={{ fontSize: 12 }} maxLines={1} overflow="ellipsis">
          {props.second ? `then ${props.second}` : " "}
        </Text>
      </Column>
    </Row>
  );
};

export default createWidget<BeautyRemindersProps>("BeautyReminders", BeautyReminders, {
  heading: "",
  count: "",
  unit: "",
  lead: "Open CERVICED",
  due: "What's due shows here",
  second: "",
});
