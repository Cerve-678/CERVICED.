import { HStack, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  padding,
  shapes,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget } from "expo-widgets";

type Props = {
  day: string;
  month: string;
  service: string;
  provider: string;
  time: string;
  status: string;
};

const UpcomingBooking = (props: Props) => {
  "widget";
  return (
    <HStack
      spacing={0}
      modifiers={[
        containerBackground("#FFFFFF", "widget"),
        widgetURL("cerviced://widget/upcoming"),
      ]}
    >
      <VStack
        modifiers={[frame({ width: 5, height: 110 }), background("#3F1E36")]}
      >
        <Spacer />
      </VStack>
      <VStack
        alignment="leading"
        spacing={8}
        modifiers={[padding({ all: 14 })]}
      >
        <Text
          modifiers={[
            font({ size: 12, weight: "black" }),
            foregroundStyle("#3F1E36"),
          ]}
        >
          NEXT BOOKING
        </Text>
        <HStack spacing={12}>
          <VStack
            alignment="center"
            spacing={0}
            modifiers={[
              padding({ horizontal: 12, vertical: 6 }),
              background(
                "#E5ECF4",
                shapes.roundedRectangle({ cornerRadius: 12 }),
              ),
            ]}
          >
            <Text
              modifiers={[
                font({ size: 32, weight: "black" }),
                foregroundStyle("#3F1E36"),
              ]}
            >
              {props.day}
            </Text>
            <Text
              modifiers={[
                font({ size: 12, weight: "bold" }),
                foregroundStyle("#3F1E36"),
              ]}
            >
              {props.month}
            </Text>
          </VStack>
          <VStack alignment="leading" spacing={3}>
            <Text
              modifiers={[
                font({ size: 17, weight: "bold" }),
                foregroundStyle("#3F1E36"),
              ]}
            >
              {props.service}
            </Text>
            <Text modifiers={[font({ size: 12 }), foregroundStyle("#644F60")]}>
              {props.provider}
              {props.time ? ` · ${props.time}` : ""}
            </Text>
            <Text
              modifiers={[
                font({ size: 10, weight: "bold" }),
                foregroundStyle("#3F1E36"),
              ]}
            >
              {props.status}
            </Text>
          </VStack>
        </HStack>
      </VStack>
    </HStack>
  );
};

export default createWidget<Props>("UpcomingBooking", UpcomingBooking, {
  day: "—",
  month: "",
  service: "Open CERVICED",
  provider: "Your next appointment",
  time: "",
  status: "",
});
