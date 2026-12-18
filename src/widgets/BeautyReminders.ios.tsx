import { HStack, Text, VStack } from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  padding,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget } from "expo-widgets";

type Props = { countdown: string; lead: string; due: string; second: string };

const BeautyReminders = (props: Props) => {
  "widget";
  return (
    <VStack
      alignment="leading"
      spacing={9}
      modifiers={[
        containerBackground("#3F1E36", "widget"),
        padding({ all: 14 }),
        widgetURL("cerviced://widget/reminders"),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 12, weight: "black" }),
          foregroundStyle("#FFFFFF"),
        ]}
      >
        NEXT UP
      </Text>
      <HStack spacing={12}>
        <Text
          modifiers={[
            font({ size: 27, weight: "black" }),
            foregroundStyle("#FFFFFF"),
          ]}
        >
          {props.countdown}
        </Text>
        <VStack alignment="leading" spacing={3}>
          <Text
            modifiers={[
              font({ size: 17, weight: "bold" }),
              foregroundStyle("#FFFFFF"),
            ]}
          >
            {props.lead}
          </Text>
          <Text modifiers={[font({ size: 12 }), foregroundStyle("#FFFFFF")]}>
            {props.due}
          </Text>
          {props.second ? (
            <Text modifiers={[font({ size: 11 }), foregroundStyle("#E5ECF4")]}>
              {props.second}
            </Text>
          ) : null}
        </VStack>
      </HStack>
      <Text
        modifiers={[
          font({ size: 10, weight: "bold" }),
          foregroundStyle("#FFFFFF"),
        ]}
      >
        SEE ALL ›
      </Text>
    </VStack>
  );
};

export default createWidget<Props>("BeautyReminders", BeautyReminders, {
  countdown: "✓",
  lead: "All clear",
  due: "Open Beauty Profile",
  second: "",
});
