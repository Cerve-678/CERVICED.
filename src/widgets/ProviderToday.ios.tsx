import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
  privacySensitive,
  shapes,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type { ProviderTodayProps } from "./widgetProps";

/**
 * A provider's day, in look A. Medium: who's next and the times after.
 * Large: the day as a list. Lock screen: who's next.
 *
 * Every service name is privacySensitive: iOS swaps it for a grey bar while
 * the phone is locked (lock screen, StandBy), so someone holding the phone
 * sees a first name and a time, never the treatment.
 */
const ProviderToday = (props: ProviderTodayProps, env: WidgetEnvironment) => {
  "widget";
  const dark = env.colorScheme === "dark";
  const bg = dark ? "#17151A" : "#FBF2EC";
  const ink = dark ? "#FBF2EC" : "#3F1E36";
  const soft = dark ? "#C9B4BA" : "#7A5F72";
  const rowBg = dark ? "#2A2128" : "#F1E1E3";
  const family = env.widgetFamily;

  if (family === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground(bg, "widget"), widgetURL(props.url)]}>
        <Text modifiers={[font({ size: 14, weight: "bold" }), lineLimit(1)]}>
          {props.nextTime ? `${props.nextTime} · ${props.nextName}` : props.nextName}
        </Text>
        <Text modifiers={[font({ size: 13 }), lineLimit(1), privacySensitive()]}>
          {props.nextService}
        </Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{props.count}</Text>
      </VStack>
    );
  }

  const header = (
    <HStack alignment="firstTextBaseline">
      <Text modifiers={[font({ size: family === "systemLarge" ? 22 : 18, design: "serif" }), foregroundStyle(ink)]}>
        {props.dayName}
      </Text>
      <Spacer />
      <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(soft)]}>{props.count}</Text>
    </HStack>
  );

  const next = (
    <HStack spacing={12}>
      {props.nextTime ? (
        <Text modifiers={[font({ size: 30, weight: "black" }), foregroundStyle(ink), lineLimit(1)]}>
          {props.nextTime}
        </Text>
      ) : null}
      <VStack alignment="leading" spacing={2}>
        <HStack spacing={6}>
          <Text modifiers={[font({ size: 16, weight: "bold" }), foregroundStyle(ink), lineLimit(1)]}>
            {props.nextName}
          </Text>
          {props.nextTag ? (
            <Text
              modifiers={[
                font({ size: 10, weight: "bold" }),
                foregroundStyle(ink),
                padding({ horizontal: 8, vertical: 2 }),
                background(rowBg, shapes.capsule()),
              ]}
            >
              {props.nextTag}
            </Text>
          ) : null}
        </HStack>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(soft), lineLimit(1), privacySensitive()]}>
          {props.nextService}
        </Text>
      </VStack>
      <Spacer />
    </HStack>
  );

  if (family === "systemLarge") {
    const row = (t: string, n: string, s: string) =>
      t ? (
        <HStack spacing={12} modifiers={[padding({ horizontal: 12, vertical: 8 })]}>
          <Text modifiers={[font({ size: 17, weight: "black" }), foregroundStyle(ink), frame({ width: 76, alignment: "leading" })]}>
            {t}
          </Text>
          <VStack alignment="leading" spacing={1}>
            <Text modifiers={[font({ size: 15, weight: "bold" }), foregroundStyle(ink), lineLimit(1)]}>{n}</Text>
            <Text modifiers={[font({ size: 12 }), foregroundStyle(soft), lineLimit(1), privacySensitive()]}>{s}</Text>
          </VStack>
          <Spacer />
        </HStack>
      ) : null;
    return (
      <VStack alignment="leading" spacing={10} modifiers={[containerBackground(bg, "widget"), widgetURL(props.url)]}>
        {header}
        <VStack modifiers={[padding({ horizontal: 12, vertical: 10 }), background(rowBg, shapes.roundedRectangle({ cornerRadius: 14 }))]}>
          {next}
        </VStack>
        {row(props.t1, props.n1, props.s1)}
        {row(props.t2, props.n2, props.s2)}
        {row(props.t3, props.n3, props.s3)}
        <Spacer />
        {props.more ? (
          <Text modifiers={[font({ size: 12, weight: "bold" }), foregroundStyle(soft)]}>{props.more}</Text>
        ) : null}
      </VStack>
    );
  }

  return (
    <VStack alignment="leading" spacing={0} modifiers={[containerBackground(bg, "widget"), widgetURL(props.url)]}>
      {header}
      <Spacer />
      {next}
      <Spacer />
      <Text modifiers={[font({ size: 12 }), foregroundStyle(soft), lineLimit(1)]}>{props.later}</Text>
    </VStack>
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
