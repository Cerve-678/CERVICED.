// src/features/providers/heroes/CocoaHero.tsx
//
// The Cocoa page style, after bookdivineglow.as.me, one of the pages the
// owner sent on 2026-12-14 (round three, mockup
// .claude/handoffs/acuity-round3/AcuityRound3.html, "Cocoa"; references 1.png
// and 2.png). The top (hero 'cocoaTorn'): their photo across the page with a
// torn foot, what they do and where on a cocoa pill over the tear, the name in
// wide capitals, "First time booking?" in a big monoline script with doodled
// hearts, their About in a softly rounded box, then a welcome line and two
// hearts. The content area (cards 'cocoa') is a deep cocoa band that tears in
// over the top, every section straight on it; the provider's own sections
// (Key Information, FAQs, Aftercare…) sit on a darker band at the foot.
// Titles (heading 'cocoaGlow') are the script glowing in their colour;
// Policies is "BOOKING" spaced and glowing over big thin "POLICIES". Hours
// and contact (the flag `cocoaPage`) are two outlined boxes whose glowing
// titles break their top line; policies (policies 'cocoaSteps') are cream
// icon circles three across with arrows between; services (serviceLayout
// 'cocoaRounds') are round photos swapping sides with a cream BOOK tab
// (button 'cocoaTab'); after them, "Tag me on instagram" with two of their
// work photos as polaroids.

import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { HeroPhoto } from "../HeroPhoto";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { atLightness, blend, contrastRatio, fromHsl, stepLightness, toHsl, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { TornEdge } from "./TornHero";
import { withScriptRoom } from "./scriptRoom";
import { pickedFace } from "./pickedFace";
import { NameText } from "./NameText";

/** The cream of the icon circles, the BOOK tabs and the polaroids, and the cocoa written on it. */
export const COCOA_CREAM = "#F7EADF";
export const COCOA_CREAM_INK = "#3E2B23";
/** The warm white a glowing word is written in. */
const GLOW_WHITE = "#FFF6EC";

/** The provider's own sections, which sit on the darker band at the foot. */
const FOOT_SECTIONS: ReadonlySet<PageSectionKey> = new Set<PageSectionKey>(["keyInfo", "faq", "aftercare", "custom", "disclaimer"]);

/** A section's band: their colour, deepened in its own hue only as far as
 *  the cream written on it needs to read (owner, 2026-12-14: "it should just
 *  match the colour chosen", not stay brown); the provider's own sections a
 *  shade darker at the foot. Cocoa opens in cocoa brown (its ownColours). */
export function cocoaBand(accent: string, section: PageSectionKey): string {
  const base = /^#[0-9a-f]{6}$/i.test(accent) ? accent : "#3E2B23";
  const band = stepLightness(base, -1, colour => contrastRatio(colour, COCOA_CREAM) >= 4.5);
  return FOOT_SECTIONS.has(section) ? blend(band, "#000000", 0.25) : band;
}

/** The glow: a light, warm tint of their colour, lifted until it shines on
 *  the band (cocoa brown glows caramel, a pink band glows pale pink). */
export function cocoaGlow(accent: string, band: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return "#F4C79B";
  const [hue, strength] = toHsl(accent);
  const tint = strength > 0.06 ? fromHsl(hue, Math.max(strength, 0.6), 0.78) : atLightness(accent, 0.85);
  return /^#[0-9a-f]{6}$/i.test(band) ? stepLightness(tint, 1, colour => contrastRatio(colour, band) >= 4) : tint;
}

/** Text that glows: warm white with their colour round it. */
export function glowStyle(glow: string, radius = 10): TextStyle {
  return { color: GLOW_WHITE, textShadowColor: glow, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: radius };
}

/** The money in a policy's words ("£15", "50%"), to light it up. */
export function cocoaMoneyParts(text: string): { text: string; lit: boolean }[] {
  const parts: { text: string; lit: boolean }[] = [];
  const money = /£\s?\d[\d,]*(?:\.\d+)?|\d+(?:\.\d+)?%/g;
  let last = 0;
  for (const match of text.matchAll(money)) {
    const at = match.index ?? 0;
    if (at > last) parts.push({ text: text.slice(last, at), lit: false });
    parts.push({ text: match[0], lit: true });
    last = at + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), lit: false });
  return parts;
}

