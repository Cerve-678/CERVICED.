// src/features/providers/heroes/HazeHero.tsx
//
// The Haze page style (pageStyles hero 'hazeTop', heading 'hazePair',
// policies 'hazeColumns', serviceLayout 'hazeMenu', flag hazePage), from the
// raehairlldn.as.me booking page the owner sent on 2026-12-09 (mockup
// .claude/handoffs/acuity-round2/AcuityRound2.html, "Haze"). One of their
// photos blurred right out behind the whole page, so it reads as soft colour
// rather than a picture, under a veil of the page colour. Titles in two
// parts, a small light word over big thin capitals ("Get in" / "TOUCH"), each
// hung from a hairline with a drop in the middle and ruled off under.

import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFace } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** How far the photo is blurred: far enough that no face or detail reads. */
export const HAZE_BLUR = 60;
/** How much of the page colour lies over the blurred photo: the photo's
 *  colours still show, and the page's ink still reads over them. */
export const HAZE_VEIL_LIGHT = 0.42;
export const HAZE_VEIL_DARK = 0.55;

/** The blurred photo (or, with none, soft pools of their colours) behind the
 *  whole page, under a veil of the page colour. Fills its parent. */
export function HazeBackdrop({ uri, colour, accent, style }: { uri: string | null | undefined; colour: string; accent: string; style?: StyleProp<ViewStyle> }) {
  const dark = isDarkColor(colour);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colour, overflow: "hidden" }, style]}>
      {uri ? (
        <Image source={{ uri }} style={styles.photo} contentFit="cover" blurRadius={HAZE_BLUR} transition={0} />
      ) : (
        <HazePools colour={colour} accent={accent} />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colour, dark ? HAZE_VEIL_DARK : HAZE_VEIL_LIGHT) }]} />
    </View>
  );
}

/** With no photo: four soft pools of their colour, deeper and paler, where a
 *  blurred portrait's face, hair and clothes would be. */
function HazePools({ colour, accent }: { colour: string; accent: string }) {
  const deep = blend(accent, "#000000", 0.55);
  const warm = blend(accent, colour, 0.25);
  const pale = blend(accent, "#FFFFFF", 0.35);
  const pools: readonly [string, number, number, number, number][] = [
    [deep, 30, 22, 34, 18],
    [warm, 42, 52, 40, 26],
    [deep, 72, 82, 46, 22],
    [pale, 28, 88, 40, 22],
  ];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <Defs>
        {pools.map(([fill], i) => (
          <RadialGradient key={i} id={`haze${i}`} cx="50%" cy="50%" r="50%">
            <Stop offset={0} stopColor={fill} stopOpacity={0.95} />
            <Stop offset={0.55} stopColor={fill} stopOpacity={0.5} />
            <Stop offset={1} stopColor={fill} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {pools.map(([, cx, cy, rx, ry], i) => (
        <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#haze${i})`} />
      ))}
    </Svg>
  );
}

/** The name as Haze sets it: the first word in big thin capitals, the rest
 *  as the small light word under it ("HALO" / "lash & brow"). */
export function hazeName(name: string): { big: string; small: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { big: words[0] ?? "", small: words.slice(1).join(" ") };
}

export function HazeHero({
  pickedFont = null,
  name, heroText, heroSub, details,
}: { pickedFont?: string | null } & { name: string; heroText: string; heroSub: string; details: React.ReactNode }) {
  const nameCase = useHeroNameCase();
  const { big, small } = hazeName(name);
  return (
    <View style={styles.wrap}>
      <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameBox}>
        <NameText style={withScriptRoom([styles.big, styles.nameBig, { color: heroText }, pickedFace([styles.big, styles.nameBig], pickedFont)])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
          {letterName(big, "upper", nameCase)}
        </NameText>
        {small ? (
          <Text style={withScriptRoom([styles.small, styles.nameSmall, { color: heroSub }, pickedFace([styles.small, styles.nameSmall], pickedFont)])} numberOfLines={2}>
            {letterName(small, "lower", nameCase)}
          </Text>
        ) : null}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** Haze's two-part titles, after raehair's: the small light word, then the
 *  big thin capitals. */
export const HAZE_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["all", "About me"],
  policies: ["booking", "Policies"],
  services: ["Book your", "Service"],
  reviews: ["client", "Reviews"],
  hours: ["opening", "Hours"],
  contact: ["Get in", "Touch"],
  info: ["good to", "Know"],
  portfolio: ["my", "Work"],
  specialities: ["my", "Specialities"],
  policyPages: ["before", "You book"],
  keyInfo: ["key", "Information"],
  faq: ["common", "Questions"],
  aftercare: ["your", "Aftercare"],
  custom: ["", ""],
  disclaimer: ["the", "Disclaimer"],
};

/** The hairline with a drop from its middle, the two-part title, and a
 *  hairline under it. A Custom section's own name is all big capitals. */
export function HazeTitle({ section, custom, title, ink, sub, rule }: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  sub: string;
  rule: string;
}) {
  const [small, big] = custom ? ["", custom] : HAZE_TITLES[section];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <View style={[styles.tee, { borderTopColor: rule }]}>
        <View style={[styles.teeDrop, { backgroundColor: rule }]} />
      </View>
      {small ? <Text style={[styles.small, styles.titleSmall, { color: sub }]} numberOfLines={1}>{small}</Text> : null}
      <Text style={[styles.big, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
        {big.toUpperCase()}
      </Text>
      <View style={[styles.under, { backgroundColor: rule }]} />
    </View>
  );
}

/** The fine lines, in the page's ink. */
export function hazeRule(ink: string): string {
  return withAlpha(ink, 0.35);
}

const styles = StyleSheet.create({
  // The photo runs a little past every edge, so its blurred border never shows.
  photo: { position: "absolute", top: -60, left: -60, right: -60, bottom: -60 },
  wrap: { width: "100%", paddingHorizontal: 22, paddingTop: 34, paddingBottom: 8, alignItems: "center" },
  nameBox: { alignItems: "center", alignSelf: "stretch" },
  big: { fontFamily: "Jost-Light", fontSize: 52, lineHeight: 60, letterSpacing: 1, textAlign: "center" },
  nameBig: { fontSize: 56, lineHeight: 64, letterSpacing: 4.5 },
  small: { fontFamily: "Jost-Light", fontSize: 30, lineHeight: 36 },
  nameSmall: { marginTop: -2, textAlign: "center" },
  details: { marginTop: 18, alignItems: "center" },
  titleWrap: { alignItems: "center", marginBottom: 18 },
  tee: { width: "76%", height: 26, borderTopWidth: StyleSheet.hairlineWidth * 2, alignItems: "center", marginBottom: 8 },
  teeDrop: { width: StyleSheet.hairlineWidth * 2, height: 26 },
  // The small word sits a little left of centre, over the start of the capitals.
  titleSmall: { alignSelf: "center", marginLeft: -60, marginBottom: -6 },
  under: { width: "76%", height: StyleSheet.hairlineWidth * 2, marginTop: 6 },
});
