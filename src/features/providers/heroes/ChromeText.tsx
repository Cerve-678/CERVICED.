// src/features/providers/heroes/ChromeText.tsx
//
// Chrome lettering, shared by the chrome page styles the owner picked on
// 2026-12-01 (Mercury first; Chrome Doll, Object, Sky Badge, Exhibition and
// Desktop build on it). The mockups lit a bevel with SVG lighting filters,
// which react-native-svg doesn't have, so the metal is built from layers
// instead, all in one <Svg>:
//   1. a soft shadow under it
//   2. the extruded side: copies set 1pt lower each, in a dark metal
//   3. an outline in a dark ink (left off for liquid metal)
//   4. a fat stroke in the same metal, so the letters swell like mercury
//   5. the metal fill: a vertical gradient with hard, banded reflections
//   6. a gloss across the top half, and a fine white rim
//   7. four-point glints
// Also the chrome parts around it: a chrome sheen for buttons and a liquid
// drop of metal.

import React, { useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient as SvgLinearGradient, Path, RadialGradient, Stop, Text as SvgText } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";

export type ChromeMetal = "mercury" | "silver";

/** The metal's reflections from the top of the letters to the foot: the
 *  mockups' gradients, kept exactly so every chrome style is one metal. */
export const CHROME_STOPS: Record<ChromeMetal, readonly (readonly [number, string])[]> = {
  // Liquid mercury: a room mirrored in a drop, light and dark bands.
  mercury: [[0, "#FFFFFF"], [0.16, "#C8CBD0"], [0.3, "#5E6268"], [0.42, "#F4F5F6"], [0.55, "#2A2C30"], [0.68, "#9A9EA4"], [0.84, "#FFFFFF"], [1, "#7C8086"]],
  // Polished silver: pale sky, a bright horizon, a black horizon line, a bright floor.
  silver: [[0, "#7D8894"], [0.2, "#E3E8ED"], [0.45, "#FFFFFF"], [0.5, "#1B1E22"], [0.6, "#5A626C"], [0.82, "#D2D8DE"], [1, "#FFFFFF"]],
};

/** A glint's centre as a share of the box's width and height, and its size in points. */
export type Glint = readonly [x: number, y: number, size: number];

/** The four-point star of a glint, centred on 0,0 with radius 10. */
const GLINT_PATH = "M0-10L1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2Z";

let nextId = 0;

export interface ChromeTextProps {
  text: string;
  fontFamily: string;
  /** The size it's drawn at when it fits; it shrinks to fit the width. */
  fontSize: number;
  /** About how wide one letter is, as a share of the size, for fitting (0.6 suits most faces). */
  advance?: number;
  align?: "center" | "left";
  metal?: ChromeMetal;
  /** Custom reflections (Chrome Doll's are tinted with the accent). */
  stops?: readonly (readonly [number, string])[];
  /** How far the letters swell, in points. */
  puff?: number;
  /** A dark ink outline round the letters, or none for liquid metal. */
  outline?: string | null;
  /** An outline in a metal instead of an ink (Chrome Doll: pink chrome rimmed in silver). */
  outlineMetal?: ChromeMetal | undefined;
  /** How deep the extruded side is, in points. */
  depth?: number;
  letterSpacing?: number;
  glints?: readonly Glint[];
  /** How tall the box is as a share of the size (taller for scripts with long tails). */
  lineRatio?: number;
  accessibilityLabel?: string;
}

