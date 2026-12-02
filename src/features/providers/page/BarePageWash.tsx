// src/features/providers/page/BarePageWash.tsx
//
// The backdrop of a page with no content area (pageStyles barePage: Typeset,
// Serenade). The sections sit straight on the page, so the page itself is the
// theme's background colour from top to foot: drawn over the theme's gradient, or
// over their background photo as a wash that leaves it faintly showing. The
// section inks are worked out from that colour, so they read all the way down.

import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { withAlpha } from "../../../constants/providerThemes";

/** How much of their photo still shows through the page colour. */
export const BARE_PAGE_PHOTO_WASH = 0.86;

export function BarePageWash({ colour, overPhoto, style }: { colour: string; overPhoto: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: overPhoto ? withAlpha(colour, BARE_PAGE_PHOTO_WASH) : colour }, style]}
    />
  );
}
