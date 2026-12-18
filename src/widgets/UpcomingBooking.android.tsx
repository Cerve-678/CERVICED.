import { Column, Row, Text } from "@expo/ui/jetpack-compose";
import {
  background,
  cornerRadius,
  fillMaxSize,
  height,
  openURL,
  paddingAll,
  width,
} from "@expo/ui/jetpack-compose/modifiers";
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
    <Row
      modifiers={[
        fillMaxSize(),
        background("#FFFFFF"),
        cornerRadius(20),
        openURL("cerviced://widget/upcoming"),
      ]}
      verticalAlignment="center"
    >
      <Column modifiers={[width(5), height(110), background("#3F1E36")]} />
      <Column modifiers={[paddingAll(14)]} verticalArrangement="center">
        <Text
          color="#3F1E36"
          style={{ fontSize: 12, fontWeight: "900", letterSpacing: 1 }}
        >
          NEXT BOOKING
        </Text>
        <Row verticalAlignment="center">
          <Column
            modifiers={[background("#E5ECF4"), cornerRadius(12), paddingAll(8)]}
            horizontalAlignment="center"
          >
            <Text color="#3F1E36" style={{ fontSize: 30, fontWeight: "900" }}>
              {props.day}
            </Text>
            <Text color="#3F1E36" style={{ fontSize: 11, fontWeight: "800" }}>
              {props.month}
            </Text>
          </Column>
          <Column modifiers={[paddingAll(10)]}>
            <Text
              color="#3F1E36"
              style={{ fontSize: 17, fontWeight: "800" }}
              maxLines={1}
              overflow="ellipsis"
            >
              {props.service}
            </Text>
            <Text
              color="#644F60"
              style={{ fontSize: 12 }}
              maxLines={1}
              overflow="ellipsis"
            >
              {props.provider}
              {props.time ? ` · ${props.time}` : ""}
            </Text>
            <Text color="#3F1E36" style={{ fontSize: 10, fontWeight: "700" }}>
              {props.status}
            </Text>
          </Column>
        </Row>
      </Column>
    </Row>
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
