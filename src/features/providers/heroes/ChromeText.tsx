// src/features/providers/heroes/ChromeText.tsx
//
// Chrome lettering, shared by the chrome page styles the owner picked on
// 2026-12-01 (Mercury first; Chrome Doll, Object and Desktop build on it,
// and Custom's Silver Caps headings). The mockups lit a bevel with SVG lighting filters,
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
import Svg, { Circle, Defs, G, LinearGradient as SvgLinearGradient, Path, RadialGradient, Stop, Text as SvgText, TSpan } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useHeroNameCase } from "./heroNameCase";
import { DROP_CAP_SCALE } from "./NameText";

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

/** Words broken into at most `maxLines` lines, as evenly as they go: the
 *  split whose longest line is shortest, so a name sits as one block. */
export function balancedLines(text: string, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (maxLines <= 1 || words.length <= 1) return [words.join(" ")];
  let best: string[] = [words.join(" ")];
  let bestLongest = best[0]!.length;
  const tryFrom = (start: number, left: number, lines: string[]) => {
    if (left === 1 || start === words.length - 1) {
      const all = [...lines, words.slice(start).join(" ")];
      const longest = Math.max(...all.map(l => l.length));
      if (longest < bestLongest) { best = all; bestLongest = longest; }
      return;
    }
    for (let end = start + 1; end < words.length; end++) {
      tryFrom(end, left - 1, [...lines, words.slice(start, end).join(" ")]);
    }
    // Or stop here with what's left on one line.
    const all = [...lines, words.slice(start).join(" ")];
    const longest = Math.max(...all.map(l => l.length));
    if (longest < bestLongest) { best = all; bestLongest = longest; }
  };
  tryFrom(0, maxLines, []);
  return best;
}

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
  /** A rim in custom reflections instead of a stock metal (Chrome Doll's, without silver's dark horizon line). */
  outlineStops?: readonly (readonly [number, string])[] | undefined;
  /** How deep the extruded side is, in points. */
  depth?: number;
  letterSpacing?: number;
  glints?: readonly Glint[];
  /** How tall the box is as a share of the size (taller for scripts with long tails). */
  lineRatio?: number;
  /** How far under the last line's baseline the box reaches, as a share of
   *  the size. 0.3 suits most faces; a script whose y, g and j hang lower
   *  needs more or their tails are cut off (Chrome Doll's Parisienne: 0.45). */
  descent?: number;
  /** Lines it may break onto, at one shared size, when one line would shrink
   *  the letters below three quarters of `fontSize` (a long business name). */
  maxLines?: number;
  /** How wide a line is, in sizes, when the face's letters differ too much
   *  for one `advance` (a script's capitals against its small letters). */
  measure?: ((line: string) => number) | undefined;
  /** Points the drawing may run past its box on every side without being
   *  cropped, for swashes and tails that reach beyond the letters. The box,
   *  and so the layout, stays the same size. */
  bleed?: number;
  accessibilityLabel?: string;
  /** The business name (not a title): takes the drop cap when it's picked. */
  dropCap?: boolean;
}

/** The drop cap's parts and sizes for a chrome line, measured as ChromeText
 *  fits its lines: the first letter DROP_CAP_SCALE times the rest, which
 *  shrink so the line is no wider. */