/** Chrome lettering that fills its width, shrinking the size to fit. */
export function ChromeText({
  text,
  fontFamily,
  fontSize,
  advance = 0.6,
  align = "center",
  metal = "mercury",
  stops,
  puff = 0,
  outline = null,
  outlineMetal,
  depth = 3,
  letterSpacing = 0,
  glints = [],
  lineRatio = 1.3,
  accessibilityLabel,
}: ChromeTextProps) {
  const [width, setWidth] = useState(0);
  const [id] = useState(() => `chrome${nextId++}`);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  // Shrink to fit: the text's estimated width, plus the swell and the outline at each end.
  const room = Math.max(0, width - puff * 2 - 8);
  const estimate = text.length * (advance * fontSize + letterSpacing);
  const size = estimate > room && estimate > 0 ? Math.max(10, fontSize * (room / estimate)) : fontSize;
  const height = Math.ceil(size * lineRatio + depth + puff);
  const baseline = Math.round(size * (lineRatio - 0.3) + puff / 2);
  const x = align === "center" ? width / 2 : puff + 4;
  const anchor = align === "center" ? "middle" : "start";
  const metalStops = stops ?? CHROME_STOPS[metal];
  // The bands run across the letters, from their cap height to their foot.
  const top = baseline - size * 0.78;
  const foot = baseline + size * 0.06;
  // Glints keep their size relative to the letters when the text shrinks to fit.
  const glintScale = size / fontSize;

  const letters = (props: Record<string, unknown>, key: string, dy = 0) => (
    <SvgText
      key={key}
      x={x}
      y={baseline + dy}
      textAnchor={anchor}
      fontFamily={fontFamily}
      fontSize={size}
      letterSpacing={letterSpacing}
      strokeLinejoin="round"
      {...props}
    >
      {text}
    </SvgText>
  );

  const side: React.ReactNode[] = [];
  for (let i = depth; i >= 1; i--) {
    side.push(letters({ fill: `url(#${id}side)`, stroke: outline ?? `url(#${id}side)`, strokeWidth: puff + (outline || outlineMetal ? 3 : 0) }, `side${i}`, i));
  }

  return (
    <View
      style={[styles.box, { height }]}
      onLayout={onLayout}
      accessible
      accessibilityRole="header"
      accessibilityLabel={accessibilityLabel ?? text}
    >
      {width > 0 ? (
        <Svg width={width} height={height} style={styles.svg}>
          <Defs>
            <SvgLinearGradient id={`${id}metal`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
              {metalStops.map(([offset, colour]) => (
                <Stop key={offset} offset={offset} stopColor={colour} />
              ))}
            </SvgLinearGradient>
            {outlineMetal ? (
              <SvgLinearGradient id={`${id}rim`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
                {CHROME_STOPS[outlineMetal].map(([offset, colour]) => (
                  <Stop key={offset} offset={offset} stopColor={colour} />
                ))}
              </SvgLinearGradient>
            ) : null}
            <SvgLinearGradient id={`${id}side`} x1="0" y1={top} x2="0" y2={foot + depth} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor="#5A626B" />
              <Stop offset={1} stopColor="#0E1013" />
            </SvgLinearGradient>
            <SvgLinearGradient id={`${id}gloss`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
              <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0.55} />
              <Stop offset={0.4} stopColor="#FFFFFF" stopOpacity={0} />
            </SvgLinearGradient>
          </Defs>
          {/* A soft shadow under the metal. */}
          {letters({ fill: "#000000", fillOpacity: 0.14, stroke: "#000000", strokeOpacity: 0.14, strokeWidth: puff + 2 }, "shadow", depth + Math.max(1, Math.round(size * 0.04)))}
          {side}
          {outline || outlineMetal
            ? letters({ fill: "none", stroke: outlineMetal ? `url(#${id}rim)` : outline ?? undefined, strokeWidth: puff + Math.max(2, size * 0.07) }, "outline")
            : null}
          {letters({ fill: `url(#${id}metal)`, stroke: `url(#${id}metal)`, strokeWidth: puff }, "metal")}
          {letters({ fill: `url(#${id}gloss)` }, "gloss")}
          {/* The fine white rim only on letters that don't swell: on swollen
              ones it lands inside the metal and reads as an outline font. */}
          {puff === 0 ? letters({ fill: "none", stroke: "#FFFFFF", strokeOpacity: 0.7, strokeWidth: 0.8 }, "rim") : null}
          {glints.map(([gx, gy, s], i) => (
            <G key={`glint${i}`} transform={`translate(${gx * width} ${gy * height}) scale(${(s * glintScale) / 20})`}>
              <Path d={GLINT_PATH} fill="#FFFFFF" />
              <Circle r={1.6} fill="#FFFFFF" />
            </G>
          ))}
        </Svg>
      ) : null}
    </View>
  );
}

const SHEEN_COLOURS = ["#FFFFFF", "#E4E8EC", "#9EA7B1", "#5C646D", "#C9CFD6", "#FFFFFF"] as const;

/** A polished chrome sheen over a button or bar: bright top, a dark horizon,
 *  bright foot. Pass `colours` (six, top to foot) for a tinted chrome. */
export function ChromeSheen({ radius, colours = SHEEN_COLOURS }: { radius: number; colours?: readonly [string, string, string, string, string, string] }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}>
      <LinearGradient
        colors={colours}
        locations={[0, 0.38, 0.5, 0.52, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** The ink that reads on the chrome sheen. */
export const CHROME_INK = "#16181B";

/** A drop of liquid metal: a sphere of mercury with a hot highlight. */
export function ChromeDrop({ size }: { size: number }) {
  const [id] = useState(() => `drop${nextId++}`);
  const r = size / 2;
  return (
    <Svg width={size} height={size} pointerEvents="none">
      <Defs>
        <RadialGradient id={id} cx="0.34" cy="0.28" r="0.75" fx="0.34" fy="0.28">
          <Stop offset={0} stopColor="#FFFFFF" />
          <Stop offset={0.12} stopColor="#EEF1F4" />
          <Stop offset={0.36} stopColor="#9AA3AD" />
          <Stop offset={0.58} stopColor="#2B3036" />
          <Stop offset={0.74} stopColor="#7E8791" />
          <Stop offset={0.9} stopColor="#E9ECEF" />
          <Stop offset={1} stopColor="#B7BEC6" />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r - 0.5} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: "stretch" },
  svg: { overflow: "visible" },
});
