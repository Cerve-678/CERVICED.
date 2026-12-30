// src/features/providers/heroes/BulletinHero.tsx
//
// The Bulletin page style, after the Lamin Label Acuity page, one of the
// pages the owner sent on 2026-12-14 (round three, mockup
// .claude/handoffs/acuity-round3/AcuityRound3.html, "Bulletin"; references
// 3.png and 4.png). A printed info sheet on a plain page (barePage). The top
// (hero 'bulletinTop'): the name in heavy, tight lowercase on the left, what
// they do and where in a slanted line under it, a photo beside a round photo
// (their portrait when they have one), and their About slanted and centred.
// Titles (heading 'bulletinLower') are the same heavy lowercase ("business
// hours", "booking policies"), Policies' on the right. Hours and contact (the
// flag `bulletinPage`) sit side by side, their titles on one line and their
// pills starting level under them, each line in a rounded outlined pill with
// its day or kind in small capitals above it. Policies (policies
// 'bulletinIcons') are thin icons four across; their own short lists are a
// grid of square outlined boxes, bold and plain in turn (shortLineBoxes);
// services (serviceLayout 'bulletinRows') are rounded outlined rows with an
// ink Book pill; Additional Information is the same outlined pills, two
// across; and the page signs off with "THANK YOU" in tall serif
// capitals with "for Booking" written through it in script.

import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { pickedFace } from "./pickedFace";
import { NameText } from "./NameText";

/** Montserrat has no italic here, so a slanted line is the upright face leant over. */
export const BULLETIN_SLANT = { transform: [{ skewX: "-9deg" }] } as const;

/** Bulletin's titles, as the page it's after words them. */
export const BULLETIN_TITLES: Partial<Record<PageSectionKey, string>> = {
  hours: "business hours",
  contact: "contact info",
  policies: "booking policies",
  services: "services",
  info: "additional info",
  reviews: "kind words",
  portfolio: "my work",
};

