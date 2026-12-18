import { Column, Row, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  openURL,
  paddingAll,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget } from "expo-widgets";

type Props = { countdown: string; lead: string; due: string; second: string };

const BeautyReminders = (props: Props) => {
  "widget";
  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background("#3F1E36"),
        cornerRadius(20),
        paddingAll(14),
        openURL("cerviced://widget/reminders"),
      ]}
      verticalArrangement="center"
    >
      <Text
        color="#FFFFFF"
        style={{ fontSize: 12, fontWeight: "900", letterSpacing: 1 }}
      >
        NEXT UP
      </Text>
      <Row verticalAlignment="center">
        <Text color="#FFFFFF" style={{ fontSize: 27, fontWeight: "900" }}>
          {props.countdown}
        </Text>
        <Column modifiers={[paddingAll(10)]}>
          <Text
            color="#FFFFFF"
            style={{ fontSize: 17, fontWeight: "800" }}
            maxLines={1}
            overflow="ellipsis"
          >
            {props.lead}
          </Text>
          <Text color="#FFFFFF" style={{ fontSize: 12 }}>
            {props.due}
          </Text>
          {props.second ? (
            <Text
              color="#E5ECF4"
              style={{ fontSize: 11 }}
              maxLines={1}
              overflow="ellipsis"
            >
              {props.second}
            </Text>
          ) : null}
        </Column>
      </Row>
      <Text color="#FFFFFF" style={{ fontSize: 10, fontWeight: "800" }}>
        SEE ALL ›
      </Text>
    </Column>
  );
};

export default createWidget<Props>("BeautyReminders", BeautyReminders, {
  countdown: "✓",
  lead: "All clear",
  due: "Open Beauty Profile",
  second: "",
});
