// src/features/providers/heroes/SkyHero.tsx
//
// The Sky Badge page style (pageStyles hero 'skyBadge', heading 'skyCaps'),
// picked by the owner on 2026-12-01 from the Pinterest-led chrome mockups
// (the "ZYLO" oval logo, "CROSS" on clouds, "Vetrixon" with its star). The
// first word of the name in blackletter chrome inside a polished chrome oval
// badge, over a cloudy sky (a night sky when the top is dark), a long spiky
// star on its corner, what they do and where in spaced engraved caps under it.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, Ellipse, LinearGradient as SvgLinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { CHROME_STOPS, ChromeText } from "./ChromeText";
import { SpikeStar } from "./DollHero";
import { artistNameParts } from "./ArtistHero";
import { isDarkColor } from "../../../constants/providerThemes";

const SKY_HEIGHT = 230;

/** Soft clouds: where each sits (as a share of the sky) and how big it is. */
const CLOUDS: readonly (readonly [cx: number, cy: number, rx: number, ry: number])[] = [
  [0.2, 0.12, 0.42, 0.16],
  [0.82, 0.2, 0.36, 0.13],
  [0.5, 0.52, 0.56, 0.15],
  [0.12, 0.8, 0.4, 0.14],
  [0.88, 0.88, 0.42, 0.14],
];

/** The sky behind the badge: day blue with white clouds, or night with grey ones. */
function Sky({ width, night }: { width: number; night: boolean }) {
  const top = night ? "#1B2230" : "#9FB6CF";
  const mid = night ? "#10141C" : "#C9D6E3";
  const foot = night ? "#0B0E13" : "#DCE3EA";
  const cloud = night ? "#6E788C" : "#FFFFFF";
  return (
    <Svg width={width} height={SKY_HEIGHT} style={StyleSheet.absoluteFill}>
      <Defs>
        <SvgLinearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor={top} />
          <Stop offset={0.5} stopColor={mid} />
          <Stop offset={1} stopColor={foot} />
        </SvgLinearGradient>
        <RadialGradient id="skyCloud" cx="0.5" cy="0.5" r="0.5">
          <Stop offset={0} stopColor={cloud} stopOpacity={night ? 0.45 : 0.9} />
          <Stop offset={1} stopColor={cloud} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={SKY_HEIGHT} rx={26} fill="url(#skyFill)" />
      {CLOUDS.map(([cx, cy, rx, ry], i) => (
        <Ellipse key={i} cx={cx * width} cy={cy * SKY_HEIGHT} rx={rx * width} ry={ry * SKY_HEIGHT * 2} fill="url(#skyCloud)" />
      ))}
    </Svg>
  );
}

/** The polished chrome oval: a thick band and a fine inner line, in silver. */
function Badge({ width }: { width: number }) {
  const cx = width / 2;
  const cy = SKY_HEIGHT / 2;
  const rx = width / 2 - 22;
  const ry = 78;
  return (
    <Svg width={width} height={SKY_HEIGHT} style={StyleSheet.absoluteFill}>
      <Defs>
        <SvgLinearGradient id="badgeMetal" x1="0" y1={cy - ry} x2="0" y2={cy + ry} gradientUnits="userSpaceOnUse">
          {CHROME_STOPS.silver.map(([offset, colour]) => (
            <Stop key={offset} offset={offset} stopColor={colour} />
          ))}
        </SvgLinearGradient>
      </Defs>
      {/* A dark edge each side of the band so it reads on a pale sky. */}
      <Ellipse cx={cx} cy={cy + 3} rx={rx} ry={ry} fill="none" stroke="#000000" strokeOpacity={0.25} strokeWidth={16} />
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#1B1E22" strokeWidth={16} />
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="url(#badgeMetal)" strokeWidth={12} />
      <Ellipse cx={cx} cy={cy} rx={rx - 18} ry={ry - 15} fill="none" stroke="url(#badgeMetal)" strokeWidth={3} />
    </Svg>
  );
}

export function SkyHero({
  name,
  kicker,
  location,
  heroText,
  renderLogo,
  details,
  tick,
}: {
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  const [width, setWidth] = React.useState(0);
  const night = !isDarkColor(heroText);
  const { lead, script: rest } = artistNameParts(name);
  const area = location.split(",")[0]?.trim() ?? "";
  const caps = [rest, kicker, area].filter(Boolean).join(" · ").toUpperCase();
  return (
    <View style={styles.wrap}>
      <View style={styles.sky} onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width > 0 ? (
          <>
            <Sky width={width} night={night} />
            <Badge width={width} />
          </>
        ) : null}
        <View style={styles.name}>
          <ChromeText
            text={lead}
            accessibilityLabel={name}
            fontFamily="UnifrakturMaguntia-Book"
            fontSize={96}
            advance={0.5}
            metal="silver"
            outline="#1B1E22"
            depth={2}
            glints={[[0.32, 0.18, 24], [0.72, 0.8, 14]]}
          />
        </View>
        <View style={styles.star} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SpikeStar size={50} colour={night ? "#FFFFFF" : "#1D2430"} />
        </View>
        <View style={styles.logo}>{renderLogo(40)}</View>
      </View>
      <View style={styles.capsRow}>
        {caps ? <Text style={[styles.caps, { color: heroText }]} numberOfLines={2}>{caps}</Text> : null}
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingTop: 6, marginBottom: 22, paddingHorizontal: 12 },
  sky: { alignSelf: "stretch", height: SKY_HEIGHT, justifyContent: "center" },
  // Inside the oval, kept clear of its band.
  name: { paddingHorizontal: 54 },
  star: { position: "absolute", right: 10, top: 6 },
  logo: { position: "absolute", left: 14, bottom: 10, width: 40, height: 40 },
  capsRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 14, paddingHorizontal: 8 },
  caps: { fontFamily: "Cinzel-Bold", fontSize: 11.5, lineHeight: 18, letterSpacing: 3.4, textAlign: "center", flexShrink: 1 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14 },
});