/** What they do and where on the pill: "LASH & BROW ARTIST | HACKNEY, LONDON". */
export function cocoaPillLine(kicker: string, location: string): string {
  const what = kicker.split("·").map(part => part.trim()).filter(Boolean).join(" & ");
  return [what, location.trim()].filter(Boolean).join(" | ").toUpperCase();
}

const HEART = "M12 20C6 15.5 3 12.3 3 8.8 3 6.2 5 4.5 7.2 4.5c1.9 0 3.4 1.2 4.8 3.3 1.4-2.1 2.9-3.3 4.8-3.3C19 4.5 21 6.2 21 8.8c0 3.5-3 6.7-9 11.2Z";

/** A doodled heart, outlined or filled. */
export function CocoaHeart({ colour, size = 18, filled = false }: { colour: string; size?: number; filled?: boolean }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d={HEART}
          fill={filled ? colour : "none"}
          stroke={colour}
          strokeWidth={filled ? 0 : 2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

export function CocoaHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroSub,
  heroColour,
  accent,
  photoUris,
  onOpenPhoto,
  about,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  /** The top's own colour: the photo tears into it. */
  heroColour: string;
  /** Their colour: the pill is the band's colour. */
  accent: string;
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their About, for the rounded box; null when they haven't written one. */
  about: React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const photo = photoUris[0];
  const pill = cocoaPillLine(kicker, location);
  const ground = /^#[0-9a-f]{6}$/i.test(heroColour) ? heroColour : "#F6F1EC";
  // The pill in cocoa; in cream where the top is already as deep as cocoa.
  const cocoa = cocoaBand(accent, "services");
  const pillCream = contrastRatio(cocoa, ground) < 1.6;
  return (
    // One solid colour under everything, so the photo's torn foot tears into
    // what's really under it (the theme's gradient would show another shade).
    <View style={[styles.wrap, { backgroundColor: heroColour }]}>
      {photo ? (
        <TouchableOpacity
          activeOpacity={0.95}
          disabled={!onOpenPhoto}
          onPress={onOpenPhoto ? () => onOpenPhoto(0) : undefined}
          accessibilityRole="imagebutton"
          accessibilityLabel={tr("discover.page.featuredWork", { name })}
          style={[styles.photo, { backgroundColor: withAlpha(heroText, 0.07) }]}
        >
          <HeroPhoto uri={photo} />
          <View style={styles.tearFoot} pointerEvents="none">
            <TornEdge colour={heroColour} />
          </View>
        </TouchableOpacity>
      ) : null}
      {pill ? (
        <View style={[styles.pill, { backgroundColor: pillCream ? COCOA_CREAM : cocoa }, !photo && styles.pillAlone]}>
          <Text style={[styles.pillText, { color: pillCream ? COCOA_CREAM_INK : COCOA_CREAM }]} numberOfLines={2}>{pill}</Text>
        </View>
      ) : null}
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <NameText
          style={withScriptRoom([styles.name, { color: heroText }, pickedFace(styles.name, pickedFont)])}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
        >
          {letterName(name, "upper", nameCase)}
        </NameText>
        {tick}
      </View>
      <View style={styles.ask}>
        <Text style={withScriptRoom([styles.askText, { color: heroText }])} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
          {tr("discover.page.cocoaFirstTime")}
        </Text>
        <View style={styles.askHearts}>
          <CocoaHeart colour={heroText} size={15} />
          <View style={styles.askHeartLow}><CocoaHeart colour={heroText} size={15} filled /></View>
        </View>
      </View>
      {about ? <View style={[styles.aboutBox, { borderColor: withAlpha(heroText, 0.16) }]}>{about}</View> : null}
      <Text style={[styles.welcome, { color: heroSub }]}>{tr("discover.page.cocoaWelcome").toUpperCase()}</Text>
      <View style={styles.hearts}>
        <CocoaHeart colour={heroText} />
        <CocoaHeart colour={heroText} />
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Cocoa's own words for a few titles (the page it's after calls its services "Treatments"). */
const COCOA_TITLES: Partial<Record<PageSectionKey, string>> = {
  services: "Treatments",
  hours: "Hours",
};

/** A title on the band: the script glowing in their colour; Policies is
 *  "BOOKING" spaced and glowing over big thin "POLICIES", between hearts. */
export function CocoaTitle({
  section,
  custom,
  title,
  ink,
  sub,
  glow,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  sub: string;
  glow: string;
}) {
  if (section === "policies" && !custom) {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.pairWrap}>
        <View style={styles.pairHeartLeft}><CocoaHeart colour={sub} /></View>
        <View style={styles.pairHeartRight}><CocoaHeart colour={sub} /></View>
        <Text style={[styles.pairLead, glowStyle(glow, 8)]}>{tr("discover.page.cocoaBooking").toUpperCase()}</Text>
        <Text style={[styles.pairBig, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {PAGE_SECTION_TITLES.policies.toUpperCase()}
        </Text>
      </View>
    );
  }
  const words = custom ?? COCOA_TITLES[section] ?? PAGE_SECTION_TITLES[section];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={withScriptRoom([styles.script, glowStyle(glow, 12)])} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
        {words}
      </Text>
    </View>
  );
}

/** An outlined box whose glowing script title breaks its top line. */
export function CocoaFieldset({
  title,
  band,
  line,
  glow,
  children,
}: {
  title: string;
  /** What the box sits on: the title's patch in the line is this colour. */
  band: string;
  line: string;
  glow: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.fieldsetOuter}>
      <View style={[styles.fieldset, { borderColor: line }]}>{children}</View>
      <View style={styles.legendRow} pointerEvents="none">
        <View style={[styles.legend, { backgroundColor: band }]} accessible accessibilityRole="header">
          <Text style={withScriptRoom([styles.legendText, glowStyle(glow, 10)])}>{title}</Text>
        </View>
      </View>
    </View>
  );
}

