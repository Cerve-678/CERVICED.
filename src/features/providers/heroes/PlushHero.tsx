// src/features/providers/heroes/PlushHero.tsx
//
// The Plush page style, after the "LASHED by …" Acuity template in fur
// lettering on black the owner sent on 2026-12-17 (round four, design canvas
// "Page styles: round four", artboard Plush; reference
// .claude/handoffs/acuity-round4/2.jpg).
//
// One plain page (barePage), opening near-black with a soft pink (ownColours).
// The top (hero 'plushTop'): "WELCOME TO MY BOOKING PAGE" in small spaced
// capitals, the whole name in thin, widely spaced capitals in their colour,
// where they are, and a fine rule. The name was fur lettering until the owner
// said it read as bubble writing (2026-12-18) and picked thin elegant
// capitals. The fur stays on the About's ring and the foot's heart: drawn
// with the same SVG on phone and web, each stroked thick with very short
// dashes over a darker copy for depth and under a fine pale one for sheen.
// Titles (heading 'plushPair') are light capitals with the last word in
// their colour ("Booking policies"). The About (flag `plushPage`) sits
// beside their portrait in a fur ring, under "MEET <name>", signed "Yours,
// <name>". Hours and contact are two columns split by a fine rule; services
// (serviceLayout 'plushPills') are rounded pills two across, filled and
// outlined in turn, each with a small BOOK (buttonShape 'plushLink');
// policies (policies 'plushCells') are boxed cells three across with an icon
// in a small square; their own short lists are numbered pills; reviews are
// cards two across; and the page ends "Tag me" beside a tilted photo and a
// fur heart.

