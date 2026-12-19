// The provider's name in the bar at the top of their page once a client has
// scrolled down, in their own Business Name Font.
//
// Owner, 2026-12-19: "the header name in client side when they scroll" is cut
// off. The bar drew the name itself, as a plain title, and a phone's title
// cuts a script's loops and tall capitals off at the edge of its box, with no
// way to give it room. So a handwritten font is drawn as our own text, with
// the room its letters need (scriptRoom) as padding round it. Every other
// font keeps the phone's own title, unchanged.
import React from "react";
import { Dimensions, Text } from "react-native";
import { scriptRoom } from "../heroes/scriptRoom";

export const SCROLLED_HEADER_SIZE = 17;

/** What the bar shows: nothing at the top of the page, the name once
 *  scrolled, drawn by us in a handwritten font so nothing is cut off. */
export function scrolledHeaderTitle(
  name: string | null,
  fontFamily: string,
  color: string,
): string | (() => React.ReactNode) {
  if (!name) return "";
  const room = scriptRoom(fontFamily, SCROLLED_HEADER_SIZE);
  if (!room) return name;
  // The back chevron sits on the left and the page's buttons on the right.
  const maxWidth = Math.round(Dimensions.get("window").width * 0.56);
  return () => (
    <Text
      numberOfLines={1}
      accessibilityRole="header"
      style={{
        fontFamily,
        fontSize: SCROLLED_HEADER_SIZE,
        color,
        maxWidth,
        paddingHorizontal: room.across,
        paddingTop: room.up,
        paddingBottom: room.down,
      }}
    >
      {name}
    </Text>
  );
}
