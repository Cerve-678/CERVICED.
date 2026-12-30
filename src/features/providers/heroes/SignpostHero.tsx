// src/features/providers/heroes/SignpostHero.tsx
//
// The Signpost page style, after thelashssurgeon.as.me, one of the pages the
// owner sent on 2026-12-09 (round two, 3.png). A plain page (barePage) in the
// provider's own page colour. The top (hero 'signpostTop'): their photo across
// the page with the name over its foot in thin, wide capitals and what they
// do under it, split by bars ("LASHES | BROWS"), and an area pill in their
// colour overlapping the photo's lower edge. Their About sits on a band a
// step from the page under "Meet your artist", with a cream pill of ways to
// get in touch. Titles (heading 'signpostPair') are a heavy spaced word over
// big thin capitals ("BOOKING" / "POLICIES", "THE" / "MENU"). Each policy and
// service (policies and serviceLayout 'signposts') sits under a cream pill on
// a long line, swapping sides as you scroll, like signs along a path; Book is
// a cream pill too (button 'signpostPill').

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

const PHOTO_HEIGHT = 300;

/** The ink that reads best on a colour: white, or a deep warm brown on a
 *  mid taupe, where white falls short. */
function inkOn(colour: string): { text: string; sub: string } {
  return contrastRatio(colour, "#FFFFFF") >= contrastRatio(colour, "#231D18")
    ? { text: "#FFFFFF", sub: "#EFE7DD" }
    : { text: "#231D18", sub: "#4A3F36" };
}

export interface SignpostColours {
  /** The About's band, a step from the page. */
  band: string;
  bandInk: { text: string; sub: string };
  /** The area pill over the photo's edge. */
  bar: string;
  barInk: string;
  /** The signs' pills, the contact pill and Book. */
  pill: string;
  pillInk: string;
  /** The long line each sign stands on. */
  line: string;
}

/**
 * Signpost's colours from the provider's accent and page. The mockup's taupe
 * page wears cream pills and a paler band; a page a cream pill wouldn't show
 * on gets a deeper pill of their colour instead, and a very dark page wears
 * their colour itself, as the mockup's dark version does.
 */
export function signpostColours(accent: string, page: string): SignpostColours {
  const cream = blend(accent, "#FFFFFF", 0.8);
  const veryDark = contrastRatio(page, "#000000") < 1.35;
  let pill = cream;
  if (veryDark && contrastRatio(accent, page) >= 1.8) pill = accent;
  else if (contrastRatio(cream, page) < 1.25) pill = blend(accent, "#FFFFFF", 0.4);
  const band = blend(page, pill, isDarkColor(page) ? 0.16 : 0.55);
  const bar = contrastRatio(accent, band) >= 1.4 ? accent : blend(accent, "#000000", 0.3);
  const pageInk = isDarkColor(page) ? "#F3E7D9" : "#3F362D";
  return {
    band,
    bandInk: inkOn(band),
    bar,
    barInk: inkOn(bar).text,
    pill,
    pillInk: inkOn(pill).text,
    line: withAlpha(pageInk, 0.55),
  };
}

/** What they do under the name, split by bars ("LASHES | BROWS | TRAINING"). */
export function signpostSub(kicker: string): string {
  return kicker.split("·").map(part => part.trim()).filter(Boolean).slice(0, 4).map(part => part.toUpperCase()).join(" | ");
}

/** The name's lines: as even as they can be when it won't sit on one, at the size that fits. */
export function signpostNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  // Jost Light's capitals with the wide spacing run about 0.68 of the size.
  const fit = (line: string) => Math.floor(width / (Math.max(1, line.length) * 0.68));
  const one = words.join(" ");
  if (words.length < 2 || fit(one) >= 30) return { lines: [one], size: Math.max(22, Math.min(40, fit(one))) };
  let best: string[] = [one];
  let longest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const length = Math.max(lines[0]!.length, lines[1]!.length);
    if (length < longest) { best = lines; longest = length; }
  }
  return { lines: best, size: Math.max(22, Math.min(40, fit(best[0]!.length >= best[1]!.length ? best[0]! : best[1]!))) };
}