import React, { useId, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

export const PLUSH_LIGHT = "Jost-Light";
export const PLUSH_BODY = "Jost-Regular";
export const PLUSH_MEDIUM = "Jost-Medium";
export const PLUSH_SIGN = "MsMadi-Regular";

/** The page it's after: near-black with a soft pink. */
export const PLUSH_PAGE = "#0E0B0C";
export const PLUSH_PINK = "#F2A7C3";

const HEX = /^#[0-9a-f]{6}$/i;

export interface PlushColours {
  /** Their colour: the fur, the filled pills, the step numbers. */
  fur: string;
  /** The page. */
  ground: string;
  /** Their colour as words on the page (titles' last word, times). */
  text: string;
  /** The pale top of the fur's sheen. */
  tint: string;
  /** The fur's darker roots. */
  deep: string;
  /** Under the fur, for depth. */
  shadow: string;
  /** Fine rules and outlines. */
  rule: string;
  /** Words on a filled pill or number. */
  onFur: string;
}

/** Plush's colours from their colour and the page's. */
export function plushColours(accent: string, page: string): PlushColours {
  const ground = HEX.test(page) ? page : PLUSH_PAGE;
  const fur = HEX.test(accent) ? accent : PLUSH_PINK;
  const dark = isDarkColor(ground);
  return {
    fur,
    ground,
    text: accentOnSheet(fur, ground, 4.5),
    tint: blend(fur, "#FFFFFF", 0.6),
    deep: blend(fur, "#000000", 0.35),
    shadow: dark ? "#000000" : blend(fur, "#000000", 0.6),
    rule: blend(fur, ground, 0.55),
    onFur: contrastRatio(fur, "#2A0F1A") >= contrastRatio(fur, "#FFFFFF") ? "#2A0F1A" : "#FFFFFF",
  };
}

/** Filled or outlined, in turn like a chequerboard two across: outlined first. */
export function plushFilled(index: number): boolean {
  return (Math.floor(index / 2) + (index % 2)) % 2 === 1;
}

/** A service pill's surface: filled in their colour, or outlined in their colour on the page. */
export function plushServiceSurface(accent: string, page: string, index: number): { backgroundColor: string; borderWidth: number; borderColor: string } {
  const colours = plushColours(accent, page);
  return plushFilled(index)
    ? { backgroundColor: colours.fur, borderWidth: 1, borderColor: colours.fur }
    : { backgroundColor: colours.ground, borderWidth: 1, borderColor: colours.text };
}

/** What's written in a service pill: dark on a filled one, the page's ink on an outlined one. */
export function plushServiceInk(accent: string, page: string, index: number, ink: string): { text: string; sub: string } {
  const colours = plushColours(accent, page);
  return plushFilled(index)
    ? { text: colours.onFur, sub: withAlpha(colours.onFur, 0.85) }
    : { text: ink, sub: withAlpha(ink, 0.8) };
}

/** The first name the About and the signature use ("Lashed by Zara" →
 *  "Zara"), else the name's first word. */
export function plushFirstName(name: string): string {
  const by = /\bby\s+(.+)$/i.exec(name.trim());
  if (by?.[1]) return by[1].trim().split(/\s+/)[0] ?? "";
  return name.trim().split(/\s+/)[0] ?? "";
}

/** Jost Light's capitals run 0.592 of their size on average (the widest,
 *  W, 0.974) and a space 0.3; the name is spaced a fifth of its size apart. */
const THIN_CAP_ADVANCE = 0.64;
const THIN_SPACE_ADVANCE = 0.3;
export const PLUSH_NAME_TRACKING = 0.2;
/** Jost reaches 1.07 above the baseline and 0.375 under it; iOS cuts the tops
 *  off a line shorter than that. */
export const PLUSH_NAME_LINE = 1.46;
const PLUSH_NAME_MAX = 40;
/** Under this on one line the name breaks onto two. */
const PLUSH_NAME_ONE_LINE_MIN = 26;
const PLUSH_NAME_MIN = 18;

function thinCapsWidth(line: string): number {
  let sum = 0;
  for (const letter of line) sum += (letter === " " ? THIN_SPACE_ADVANCE : THIN_CAP_ADVANCE) + PLUSH_NAME_TRACKING;
  return sum;
}

/**
 * The name as Plush sets it: whole, in thin spaced capitals, as big as fits
 * the row (at most 40). A name too long to stay at 26 on one line breaks at
 * the space nearest its middle and runs on two.
 */
export function plushNameType(name: string, width: number): { lines: string[]; size: number; lineHeight: number; letterSpacing: number } {
  const whole = name.trim().replace(/\s+/g, " ");
  const set = (lines: string[], size: number) => ({
    lines,
    size,
    lineHeight: Math.ceil(size * PLUSH_NAME_LINE),
    letterSpacing: Math.round(size * PLUSH_NAME_TRACKING * 10) / 10,
  });
  if (!whole) return set([], PLUSH_NAME_MAX);
  if (width <= 0) return set([whole], PLUSH_NAME_MAX);
  const fit = (line: string) => Math.min(PLUSH_NAME_MAX, Math.floor(width / thinCapsWidth(line)));
  const one = fit(whole);
  if (one >= PLUSH_NAME_ONE_LINE_MIN) return set([whole], one);
  const middle = whole.length / 2;
  let split = -1;
  for (let i = 0; i < whole.length; i += 1) {
    if (whole[i] === " " && (split < 0 || Math.abs(i - middle) < Math.abs(split - middle))) split = i;
  }
  if (split < 0) return set([whole], Math.max(PLUSH_NAME_MIN, one));
  const first = whole.slice(0, split);
  const second = whole.slice(split + 1);
  const two = Math.min(fit(first), fit(second));
  return two > one ? set([first, second], Math.max(PLUSH_NAME_MIN, two)) : set([whole], Math.max(PLUSH_NAME_MIN, one));
}

/** A fur ring, for the About's portrait. */
export function FurRing({ size, colours }: { size: number; colours: PlushColours }) {
  const id = `plush-ring-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const r = size * 0.42;
  const c = size / 2;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colours.tint} />
          <Stop offset="0.55" stopColor={colours.fur} />
          <Stop offset="1" stopColor={colours.deep} />
        </LinearGradient>
      </Defs>
      <Circle cx={c} cy={c} r={r} fill="none" stroke={colours.deep} strokeWidth={15} strokeDasharray="0.9 1.1 1.2 0.8 0.7 1.3" strokeDashoffset={1} />
      <Circle cx={c} cy={c} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={14} strokeDasharray="1.1 0.9 0.7 1.4 1.3 1 0.8 1.2" />
      <Circle cx={c} cy={c} r={r} fill="none" stroke={colours.tint} strokeWidth={2} strokeDasharray="0.6 2.6 0.9 3.1" opacity={0.4} />
    </Svg>
  );
}

const HEART = "M75 128 C 24 92, 8 62, 22 36 C 36 12, 66 16, 75 40 C 84 16, 114 12, 128 36 C 142 62, 126 92, 75 128 Z";

/** A fur heart, at the foot. */
export function FurHeart({ colours }: { colours: PlushColours }) {
  const id = `plush-heart-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Svg width={120} height={112} viewBox="0 0 150 140" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colours.tint} />
          <Stop offset="0.55" stopColor={colours.fur} />
          <Stop offset="1" stopColor={colours.deep} />
        </LinearGradient>
      </Defs>
      <Path d={HEART} transform="translate(3 4)" fill={colours.shadow} opacity={0.6} />
      <Path d={HEART} fill={colours.deep} stroke={colours.deep} strokeWidth={13} strokeDasharray="0.9 1.1 1.2 0.8 0.7 1.3" strokeDashoffset={1} />
      <Path d={HEART} fill={`url(#${id})`} stroke={`url(#${id})`} strokeWidth={12} strokeDasharray="1.1 0.9 0.7 1.4 1.3 1 0.8 1.2" />
      <Path d={HEART} fill="none" stroke={colours.tint} strokeWidth={2} strokeDasharray="0.6 2.6 0.9 3.1" opacity={0.4} />
    </Svg>
  );
}