/** The line under the name: what they do and where ("Lashes & brows, Hackney"). */
export function bulletinKicker(kicker: string, location: string): string {
  const parts = kicker.split("·").map(part => part.trim().toLowerCase()).filter(Boolean);
  const what = parts.length === 0 ? "" : parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`;
  const phrase = what ? what.charAt(0).toUpperCase() + what.slice(1) : "";
  return [phrase, location.trim()].filter(Boolean).join(", ");
}

/** "10:00am - 6:00pm" → "10am – 6pm", as a printed sheet would put it. */
export function bulletinHours(hours: string): string {
  return hours.replace(/:00(?=\s*[ap]m)/gi, "").replace(/\s*[-–]\s*/g, " – ");
}

/** Which photos sit in the strip: the first, and their portrait (else the second) in the circle. */
export function bulletinStrip(photoUris: readonly string[], portraitUri: string | null | undefined): { wide: string | null; round: string | null; roundIsPortrait: boolean } {
  const wide = photoUris[0] ?? null;
  if (portraitUri) return { wide, round: portraitUri, roundIsPortrait: true };
  return { wide, round: photoUris[1] ?? null, roundIsPortrait: false };
}

/** The boxes of a short list take turns, bold and plain, like a chequerboard two across. */
export function bulletinBoxBold(index: number): boolean {
  return (Math.floor(index / 2) + (index % 2)) % 2 === 1;
}

export function BulletinHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroSub,
  photoUris,
  portraitUri,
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
  photoUris: readonly string[];
  /** "A photo of you": in the round frame beside the photo. */
  portraitUri?: string | null | undefined;
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their About, slanted and centred under the photos; null when they haven't written one. */
  about: React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const line = bulletinKicker(kicker, location);
  const { wide, round, roundIsPortrait } = bulletinStrip(photoUris, portraitUri);
  const tone = withAlpha(heroText, 0.07);
  const open = (index: number) => (onOpenPhoto ? () => onOpenPhoto(index) : undefined);
  return (
    <View style={styles.wrap}>
      <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
        <NameText style={withScriptRoom([styles.name, { color: heroText }, pickedFace(styles.name, pickedFont)])} numberOfLines={nameLines(name, 3)} adjustsFontSizeToFit minimumFontScale={0.6}>
          {letterName(name, "lower", nameCase)}
        </NameText>
        {tick}
      </View>
      {line ? <Text style={[styles.kicker, BULLETIN_SLANT, { color: heroSub }]}>{line}</Text> : null}
      {wide || round ? (
        <View style={styles.strip}>
          {wide ? (
            <TouchableOpacity
              activeOpacity={0.95}
              disabled={!onOpenPhoto}
              onPress={open(0)}
              accessibilityRole="imagebutton"
              accessibilityLabel={tr("discover.page.featuredWork", { name })}
              style={[styles.wide, { backgroundColor: tone }]}
            >
              <HeroPhoto uri={wide} />
            </TouchableOpacity>
          ) : null}
          {round ? (
            roundIsPortrait ? (
              <View style={[styles.round, { backgroundColor: tone }]}>
                <Image source={{ uri: round }} style={StyleSheet.absoluteFill} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.95}
                disabled={!onOpenPhoto}
                onPress={open(1)}
                accessibilityRole="imagebutton"
                accessibilityLabel={tr("discover.page.featuredWork", { name })}
                style={[styles.round, { backgroundColor: tone }]}
              >
                <HeroPhoto uri={round} />
              </TouchableOpacity>
            )
          ) : null}
        </View>
      ) : null}
      {about ? <View style={styles.about}>{about}</View> : null}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** A title in heavy, tight lowercase; Policies' sits on the right. */
export function BulletinTitle({
  section,
  custom,
  title,
  ink,
  align,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  /** Hours and contact centre theirs over their column. */
  align?: "left" | "center" | "right";
}) {
  const words = (custom ?? BULLETIN_TITLES[section] ?? PAGE_SECTION_TITLES[section]).toLowerCase();
  const side = align ?? (section === "policies" ? "right" : "left");
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: ink, textAlign: side }]}>{words}</Text>
    </View>
  );
}

/** One column of the hours or the contact: a line in a rounded outlined
 *  pill, with its day or kind in small capitals over it. */
export interface BulletinPillLine {
  key: string;
  over: string;
  text: string;
  onPress?: (() => void) | undefined;
}

export function BulletinPills({
  title,
  lines,
  ink,
  sub,
  page,
}: {
  /** Left out where the titles sit in a row of their own over the columns. */
  title?: React.ReactNode;
  lines: readonly BulletinPillLine[];
  ink: string;
  sub: string;
  /** The page colour, behind each pill. */
  page: string;
}) {
  return (
    <View style={styles.pillColumn}>
      {title ?? null}
      {lines.map(line => {
        const pill = (
          <View style={[styles.pill, { borderColor: ink, backgroundColor: page }]}>
            <Text style={[styles.pillText, { color: ink }]}>{line.text}</Text>
          </View>
        );
        return (
          <View key={line.key}>
            {line.over ? <Text style={[styles.over, { color: sub }]}>{line.over.toUpperCase()}</Text> : null}
            {line.onPress ? (
              <TouchableOpacity onPress={line.onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={line.over ? `${line.over}: ${line.text}` : line.text}>
                {pill}
              </TouchableOpacity>
            ) : pill}
          </View>
        );
      })}
    </View>
  );
}

/** Additional Information: each group's name in small capitals over its
 *  words in an outlined pill, two across like the hours and contact, the
 *  pills of a pair starting level. It replaced letters in solid circles
 *  (owner, 2026-12-14: "i dont like the good to know section"). */
export function BulletinFacts({
  groups,
  ink,
  sub,
  page,
}: {
  groups: readonly { label: string; chips: readonly string[] }[];
  ink: string;
  sub: string;
  page: string;
}) {
  const filled = groups.filter(group => group.chips.some(chip => chip.trim()));
  const pairs: { label: string; chips: readonly string[] }[][] = [];
  for (let at = 0; at < filled.length; at += 2) pairs.push(filled.slice(at, at + 2));
  return (
    <View style={styles.facts}>
      {pairs.map(pair => (
        <View key={pair.map(group => group.label).join("|")} style={styles.factRow}>
          {pair.map(group => (
            <View key={group.label} style={styles.fact}>
              <Text style={[styles.over, { color: sub }]}>{group.label.toUpperCase()}</Text>
              <View style={[styles.pill, { borderColor: ink, backgroundColor: page }]}>
                <Text style={[styles.pillText, { color: ink }]}>{group.chips.filter(chip => chip.trim()).join(", ")}</Text>
              </View>
            </View>
          ))}
          {/* A lone last group keeps the width of half a row. */}
          {pair.length < 2 ? <View style={styles.fact} /> : null}
        </View>
      ))}
    </View>
  );
}

/** The foot: "THANK YOU" in tall serif capitals, "for Booking" written
 *  through it in script, and a line pointing back up at the services. */
export function BulletinThankYou({ ink, sub, onChooseService }: { ink: string; sub: string; onChooseService?: (() => void) | undefined }) {
  useTranslation();
  return (
    <View style={styles.thanks}>
      <Text style={[styles.thanksBig, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {tr("discover.page.bulletinThankYou").toUpperCase()}
      </Text>
      <Text style={withScriptRoom([styles.thanksScript, { color: ink }])}>{tr("discover.page.bulletinForBooking")}</Text>
      <TouchableOpacity
        onPress={onChooseService}
        disabled={!onChooseService}
        activeOpacity={0.7}
        accessibilityRole="button"
        style={styles.thanksCta}
      >
        <Text style={[styles.thanksCtaText, { color: sub }]}>{tr("discover.page.bulletinChooseAbove").toUpperCase()}</Text>
        <Ionicons name="chevron-up" size={14} color={sub} />
      </TouchableOpacity>
    </View>
  );
}

const STRIP_HEIGHT = 124;

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", paddingHorizontal: 20, paddingBottom: 18 },
  nameRow: { flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap", marginTop: 6 },
  name: { flexShrink: 1, fontFamily: "Montserrat-ExtraBold", fontSize: 50, lineHeight: 52, letterSpacing: -2.2 },
  kicker: { marginTop: 10, fontFamily: "Montserrat-Medium", fontSize: 12.5, lineHeight: 17 },
  strip: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  wide: { flex: 1.3, height: STRIP_HEIGHT, overflow: "hidden" },
  round: { width: STRIP_HEIGHT, height: STRIP_HEIGHT, borderRadius: STRIP_HEIGHT / 2, overflow: "hidden", marginHorizontal: 10 },
  about: { marginTop: 16, paddingHorizontal: 10 },
  details: { marginTop: 14, alignItems: "center" },
  titleWrap: { alignSelf: "stretch", paddingTop: 6, paddingBottom: 10 },
  title: { fontFamily: "Montserrat-ExtraBold", fontSize: 34, lineHeight: 36, letterSpacing: -1.5 },
  pillColumn: { flex: 1 },
  over: { marginTop: 9, marginBottom: 4, fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 12, letterSpacing: 0.8, textAlign: "center" },
  pill: { borderWidth: 1.4, borderRadius: 9, paddingVertical: 6, paddingHorizontal: 8, alignItems: "center" },
  pillText: { fontFamily: "Montserrat-Medium", fontSize: 11.5, lineHeight: 15, textAlign: "center" },
  facts: { gap: 4 },
  factRow: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  fact: { flex: 1 },
  thanks: { alignItems: "center", paddingTop: 34, paddingBottom: 30 },
  thanksBig: { fontFamily: "BodoniModa-Regular", fontSize: 56, lineHeight: 62, letterSpacing: -1, textAlign: "center" },
  thanksScript: { fontFamily: "PinyonScript_400Regular", fontSize: 46, lineHeight: 64, marginTop: -26, textAlign: "center" },
  thanksCta: { marginTop: 14, alignItems: "center", gap: 4 },
  thanksCtaText: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 1.4 },
});