export function SignpostHero({
  pickedFont = null,
  name,
  kicker,
  location,
  accent,
  page,
  photoUri,
  onOpenPhoto,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do, its parts split by "·". */
  kicker: string;
  location: string;
  accent: string;
  /** The page colour the top sits on. */
  page: string;
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const caps = letterName(name, "upper", nameCase);
  const { lines, size: ownSize } = signpostNameLines(caps, Math.max(0, width - 36));
  // A picked font takes the room Jost Light was measured for.
  const size = pickedFitSize(ownSize, lines, pickedFont, "Jost-Light", 0.06);
  const sub = signpostSub(kicker);
  const colours = signpostColours(accent, page);
  const place = location.trim();
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <TouchableOpacity
        activeOpacity={0.95}
        disabled={!photoUri || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri ? "imagebutton" : undefined}
        accessibilityLabel={photoUri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.stage, { backgroundColor: blend(colours.bar, "#000000", 0.35) }]}
      >
        {photoUri ? <HeroPhoto uri={photoUri} /> : null}
        <LinearGradient
          colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.42)"]}
          start={{ x: 0, y: 0.35 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={styles.foot} pointerEvents="box-none">
          <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameBlock}>
            {width > 0
              ? lines.map(line => (
                  <NameText dropCap={line === lines[0]} key={line} style={withScriptRoom([styles.name, { fontSize: size, lineHeight: Math.round(size * 1.12), letterSpacing: size * 0.06 }, pickedFaceOnly(pickedFont)])} numberOfLines={1}>
                    {line}
                  </NameText>
                ))
              : null}
          </View>
          {tick ? <View style={styles.tick}>{tick}</View> : null}
          {sub ? <Text style={styles.sub} numberOfLines={2}>{sub}</Text> : null}
        </View>
      </TouchableOpacity>
      {place ? (
        <View style={[styles.bar, { backgroundColor: colours.bar }]}>
          <Text style={[styles.barText, { color: colours.barInk }]} numberOfLines={1}>{tr("discover.page.glamBasedIn", { place })}</Text>
        </View>
      ) : null}
      <View style={[styles.details, !place && styles.detailsNoBar]}>{details}</View>
    </View>
  );
}

/**
 * Signpost's About: a band a step from the page, the edge to edge of it,
 * under "Meet your artist" in wide capitals, with a pill of ways in.
 */