function chromeDropCap(
  line: string,
  size: number,
  measure: ((line: string) => number) | undefined,
  advance: number,
): { lead: string; first: string; rest: string; restSize: number; capSize: number } | null {
  const letters = Array.from(line);
  const at = letters.findIndex(letter => /[\p{L}\p{N}]/u.test(letter));
  if (at < 0) return null;
  const first = letters[at] as string;
  const whole = measure ? measure(line) : letters.length * advance;
  const one = measure ? measure(first) : advance;
  const shrink = whole > 0 ? whole / (whole + (DROP_CAP_SCALE - 1) * one) : 1;
  const restSize = Math.floor(size * shrink * 10) / 10;
  return { lead: letters.slice(0, at).join(""), first, rest: letters.slice(at + 1).join(""), restSize, capSize: Math.round(restSize * DROP_CAP_SCALE) };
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
  outlineStops,
  depth = 3,
  letterSpacing = 0,
  glints = [],
  lineRatio = 1.3,
  descent = 0.3,
  maxLines = 1,
  measure,
  bleed = 0,
  accessibilityLabel,
  dropCap = false,
}: ChromeTextProps) {
  const capped = useHeroNameCase() === "dropCap" && dropCap;
  const [width, setWidth] = useState(0);
  const [id] = useState(() => `chrome${nextId++}`);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  // Shrink to fit: the text's estimated width, plus the swell and the outline at each end.
  const room = Math.max(0, width - puff * 2 - 8);
  const fit = (line: string) => {
    const estimate = measure
      ? measure(line) * fontSize + line.length * letterSpacing
      : line.length * (advance * fontSize + letterSpacing);
    return estimate > room && estimate > 0 ? Math.max(10, fontSize * (room / estimate)) : fontSize;
  };
  // A long name breaks onto more lines rather than shrinking to nothing.
  const lines = maxLines > 1 && fit(text) < fontSize * 0.75 ? balancedLines(text, maxLines) : [text];
  const fitted = Math.min(...lines.map(fit));
  // The drop cap (heroes/NameText): the first letter twice as tall and the
  // rest a little smaller, so the first line is no wider than it was; the box
  // grows by the big letter's reach above the line.
  const cap = capped ? chromeDropCap(lines[0] ?? "", fitted, measure, advance) : null;
  const size = cap ? cap.restSize : fitted;
  const above = cap ? Math.ceil((cap.capSize - cap.restSize) * 0.78) : 0;
  // Each further line sits a little under one size below the last.
  const lineStep = Math.round(size * (lineRatio - 0.32));
  const baseline = Math.round(size * (lineRatio - 0.3) + puff / 2) + above;
  // Down to the last line's descenders, and the outline, side and shadow under them.
  const height = Math.ceil(baseline + lineStep * (lines.length - 1) + size * descent + depth + puff / 2);
  const x = align === "center" ? width / 2 : puff + 4;
  const anchor = align === "center" ? "middle" : "start";
  const metalStops = stops ?? CHROME_STOPS[metal];
  // The bands run across each line's letters, from their cap height to their foot.
  const bandsFor = (line: number) => {
    const base = baseline + lineStep * line;
    return { top: base - size * 0.78, foot: base + size * 0.06 };
  };
  // Glints keep their size relative to the letters when the text shrinks to fit.
  const glintScale = size / fontSize;

  /** Every line in one layer; `props` takes the line's index, for its own gradients. */
  const letters = (props: (line: number) => Record<string, unknown>, key: string, dy = 0) =>
    lines.map((line, i) => (
      <SvgText
        key={`${key}-${i}`}
        x={x}
        y={baseline + lineStep * i + dy}
        textAnchor={anchor}
        fontFamily={fontFamily}
        fontSize={size}
        letterSpacing={letterSpacing}
        strokeLinejoin="round"
        {...props(i)}
      >
        {i === 0 && cap ? (
          <>
            {cap.lead}
            <TSpan fontSize={cap.capSize}>{cap.first}</TSpan>
            {cap.rest}
          </>
        ) : line}
      </SvgText>
    ));

  const side: React.ReactNode[] = [];
  for (let i = depth; i >= 1; i--) {
    side.push(letters(l => ({ fill: `url(#${id}side${l})`, stroke: outline ?? `url(#${id}side${l})`, strokeWidth: puff + (outline || outlineMetal ? 3 : 0) }), `side${i}`, i));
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
        <Svg
          width={width + bleed * 2}
          height={height + bleed * 2}
          style={[styles.svg, bleed > 0 && { position: "absolute", left: -bleed, top: -bleed }]}
        >
          <Defs>
            {lines.map((_, l) => {
              const { top, foot } = bandsFor(l);
              return (
                <React.Fragment key={l}>
                  <SvgLinearGradient id={`${id}metal${l}`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
                    {metalStops.map(([offset, colour]) => (
                      <Stop key={offset} offset={offset} stopColor={colour} />
                    ))}
                  </SvgLinearGradient>
                  {outlineMetal || outlineStops ? (
                    <SvgLinearGradient id={`${id}rim${l}`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
                      {(outlineStops ?? CHROME_STOPS[outlineMetal ?? "silver"]).map(([offset, colour]) => (
                        <Stop key={offset} offset={offset} stopColor={colour} />
                      ))}
                    </SvgLinearGradient>
                  ) : null}
                  <SvgLinearGradient id={`${id}side${l}`} x1="0" y1={top} x2="0" y2={foot + depth} gradientUnits="userSpaceOnUse">
                    <Stop offset={0} stopColor="#5A626B" />
                    <Stop offset={1} stopColor="#0E1013" />
                  </SvgLinearGradient>
                  <SvgLinearGradient id={`${id}gloss${l}`} x1="0" y1={top} x2="0" y2={foot} gradientUnits="userSpaceOnUse">
                    <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0.55} />
                    <Stop offset={0.4} stopColor="#FFFFFF" stopOpacity={0} />
                  </SvgLinearGradient>
                </React.Fragment>
              );
            })}
          </Defs>
          <G transform={bleed > 0 ? `translate(${bleed} ${bleed})` : undefined}>
          {/* A soft shadow under the metal. */}
          {letters(() => ({ fill: "#000000", fillOpacity: 0.14, stroke: "#000000", strokeOpacity: 0.14, strokeWidth: puff + 2 }), "shadow", depth + Math.max(1, Math.round(size * 0.04)))}
          {side}
          {outline || outlineMetal || outlineStops
            ? letters(l => ({ fill: "none", stroke: outlineMetal || outlineStops ? `url(#${id}rim${l})` : outline ?? undefined, strokeWidth: puff + Math.max(2, size * 0.07) }), "outline")
            : null}
          {letters(l => ({ fill: `url(#${id}metal${l})`, stroke: `url(#${id}metal${l})`, strokeWidth: puff }), "metal")}
          {letters(l => ({ fill: `url(#${id}gloss${l})` }), "gloss")}
          {/* The fine white rim only on letters that don't swell: on swollen
              ones it lands inside the metal and reads as an outline font. */}
          {puff === 0 ? letters(() => ({ fill: "none", stroke: "#FFFFFF", strokeOpacity: 0.7, strokeWidth: 0.8 }), "rim") : null}
          {glints.map(([gx, gy, s], i) => (
            <G key={`glint${i}`} transform={`translate(${gx * width} ${gy * height}) scale(${(s * glintScale) / 20})`}>
              <Path d={GLINT_PATH} fill="#FFFFFF" />
              <Circle r={1.6} fill="#FFFFFF" />
            </G>
          ))}
          </G>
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