export function PlushHero({
  name,
  location,
  heroSub,
  accent,
  page,
  tick,
  details,
  pickedNameStyle,
}: {
  name: string;
  location: string;
  heroSub: string;
  accent: string;
  /** The page's colour, which the name and rules are read against. */
  page: string;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font they picked, which the name is then written in. */
  pickedNameStyle: TextStyle | null;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = plushColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const lettered = letterName(name.trim(), "upper", nameCase);
  // Room for the tick beside it, when there is one.
  const type = plushNameType(lettered, width > 0 ? width - (tick ? 28 : 0) : 0);
  const pickedFont = typeof pickedNameStyle?.fontFamily === "string" ? { fontFamily: pickedNameStyle.fontFamily } : null;
  return (
    <View style={styles.top}>
      <Text style={[styles.welcome, { color: colours.text }]}>{tr("discover.page.plushWelcome").toUpperCase()}</Text>
      <View style={styles.nameBlock} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        <View style={styles.nameRow}>
          <NameText
            style={withScriptRoom([
              styles.name,
              {
                color: colours.text,
                fontSize: type.size,
                lineHeight: type.lineHeight,
                letterSpacing: type.letterSpacing,
                // The spacing after the last letter, given back on the left, so it sits centred.
                paddingLeft: type.letterSpacing,
              },
              pickedFont,
              width === 0 && styles.nameWaiting,
            ])}
            numberOfLines={Math.max(1, type.lines.length)}
          >
            {type.lines.join("\n")}
          </NameText>
          {tick}
        </View>
      </View>
      {location.trim() ? <Text style={[styles.area, { color: heroSub }]}>{location.trim().toUpperCase()}</Text> : null}
      <View style={[styles.topRule, { backgroundColor: colours.text }]} />
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Plush's titles: light words, then the words in their colour. A Custom
 *  section's own name is all light. */
export const PLUSH_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["Meet", "me"],
  policies: ["Booking", "policies"],
  services: ["Available", "services"],
  reviews: ["Kind", "words"],
  hours: ["Booking", "hours"],
  contact: ["", "Contact"],
  info: ["Good to", "know"],
  portfolio: ["My", "work"],
  specialities: ["My", "specialities"],
  policyPages: ["Before you", "book"],
  keyInfo: ["Key", "information"],
  faq: ["Your", "questions"],
  aftercare: ["Your", "aftercare"],
  custom: ["", ""],
  disclaimer: ["The", "disclaimer"],
};

/** A Plush title: light spaced capitals, the last word in their colour. */
export function PlushTitle({
  section,
  custom,
  title,
  ink,
  accent,
  align = "center",
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  /** Their colour as words on the page. */
  accent: string;
  align?: "center" | "left";
}) {
  const [light, coloured] = custom ? [custom, ""] : PLUSH_TITLES[section];
  return (
    <Text accessibilityRole="header" accessibilityLabel={title} style={[styles.title, { color: ink, textAlign: align }]}>
      {light ? light.toUpperCase() : ""}
      {light && coloured ? " " : ""}
      {coloured ? <Text style={[styles.titleColoured, { color: accent }]}>{coloured.toUpperCase()}</Text> : null}
    </Text>
  );
}

/** The About: their portrait in a fur ring beside "MEET <name>", their
 *  words, and "Yours, <name>" in a hand. With no portrait the words take the
 *  whole row. */
export function PlushAbout({
  uri,
  name,
  ink,
  colours,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  ink: string;
  colours: PlushColours;
  children: React.ReactNode;
}) {
  useTranslation();
  const first = plushFirstName(name);
  return (
    <View style={styles.aboutRow}>
      {uri ? (
        <View style={styles.ringWrap}>
          <Image source={{ uri }} style={styles.ringPhoto} contentFit="cover" transition={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
          <FurRing size={156} colours={colours} />
        </View>
      ) : null}
      <View style={styles.aboutSide}>
        <Text accessibilityRole="header" style={[styles.meet, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>
          {`${tr("discover.page.plushMeet").toUpperCase()} `}
          <Text style={[styles.meetName, { color: colours.text }]}>{first.toUpperCase()}</Text>
        </Text>
        <View style={styles.aboutText}>{children}</View>
        <Text style={withScriptRoom([styles.sign, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{tr("discover.page.plushYours", { name: first })}</Text>
      </View>
    </View>
  );
}

export interface PlushPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

/** The policies as boxed cells three across, each with its icon in a small square. */
export function PlushCells({ rows, ink, sub, colours }: { rows: readonly PlushPolicyRow[]; ink: string; sub: string; colours: PlushColours }) {
  return (
    <View style={styles.cells}>
      {rows.map(row => (
        <View key={row.label} style={[styles.cell, { borderColor: colours.rule }]}>
          <View style={[styles.cellMark, { borderColor: colours.text }]}>
            <Ionicons name={row.icon} size={15} color={colours.text} />
          </View>
          <Text style={[styles.cellLabel, { color: ink }]}>{row.label.toUpperCase()}</Text>
          <Text style={[styles.cellValue, { color: sub }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.cellValue, { color: sub }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.cellValue, styles.cellTag, { color: colours.text }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Their own short list as numbered pills, one under another. */
export function PlushSteps({ items, ink, colours }: { items: readonly string[]; ink: string; colours: PlushColours }) {
  return (
    <View style={styles.steps}>
      {items.map((item, index) => (
        // An item can repeat, so its place among the same words keeps the key unique.
        <View key={`${item}-${items.slice(0, index).filter(other => other === item).length}`} testID="short-line-box" style={[styles.step, { borderColor: colours.rule }]}>
          <View style={[styles.stepNumber, { backgroundColor: colours.fur }]}>
            <Text style={[styles.stepNumberText, { color: colours.onFur }]}>{index + 1}</Text>
          </View>
          <Text style={[styles.stepText, { color: ink }]} numberOfLines={3}>{item.toUpperCase()}</Text>
        </View>
      ))}
    </View>
  );
}

export interface PlushReview {
  id: string | number;
  name: string;
  rating: number;
  comment: string;
  date: string;
}

/** Their newest reviews as cards two across, the reviewer's initial in a circle of their colour. */
export function PlushReviews({
  reviews,
  loading,
  ink,
  sub,
  colours,
  onSeeAll,
  title,
  custom,
}: {
  reviews: readonly PlushReview[];
  loading: boolean;
  ink: string;
  sub: string;
  colours: PlushColours;
  onSeeAll: () => void;
  title: string;
  custom: string | null;
}) {
  useTranslation();
  const shown = reviews.slice(0, 4);
  return (
    <View>
      <PlushTitle section="reviews" custom={custom} title={title} ink={ink} accent={colours.text} />
      {shown.length === 0 ? (
        <Text style={[styles.reviewsEmpty, { color: sub }]}>
          {loading ? tr("discover.profile.loadingReviews") : tr("discover.profile.noReviews")}
        </Text>
      ) : (
        <View style={styles.reviews}>
          {shown.map(review => (
            <View key={String(review.id)} style={[styles.review, { borderColor: colours.rule }]}>
              <View style={[styles.reviewInitial, { backgroundColor: colours.fur }]}>
                <Text style={[styles.reviewInitialText, { color: colours.onFur }]}>{(review.name.trim()[0] ?? "").toUpperCase()}</Text>
              </View>
              {review.comment ? <Text style={[styles.reviewText, { color: sub }]} numberOfLines={6}>{`"${review.comment}"`}</Text> : null}
              <Text style={[styles.reviewName, { color: ink }]} numberOfLines={1} accessibilityLabel={`${review.name}, ${review.rating} / 5`}>
                {review.name}
              </Text>
            </View>
          ))}
        </View>
      )}
      {reviews.length > shown.length ? (
        <TouchableOpacity onPress={onSeeAll} activeOpacity={0.7} accessibilityRole="button" style={styles.seeAll}>
          <Text style={[styles.seeAllText, { color: colours.text }]}>{`${tr("common.seeAll")} ${reviews.length}`.toUpperCase()}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** The foot: one of their photos, tilted, with a fur heart over its corner,
 *  beside "TAG ME", a line, and their Instagram. */
export function PlushTagMe({
  photoUri,
  handle,
  ink,
  sub,
  colours,
  onInstagram,
}: {
  photoUri: string | null | undefined;
  handle: string;
  ink: string;
  sub: string;
  colours: PlushColours;
  onInstagram: () => void;
}) {
  useTranslation();
  return (
    <View style={styles.tag}>
      <View style={styles.tagArt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.tagPhoto} contentFit="cover" transition={0} /> : <View style={[styles.tagPhoto, { backgroundColor: withAlpha(colours.fur, 0.18) }]} />}
        <View style={styles.tagHeart}><FurHeart colours={colours} /></View>
      </View>
      <TouchableOpacity style={styles.tagWords} onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`}>
        <Text style={[styles.tagTitle, { color: ink }]}>
          {`${tr("discover.page.plushTag").toUpperCase()} `}
          <Text style={[styles.tagTitleMe, { color: colours.text }]}>{tr("discover.page.plushMe").toUpperCase()}</Text>
        </Text>
        <Text style={[styles.tagLine, { color: sub }]}>{tr("discover.page.plushTagLine")}</Text>
        <Text style={[styles.tagHandle, { color: colours.text }]} numberOfLines={1}>{`@${handle}`.toUpperCase()}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignSelf: "stretch", alignItems: "center", paddingHorizontal: 10, paddingTop: 8, paddingBottom: 16 },
  welcome: { fontFamily: PLUSH_BODY, fontSize: 9, lineHeight: 13, letterSpacing: 4.5, textAlign: "center" },
  nameBlock: { alignSelf: "stretch", alignItems: "center", marginTop: 14, marginBottom: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: PLUSH_LIGHT, textAlign: "center" },
  // Held unseen until the row's width is known, so it never shows at the wrong size.
  nameWaiting: { opacity: 0 },
  area: { marginTop: 6, fontFamily: PLUSH_BODY, fontSize: 9, lineHeight: 13, letterSpacing: 5, textAlign: "center" },
  topRule: { marginTop: 20, width: 300, maxWidth: "86%", height: 1, opacity: 0.6 },
  details: { marginTop: 18, alignItems: "center" },
  title: { fontFamily: PLUSH_LIGHT, fontSize: 16, lineHeight: 22, letterSpacing: 1.3, marginBottom: 16 },
  titleColoured: { fontFamily: PLUSH_LIGHT },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  ringWrap: { width: 156, height: 156, alignItems: "center", justifyContent: "center" },
  ringPhoto: { width: 116, height: 116, borderRadius: 58 },
  aboutSide: { flex: 1, minWidth: 0 },
  meet: { fontFamily: PLUSH_LIGHT, fontSize: 24, lineHeight: 30, letterSpacing: 0.5 },
  meetName: { fontFamily: PLUSH_MEDIUM },
  aboutText: { marginTop: 8 },
  sign: { marginTop: 4, alignSelf: "flex-end", fontFamily: PLUSH_SIGN, fontSize: 30, lineHeight: 40, paddingHorizontal: 8, marginHorizontal: -8 },
  cells: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cell: { flexGrow: 1, flexBasis: "30%", borderWidth: 1, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 12, alignItems: "center" },
  cellMark: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  cellLabel: { marginTop: 8, marginBottom: 4, fontFamily: PLUSH_MEDIUM, fontSize: 9, lineHeight: 12, letterSpacing: 0.9, textAlign: "center" },
  cellValue: { fontFamily: PLUSH_BODY, fontSize: 9.5, lineHeight: 14, textAlign: "center" },
  cellTag: { marginTop: 4 },
  steps: { gap: 8 },
  step: { minHeight: 40, borderRadius: 999, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4, paddingLeft: 5, paddingRight: 14 },
  stepNumber: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  stepNumberText: { fontFamily: PLUSH_MEDIUM, fontSize: 12, lineHeight: 15 },
  stepText: { flex: 1, fontFamily: PLUSH_BODY, fontSize: 10, lineHeight: 14, letterSpacing: 1 },
  reviewsEmpty: { fontFamily: PLUSH_BODY, fontSize: 12, textAlign: "center" },
  reviews: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  review: { flexGrow: 1, flexBasis: "45%", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 14 },
  reviewInitial: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  reviewInitialText: { fontFamily: PLUSH_MEDIUM, fontSize: 17 },
  reviewText: { marginTop: 10, marginBottom: 6, fontFamily: PLUSH_BODY, fontSize: 10.5, lineHeight: 16 },
  reviewName: { fontFamily: PLUSH_BODY, fontSize: 9, lineHeight: 12, letterSpacing: 1.1, textTransform: "uppercase" },
  seeAll: { alignSelf: "center", marginTop: 14, paddingVertical: 6 },
  seeAllText: { fontFamily: PLUSH_BODY, fontSize: 10, letterSpacing: 2 },
  tag: { flexDirection: "row", alignItems: "center", paddingTop: 30, paddingBottom: 40, gap: 12 },
  tagArt: { width: 160, height: 220 },
  tagPhoto: { position: "absolute", left: 10, top: 14, width: 128, height: 168, borderRadius: 12, transform: [{ rotate: "-6deg" }] },
  tagHeart: { position: "absolute", left: 62, top: 112 },
  tagWords: { flex: 1, alignItems: "flex-end" },
  tagTitle: { fontFamily: PLUSH_LIGHT, fontSize: 26, lineHeight: 30, letterSpacing: 2, textAlign: "right" },
  tagTitleMe: { fontFamily: PLUSH_MEDIUM },
  tagLine: { marginTop: 6, fontFamily: PLUSH_BODY, fontSize: 11, lineHeight: 16, textAlign: "right" },
  tagHandle: { marginTop: 8, fontFamily: PLUSH_BODY, fontSize: 9.5, lineHeight: 13, letterSpacing: 1.9, textAlign: "right" },
});
