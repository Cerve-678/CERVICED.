import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { BeautyRemindersProps } from "./widgetProps";

/** Look A, "Diary". Small: the countdown alone. Medium: the countdown and the next thing after it. */
const BeautyReminders = (props: BeautyRemindersProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";
  const rule = dark ? "#3A3238" : "#E8CBCF";
  const small = env.widgetFamily === "systemSmall";

  const countdown = props.count ? (
    <HStack alignment="firstTextBaseline" spacing={6}>
      <Text
        modifiers={[
          font({ size: props.count === "today" ? 34 : 46, weight: "black" }),
          foregroundStyle(ink),
          lineLimit(1),
          minimumScaleFactor(0.6),
        ]}
      >
        {props.count}
      </Text>
      {props.unit ? (
        <Text modifiers={[font({ size: 13, weight: "bold" }), foregroundStyle(ink)]}>
          {props.unit}
        </Text>
      ) : null}
    </HStack>
  ) : null;

  if (small) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[containerBackground(bg, "widget"), widgetURL("cerviced://widget/reminders")]}
      >
        <Text modifiers={[font({ size: 15, design: "serif" }), foregroundStyle(ink)]}>
          {props.heading}
        </Text>
        <Spacer />
        {countdown}
        <Spacer />
        <Text modifiers={[font({ size: 13, weight: "bold" }), foregroundStyle(ink), lineLimit(1)]}>
          {props.lead}
        </Text>
        <Text modifiers={[font({ size: 11 }), foregroundStyle(soft), lineLimit(1)]}>
          {props.due}
        </Text>
      </VStack>
    );
  }

  return (
    <HStack
      spacing={14}
      modifiers={[containerBackground(bg, "widget"), widgetURL("cerviced://widget/reminders")]}
    >
      {countdown ? (
        <HStack spacing={14}>
          <VStack alignment="leading" spacing={0} modifiers={[frame({ width: 96 })]}>
            {countdown}
          </VStack>
          <VStack modifiers={[frame({ width: 1 }), background(rule)]}>
            <Spacer />
          </VStack>
        </HStack>
      ) : null}
      <VStack alignment="leading" spacing={0}>
        <Text modifiers={[font({ size: 17, design: "serif" }), foregroundStyle(ink)]}>
          {props.heading}
        </Text>
        <Spacer />
        <Text modifiers={[font({ size: 17, weight: "bold" }), foregroundStyle(ink), lineLimit(1)]}>
          {props.lead}
        </Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1)]}>
          {props.due}
        </Text>
        <Spacer />
        {props.second ? (
          <Text modifiers={[font({ size: 12 }), foregroundStyle(soft), lineLimit(1)]}>
            {`then ${props.second}`}
          </Text>
        ) : null}
      </VStack>
      <Spacer />
    </HStack>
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
