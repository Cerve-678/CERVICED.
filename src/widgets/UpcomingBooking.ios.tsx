import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  shapes,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { UpcomingBookingProps } from "./widgetProps";

/**
 * Look A, "Diary": linen (night in dark mode), the service in a serif, a big
 * date. The layout is compiled into its own bundle, so everything it uses
 * (colours included) has to live inside the function.
 */
const UpcomingBooking = (props: UpcomingBookingProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";
  const rule = dark ? "#3A3238" : "#E8CBCF";
  const chip = dark ? "#3F1E36" : "#E8CBCF";
  const chipInk = dark ? "#FBF2EC" : "#3F1E36";
  const empty = props.day === "";

  return (
    <HStack
      spacing={14}
      modifiers={[
        containerBackground(bg, "widget"),
        widgetURL("cerviced://widget/upcoming"),
      ]}
    >
      {empty ? null : (
        <HStack spacing={14}>
          <VStack alignment="leading" spacing={0} modifiers={[frame({ width: 64 })]}>
            <Text modifiers={[font({ size: 11, weight: "bold" }), foregroundStyle(soft)]}>
              {props.weekday}
            </Text>
            <Spacer />
            <Text modifiers={[font({ size: 50, weight: "black" }), foregroundStyle(ink)]}>
              {props.day}
            </Text>
            <Spacer />
            <Text modifiers={[font({ size: 11, weight: "bold" }), foregroundStyle(soft)]}>
              {props.month}
            </Text>
          </VStack>
          <VStack modifiers={[frame({ width: 1 }), background(rule)]}>
            <Spacer />
          </VStack>
        </HStack>
      )}
      <VStack alignment="leading" spacing={0}>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(soft)]}>
          your next appointment
        </Text>
        <Spacer />
        <Text
          modifiers={[
            font({ size: 22, design: "serif" }),
            foregroundStyle(ink),
            lineLimit(2),
          ]}
        >
          {props.service}
        </Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>
          {props.detail}
        </Text>
        <Spacer />
        {props.status ? (
          <Text
            modifiers={[
              font({ size: 11, weight: "bold" }),
              foregroundStyle(chipInk),
              padding({ horizontal: 10, vertical: 4 }),
              background(chip, shapes.capsule()),
            ]}
          >
            {props.status}
          </Text>
        ) : null}
      </VStack>
      <Spacer />
    </HStack>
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