export function SignpostAbout({
  accent,
  page,
  onMessage,
  instagram,
  onInstagram,
  children,
}: {
  accent: string;
  page: string;
  onMessage?: (() => void) | undefined;
  /** Their Instagram handle, without the @. */
  instagram?: string | undefined;
  onInstagram?: (() => void) | undefined;
  children: React.ReactNode;
}) {
  const colours = signpostColours(accent, page);
  return (
    <View style={[styles.band, { backgroundColor: colours.band }]}>
      <Text style={[styles.meet, { color: colours.bandInk.text }]} accessibilityRole="header">
        {tr("discover.page.meetYourArtist").toUpperCase()}
      </Text>
      <View style={styles.aboutText}>{children}</View>
      {onMessage || (instagram && onInstagram) ? (
        <View style={[styles.contactPill, { backgroundColor: colours.pill }]}>
          {onMessage ? (
            <TouchableOpacity onPress={onMessage} activeOpacity={0.75} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8 }} style={styles.contactItem}>
              <Ionicons name="chatbubble-outline" size={15} color={colours.pillInk} />
              <Text style={[styles.contactText, { color: colours.pillInk }]}>{tr("discover.page.messageLabel")}</Text>
            </TouchableOpacity>
          ) : null}
          {instagram && onInstagram ? (
            <TouchableOpacity onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${instagram}`} hitSlop={{ top: 8, bottom: 8 }} style={styles.contactItem}>
              <Ionicons name="logo-instagram" size={15} color={colours.pillInk} />
              <Text style={[styles.contactText, { color: colours.pillInk }]} numberOfLines={1}>{`@${instagram}`}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Signpost's two-part titles: the heavy spaced word, then the big thin capitals. */
export const SIGNPOST_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["all", "About me"],
  policies: ["booking", "Policies"],
  services: ["the", "Menu"],
  reviews: ["client", "Reviews"],
  hours: ["opening", "Hours"],
  contact: ["get in", "Touch"],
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

/** A section's title as Signpost sets it, centred. A Custom section's own name is all big capitals. */
export function SignpostTitle({ section, custom, title, ink }: { section: PageSectionKey; custom: string | null; title: string; ink: string }) {
  const [small, big] = custom ? ["", custom] : SIGNPOST_TITLES[section] ?? ["", title];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      {small ? <Text style={[styles.titleLead, { color: ink }]}>{small.toUpperCase()}</Text> : null}
      <Text style={[styles.titleBig, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{(big || title).toUpperCase()}</Text>
    </View>
  );
}

/** A sign: the label in a cream pill on a long line, the pill at the left on even signs and the right on odd ones. */
export function SignpostLine({ label, index, colours }: { label: string; index: number; colours: SignpostColours }) {
  const right = index % 2 === 1;
  return (
    <View style={[styles.post, right && styles.postRight]}>
      <View style={[styles.sign, { backgroundColor: colours.pill }]}>
        <Text style={[styles.signText, { color: colours.pillInk }]}>{label.toUpperCase()}</Text>
      </View>
      <View style={[styles.postLine, { backgroundColor: colours.line }]} />
    </View>
  );
}

export interface SignpostPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
}

/** Signpost's policies: each one under its sign, its words on the sign's side. */
export function SignpostPolicies({ rows, accent, page, sub, ownCard }: { rows: readonly SignpostPolicyRow[]; accent: string; page: string; sub: string; ownCard?: string | null | undefined }) {
  const drawn = signpostColours(accent, page);
  // Make-your-own colours: each sign is their card colour (colourParts.spreadsColoursByRole).
  const colours = ownCard ? { ...drawn, pill: ownCard, pillInk: inkOn(ownCard).text } : drawn;
  return (
    <View style={styles.posts}>
      {rows.map((row, index) => (
        <View key={row.label}>
          <SignpostLine label={row.label} index={index} colours={colours} />
          <Text style={[styles.postText, { color: sub }, index % 2 === 1 && styles.textRight]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.postText, { color: sub }, index % 2 === 1 && styles.textRight]}>{note}</Text>)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { height: PHOTO_HEIGHT, overflow: "hidden" },
  foot: { position: "absolute", left: 18, right: 18, bottom: 34, alignItems: "center" },
  nameBlock: { alignItems: "center" },
  name: { fontFamily: "Jost-Light", color: "#FFFFFF", textAlign: "center", includeFontPadding: false },
  tick: { marginTop: 4 },
  sub: { marginTop: 8, fontFamily: "Montserrat-ExtraBold", fontSize: 12, lineHeight: 16, letterSpacing: 1.7, color: "#FFFFFF", textAlign: "center" },
  bar: { marginHorizontal: 18, marginTop: -16, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, alignItems: "center" },
  barText: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 18, letterSpacing: 0.8 },
  details: { paddingHorizontal: 18, paddingTop: 14, alignItems: "center" },
  detailsNoBar: { paddingTop: 16 },
  band: { marginHorizontal: -20, paddingHorizontal: 18, paddingTop: 22, paddingBottom: 22, alignItems: "center" },
  meet: { fontFamily: "Jost-Light", fontSize: 15, lineHeight: 20, letterSpacing: 3, textAlign: "center" },
  aboutText: { alignSelf: "stretch", marginTop: 10, marginBottom: 14 },
  contactPill: { alignSelf: "stretch", flexDirection: "row", justifyContent: "center", gap: 18, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 14 },
  contactItem: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  contactText: { fontFamily: "Montserrat-ExtraBold", fontSize: 11.5, lineHeight: 16 },
  titleWrap: { alignItems: "center", paddingTop: 10, paddingBottom: 8 },
  titleLead: { fontFamily: "Montserrat-ExtraBold", fontSize: 22, lineHeight: 28, letterSpacing: 4.4, textAlign: "center" },
  titleBig: { fontFamily: "Jost-Light", fontSize: 48, lineHeight: 54, letterSpacing: 1.9, textAlign: "center", includeFontPadding: false },
  posts: { gap: 14 },
  post: { flexDirection: "row", alignItems: "center" },
  postRight: { flexDirection: "row-reverse" },
  sign: { borderRadius: 999, paddingVertical: 8, paddingHorizontal: 22, maxWidth: "75%" },
  signText: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 17, letterSpacing: 0.5 },
  postLine: { flex: 1, height: 1, marginHorizontal: 8 },
  postText: { fontFamily: "Montserrat-Medium", fontSize: 12.5, lineHeight: 19, marginTop: 8 },
  textRight: { textAlign: "right" },
});
