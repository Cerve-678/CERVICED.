// src/features/providers/heroes/ExhibitionHero.tsx
//
// The Exhibition page style (pageStyles hero 'exhibitPoster', heading
// 'exhibitTitle', serviceLayout 'works', buttonShape 'visit', photoLayout
// 'wall', policies 'visitorInfo'), picked by the owner on 2026-12-01 from the
// chrome layout mockups (the "MOMA .08 .06 .2021" and "CHROMA 03 06 2024"
// gallery posters). The whole page as mocked: the top is a gallery poster,
// the first word of the name split over two lines in giant thin capitals
// cropped by the screen's edges, a ribbon of liquid chrome woven through
// them (behind one letter, in front of the rest), the month and year set
// like an exhibition's run, and "Book a visit" between two rules. Services
// are "the works", a photo hangs "on the wall" with a museum label, and the
// policies are visitor information.
//
// The name's letters are measured from CormorantGaramond-Light (fontTools,
// advance widths in em), so each half fits its crop on any phone: the web
// preview never clips, a phone does.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import Svg, { ClipPath, Defs, G, LinearGradient as SvgLinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { CHROME_STOPS } from "./ChromeText";
import { artistNameParts } from "./ArtistHero";
import { tr } from "../../../i18n";

/** Cormorant Garamond Light's capitals and figures, advance width in em. */
const CORMORANT_LIGHT_CAPS: Record<string, number> = {
  A: 0.70, B: 0.55, C: 0.69, D: 0.69, E: 0.53, F: 0.51, G: 0.71, H: 0.76, I: 0.33, J: 0.32, K: 0.65, L: 0.53, M: 0.83,
  N: 0.72, O: 0.77, P: 0.54, Q: 0.77, R: 0.67, S: 0.48, T: 0.63, U: 0.70, V: 0.67, W: 0.94, X: 0.65, Y: 0.61, Z: 0.59,
  "0": 0.48, "1": 0.33, "2": 0.40, "3": 0.39, "4": 0.45, "5": 0.41, "6": 0.47, "7": 0.43, "8": 0.49, "9": 0.47, "&": 0.69,
};
const OTHER_ADVANCE = 0.65;
/** Cormorant's capitals stand 0.625em tall. */
const CAP_HEIGHT = 0.625;

/** The poster is drawn in a 390 × 420 box and scaled to the phone's width. */
const STAGE_W = 390;
const STAGE_H = 420;
/** The biggest the letters get (the mockup's two-letter halves), and the tightening between them. */
const MAX_SIZE = 230;
const TRACKING = -0.035;

/** How wide a line of capitals runs, in em. */
export function capsWidth(text: string): number {
  return [...text].reduce((sum, ch) => sum + (CORMORANT_LIGHT_CAPS[ch] ?? OTHER_ADVANCE) + TRACKING, 0);
}

/** The first word of the name in capitals, split into two lines (the first
 *  gets the extra letter), the way the mockup splits HALO into HA / LO. */
export function exhibitionHalves(name: string): [string, string] {
  const lead = artistNameParts(name).lead.toUpperCase();
  const cut = Math.ceil(lead.length / 2);
  return [lead.slice(0, cut), lead.slice(cut)];
}

/** The size the halves are drawn at: the mockup's 230 when they're short,
 *  smaller as they grow, so a long word is still cropped, not lost. */
export function exhibitionLetterSize(halves: [string, string]): number {
  const widest = Math.max(capsWidth(halves[0]), capsWidth(halves[1]), 0.01);
  // About a seventh of the widest half may run off the edge, as HA and LO do.
  return Math.min(MAX_SIZE, (STAGE_W * 1.12) / widest);
}

/** The month and the year, set like an exhibition's run ("12", ".26"). */
export function exhibitionRun(date: Date): [string, string] {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return [month, `.${String(date.getFullYear() % 100).padStart(2, "0")}`];
}

/** The ribbon of chrome, in the poster's 390 × 420 box (the mockup's path). */
const RIBBON = "M-20 300C60 180 140 120 200 170S250 330 330 250S400 90 420 120";

