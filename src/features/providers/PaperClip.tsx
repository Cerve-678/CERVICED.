import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

/** One bent wire: up the right side, over the top, down the left, round the
 *  foot, back up inside, over the smaller top and down to its other end. */
const WIRE = "M44 157 V24 A21 21 0 0 0 2 24 V166 A18 18 0 0 0 38 166 V44 A14.5 14.5 0 0 0 9 44 V138";
const VIEW_WIDTH = 46;
const VIEW_HEIGHT = 186;

/** How tall a paperclip of this width stands. */
export function paperClipHeight(width: number): number {
  return (width * VIEW_HEIGHT) / VIEW_WIDTH;
}

/** A silver wire paperclip, for holding a photo (Planner, and Custom's Paper Clips). The
 *  same silver on every page: a mid grey with a light run along it, so it
 *  reads over white paper, a black page and the photo alike. */
export function PaperClip({ width, style }: { width: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Svg width={width} height={paperClipHeight(width)} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} style={style} pointerEvents="none">
      <Path d={WIRE} stroke="#000000" strokeOpacity={0.16} strokeWidth={3.6} strokeLinecap="round" fill="none" transform="translate(1 1.4)" />
      <Path d={WIRE} stroke="#85888B" strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d={WIRE} stroke="#CDD0D3" strokeWidth={1.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
