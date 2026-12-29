// The look every section of Home shares, from the "the mix" mockup (owner,
// 2026-12-29: "make it accurate to the mockup"): sentence-case titles in
// the system font, bold at 22pt, a "See all" link in the accent colour, 30pt
// between sections and no rule under them, and white cards lifted by a soft
// shadow instead of a hairline border.

import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

/** Space above every section below the header. */
export const MIX_SECTION_GAP = 30;
/** Space between a section's title row and what's under it. */
export const MIX_TITLE_GAP = 12;
/** Home's page padding either side. */
export const MIX_PAGE_INSET = 16;

export const mixText = StyleSheet.create({
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  } satisfies TextStyle,
  link: {
    fontSize: 15,
    fontWeight: '400',
  } satisfies TextStyle,
});

const LIGHT_SHADOW: ViewStyle = {
  shadowColor: '#1C1018',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.06,
  shadowRadius: 9,
  elevation: 1,
};
const NO_SHADOW: ViewStyle = { shadowOpacity: 0, elevation: 0 };

/** The mockup's card lift: a soft shadow in light mode, none in dark. */
export function mixCardShadow(isDark: boolean): ViewStyle {
  return isDark ? NO_SHADOW : LIGHT_SHADOW;
}