export function ExhibitionHero({
  name,
  kicker,
  location,
  heroText,
  heroSub,
  renderLogo,
  details,
  tick,
  onBookNow,
}: {
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  onBookNow?: (() => void) | undefined;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { lead, script: rest } = artistNameParts(name);
  const halves = exhibitionHalves(name);
  const size = exhibitionLetterSize(halves);
  const top = capsWidth(halves[0]) * size;
  const bottom = capsWidth(halves[1]) * size;
  // The top line starts just off the left edge; the bottom one runs off the right.
  const topX = -top * 0.04;
  const bottomX = STAGE_W - bottom * 0.85;
  const topY = 46 + size * CAP_HEIGHT;
  const bottomY = STAGE_H - 20;
  // The first letter of the bottom line is drawn again over the ribbon, so the
  // ribbon passes behind it: woven, not pasted on.
  const weaveW = (CORMORANT_LIGHT_CAPS[halves[1][0] ?? ""] ?? OTHER_ADVANCE) * size;
  const [month, year] = exhibitionRun(new Date());
  const places = location.split(",").map(part => part.trim()).filter(Boolean).slice(0, 2);
  const height = width > 0 ? Math.round((width * STAGE_H) / STAGE_W) : 0;
  const letters = (text: string, x: number, y: number, key: string) => (
    <SvgText key={key} x={x} y={y} fontFamily="CormorantGaramond-Light" fontSize={size} letterSpacing={size * TRACKING} fill={heroText}>
      {text}
    </SvgText>
  );
  const kickerLine = kicker ? `${kicker.charAt(0).toUpperCase()}${kicker.slice(1).toLowerCase()}` : "";

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.topLeft}>
          <View style={styles.logo}>{renderLogo(32)}</View>
          <View style={styles.topText}>
            <Text style={[styles.small, { color: heroText }]} numberOfLines={1}>{lead.toUpperCase()}</Text>
            {rest ? <Text style={[styles.small, { color: heroText }]} numberOfLines={1}>{rest.toUpperCase()}</Text> : null}
          </View>
          {tick}
        </View>
        {places.length > 0 ? (
          <View>
            {places.map(place => (
              <Text key={place} style={[styles.small, styles.right, { color: heroText }]} numberOfLines={1}>{place.toUpperCase()}</Text>
            ))}
          </View>
        ) : null}
      </View>

      <View style={[styles.stage, { height: height || undefined }]} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0 ? (
          <Svg width={width} height={height} viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} importantForAccessibility="no-hide-descendants">
            <Defs>
              <SvgLinearGradient id="exRibbon" x1="0" y1="90" x2="0" y2="330" gradientUnits="userSpaceOnUse">
                {CHROME_STOPS.mercury.map(([offset, colour]) => (
                  <Stop key={offset} offset={offset} stopColor={colour} />
                ))}
              </SvgLinearGradient>
              <ClipPath id="exWeave">
                <Rect x={bottomX} y={bottomY - size * CAP_HEIGHT - 6} width={weaveW} height={size * CAP_HEIGHT + 26} />
              </ClipPath>
            </Defs>
            {letters(halves[0], topX, topY, "top")}
            {halves[1] ? letters(halves[1], bottomX, bottomY, "bottom") : null}
            {/* The ribbon: a soft shadow, the chrome, and a lit edge along its top. */}
            <Path d={RIBBON} fill="none" stroke="#000000" strokeOpacity={0.22} strokeWidth={36} strokeLinecap="round" transform="translate(0 8)" />
            <Path d={RIBBON} fill="none" stroke="url(#exRibbon)" strokeWidth={34} strokeLinecap="round" />
            <Path d={RIBBON} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" transform="translate(0 -9)" />
            {halves[1] ? <G clipPath="url(#exWeave)">{letters(halves[1], bottomX, bottomY, "weave")}</G> : null}
            <SvgText x={292} y={118} fontFamily="BodoniModa-Regular" fontSize={42} fill={heroText}>{month}</SvgText>
            <SvgText x={292} y={158} fontFamily="BodoniModa-Regular" fontSize={42} fill={heroText}>{year}</SvgText>
          </Svg>
        ) : null}
        {kickerLine || places[0] ? (
          <View style={styles.copy} pointerEvents="none">
            <Text style={[styles.copyLabel, { color: heroText }]}>BY APPOINTMENT</Text>
            <Text style={[styles.copyText, { color: heroSub }]}>{[kickerLine, places[0]].filter(Boolean).join(", ")}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.details}>{details}</View>
      {onBookNow ? (
        <TouchableOpacity
          style={[styles.visit, { borderColor: heroText }]}
          onPress={onBookNow}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={tr("maintenance.countdown.bookNow")}
        >
          <Text style={[styles.visitText, { color: heroText }]}>Book a visit</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 6, marginBottom: 22 },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 18, gap: 12 },
  topLeft: { flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 },
  logo: { width: 32, height: 32 },
  topText: { flexShrink: 1 },
  small: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 10, lineHeight: 15, letterSpacing: 1.4 },
  right: { textAlign: "right" },
  stage: { width: "100%", marginTop: 4, overflow: "hidden" },
  copy: { position: "absolute", left: 18, bottom: 16, width: 124 },
  copyLabel: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, letterSpacing: 1.5, marginBottom: 4 },
  copyText: { fontFamily: "Jura-VariableFont_wght", fontSize: 11, lineHeight: 16 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 10, marginBottom: 14 },
  // Bodoni has no italic here, so the italic is Cormorant's.
  visit: { marginHorizontal: 18, paddingVertical: 12, borderTopWidth: 1.5, borderBottomWidth: 1.5, alignItems: "center" },
  visitText: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 24, lineHeight: 30 },
});