/** A line in a box: bold over plain, in small capitals. */
export function CocoaFieldLine({
  label,
  value,
  ink,
  sub,
  onPress,
}: {
  label: string;
  value: string;
  ink: string;
  sub: string;
  onPress?: (() => void) | undefined;
}) {
  const body = (
    <>
      <Text style={[styles.fieldLabel, { color: ink }]}>{label.toUpperCase()}</Text>
      {value ? <Text style={[styles.fieldValue, { color: sub }]}>{value.toUpperCase()}</Text> : null}
    </>
  );
  if (!onPress) return <View style={styles.fieldLine}>{body}</View>;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} style={styles.fieldLine}>
      {body}
    </TouchableOpacity>
  );
}

/** After the services: "TAG ME on instagram" with their handle, beside two
 *  of their work photos as tilted polaroids. */
export function CocoaTagMe({
  handle,
  photos,
  ink,
  glow,
  onOpenInstagram,
}: {
  /** Their Instagram handle without the @. */
  handle: string;
  photos: readonly string[];
  ink: string;
  glow: string;
  onOpenInstagram?: (() => void) | undefined;
}) {
  useTranslation();
  const shown = photos.slice(0, 2);
  return (
    <View style={[styles.tag, shown.length === 0 && styles.tagCentred]}>
      <View style={styles.tagWords}>
        <Text style={[styles.tagBig, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {tr("discover.page.cocoaTagMe").toUpperCase()}
        </Text>
        <Text style={withScriptRoom([styles.tagScript, glowStyle(glow, 10)])}>{tr("discover.page.cocoaOnInstagram")}</Text>
        <TouchableOpacity
          onPress={onOpenInstagram}
          disabled={!onOpenInstagram}
          activeOpacity={0.8}
          accessibilityRole="link"
          style={[styles.handle, { backgroundColor: COCOA_CREAM }]}
        >
          <Text style={[styles.handleText, { color: COCOA_CREAM_INK }]} numberOfLines={1}>{`@${handle}`.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>
      {shown.length > 0 ? (
        <View style={styles.polaroids}>
          {shown.map((uri, index) => (
            <View key={uri} testID="cocoa-polaroid" style={[styles.polaroid, index === 0 ? styles.polaroidLeft : styles.polaroidRight]}>
              <Image source={{ uri }} style={styles.polaroidPhoto} fadeDuration={0} resizeMode="cover" />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A policy's words with the money in it lit up. */
export function CocoaMoneyText({ text, style, lit }: { text: string; style: StyleProp<TextStyle>; lit: string }) {
  const parts = cocoaMoneyParts(text);
  return (
    <Text style={style}>
      {parts.map((part, index) => (
        <Text key={`${index}-${part.text}`} style={part.lit ? [styles.money, { color: lit }] : undefined}>{part.text}</Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", marginHorizontal: -20, paddingHorizontal: 20, alignItems: "center", paddingBottom: 30 },
  photo: { alignSelf: "stretch", marginHorizontal: -20, height: 250, overflow: "hidden" },
  tearFoot: { position: "absolute", left: 0, right: 0, bottom: -1, height: 0 },
  pill: { alignSelf: "stretch", marginHorizontal: 0, marginTop: -6, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  pillAlone: { marginTop: 0 },
  pillText: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 2.2, textAlign: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 22, paddingHorizontal: 10 },
  name: { fontFamily: "Montserrat-Medium", fontSize: 24, lineHeight: 32, letterSpacing: 8, paddingLeft: 8, textAlign: "center" },
  ask: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center", marginTop: 6, paddingHorizontal: 6 },
  askText: { flexShrink: 1, fontFamily: "Sacramento_400Regular", fontSize: 40, lineHeight: 56, textAlign: "center" },
  askHearts: { marginLeft: 2, marginTop: 6, width: 22 },
  askHeartLow: { marginTop: 6, marginLeft: 8 },
  aboutBox: { alignSelf: "stretch", marginTop: 8, marginHorizontal: 4, borderWidth: 2, borderRadius: 24, paddingVertical: 18, paddingHorizontal: 18 },
  welcome: { marginTop: 14, fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 1.6, textAlign: "center" },
  hearts: { alignSelf: "stretch", flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 50, marginTop: 14 },
  details: { marginTop: 14, alignItems: "center" },
  titleWrap: { alignItems: "center", paddingTop: 4, paddingBottom: 6 },
  script: { fontFamily: "Sacramento_400Regular", fontSize: 50, lineHeight: 66, textAlign: "center" },
  pairWrap: { alignItems: "center", paddingTop: 8, paddingBottom: 14 },
  pairHeartLeft: { position: "absolute", left: "16%", top: 12 },
  pairHeartRight: { position: "absolute", right: "16%", top: 12 },
  pairLead: { fontFamily: "Jost-Light", fontSize: 16, lineHeight: 22, letterSpacing: 10, paddingLeft: 10, textAlign: "center" },
  pairBig: { fontFamily: "Jost-Light", fontSize: 42, lineHeight: 48, letterSpacing: 3, paddingLeft: 3, textAlign: "center" },
  fieldsetOuter: { flex: 1, paddingTop: 22 },
  fieldset: { flex: 1, borderWidth: 1.6, borderRadius: 14, paddingTop: 22, paddingBottom: 14, paddingHorizontal: 10, alignItems: "center" },
  legendRow: { position: "absolute", left: 0, right: 0, top: 0, alignItems: "center" },
  legend: { paddingHorizontal: 8 },
  legendText: { fontFamily: "Sacramento_400Regular", fontSize: 38, lineHeight: 46, textAlign: "center" },
  fieldLine: { alignItems: "center", marginBottom: 6 },
  fieldLabel: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 16, letterSpacing: 1.8, textAlign: "center" },
  fieldValue: { fontFamily: "Montserrat-Medium", fontSize: 9.5, lineHeight: 15, letterSpacing: 1.6, textAlign: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6, marginBottom: 26 },
  tagCentred: { justifyContent: "center" },
  tagWords: { flex: 1, alignItems: "center" },
  tagBig: { fontFamily: "Jost-Light", fontSize: 28, lineHeight: 34, letterSpacing: 6, paddingLeft: 6, textAlign: "center" },
  tagScript: { fontFamily: "Sacramento_400Regular", fontSize: 36, lineHeight: 44, marginTop: -8, textAlign: "center" },
  handle: { marginTop: 8, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 11 },
  handleText: { fontFamily: "Montserrat-ExtraBold", fontSize: 9.5, lineHeight: 13, letterSpacing: 1.2 },
  polaroids: { flex: 1, flexDirection: "row", justifyContent: "center", gap: 6 },
  polaroid: { width: 76, backgroundColor: "#FBE9DA", paddingTop: 5, paddingHorizontal: 5, paddingBottom: 18 },
  polaroidLeft: { transform: [{ rotate: "-5deg" }] },
  polaroidRight: { transform: [{ rotate: "4deg" }, { translateY: -6 }] },
  polaroidPhoto: { width: "100%", height: 70 },
  money: { fontFamily: "Montserrat-ExtraBold" },
});
