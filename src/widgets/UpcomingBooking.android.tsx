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
import type { UpcomingBookingProps } from "./widgetProps";

/** Look A, "Diary", for Android. Same text as iOS; one size (4×2). */
const UpcomingBooking = (props: UpcomingBookingProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";
  const rule = dark ? "#3A3238" : "#E8CBCF";
  const chip = dark ? "#3F1E36" : "#E8CBCF";
  const chipInk = dark ? "#FBF2EC" : "#3F1E36";

  return (
    <Row
      modifiers={[
        fillMaxSize(),
        background(bg),
        cornerRadius(22),
        paddingAll(16),
        openURL("cerviced://widget/upcoming"),
      ]}
      verticalAlignment="center"
      horizontalArrangement={{ spacedBy: 14 }}
    >
      {props.day ? (
        <Column modifiers={[width(64), fillMaxHeight()]} verticalArrangement="spaceBetween">
          <Text color={soft} style={{ fontSize: 11, fontWeight: "bold" }}>{props.weekday}</Text>
          <Text color={ink} style={{ fontSize: 46, fontWeight: "900" }}>{props.day}</Text>
          <Text color={soft} style={{ fontSize: 11, fontWeight: "bold" }}>{props.month}</Text>
        </Column>
      ) : null}
      {props.day ? <Column modifiers={[width(1), fillMaxHeight(), background(rule)]} /> : null}
      <Column modifiers={[fillMaxHeight()]} verticalArrangement="spaceBetween">
        <Text color={soft} style={{ fontSize: 12 }}>your next appointment</Text>
        <Column>
          <Text color={ink} style={{ fontSize: 21, fontFamily: "serif" }} maxLines={2} overflow="ellipsis">
            {props.service}
          </Text>
          <Text color={soft} style={{ fontSize: 13 }} maxLines={1} overflow="ellipsis">
            {props.detail}
          </Text>
        </Column>
        {props.status ? (
          <Text
            color={chipInk}
            style={{ fontSize: 11, fontWeight: "bold" }}
            modifiers={[background(chip), cornerRadius(12), paddingAll(5)]}
          >
            {props.status}
          </Text>
        ) : (
          <Text color={soft} style={{ fontSize: 11 }}>{" "}</Text>
        )}
      </Column>
    </Row>
  );
};

export default createWidget<UpcomingBookingProps>("UpcomingBooking", UpcomingBooking, {
  weekday: "",
  day: "",
  month: "",
  service: "Open CERVICED",
  detail: "Your next appointment shows here",
  status: "",
});
