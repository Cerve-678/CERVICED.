// src/features/providers/heroes/AfterglowHero.tsx
//
// The Afterglow page style, after the cocoa Acuity page with a chunky name and
// glowing handwriting the owner sent on 2026-12-19 (design canvas "Page style:
// Afterglow"; reference .claude/handoffs/afterglow/ref.png).
//
// One plain page (barePage), opening cocoa with a tan (ownColours), with no
// boxes round the sections. The top (hero 'afterglowTop'): "Welcome to my
// booking page", the name in chunky lowercase with the rest of it in glowing
// handwriting across its foot (afterglowType has the rules for what splits
// where), what they do and their area beside a pin, and Book. Titles (heading
// 'afterglowPair') are the same pair ("booking" crossed by "policies"). The
// About (flag `afterglowPage`) is their portrait on two tilted dark cards
// beside "Meet Nia", signed "love, Nia". Services (serviceLayout
// 'afterglowCards') are soft raised cards with an outlined Book (buttonShape
// 'afterglowPill'); the work (photoLayout 'tiltCards') swipes, each photo on a
// tilted dark card; policies (policies 'afterglowPlain') sit two across with
// no boxes; hours and contact are two centred columns; and the page ends
// "thank you".

import React, { useState } from "react";
import { FlatList, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { afterDarkTrade } from "./AfterDarkHero";
import { GlowText } from "./NeonHero";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { pickedFamily, pickedFitSize } from "./pickedFace";
import {
  AFTERGLOW_HEAVY_LINE, AFTERGLOW_SCRIPT_LINE, AFTERGLOW_TRACKING,
  afterglowBeside, afterglowCross, afterglowHeavyType, afterglowHeavyWidth, afterglowLower, afterglowName, afterglowPerson, afterglowScriptSize, afterglowScriptWidth, afterglowTitleScript,
} from "./afterglowType";
import { NameText } from "./NameText";

export const AFTERGLOW_HEAVY = "LeagueSpartan-ExtraBold";
export const AFTERGLOW_SCRIPT = "Sacramento_400Regular";
export const AFTERGLOW_BODY = "Jost-Regular";
export const AFTERGLOW_BODY_MEDIUM = "Jost-Medium";

/** The page it's after: cocoa with a tan. */
export const AFTERGLOW_PAGE = "#463731";
export const AFTERGLOW_TAN = "#D6C09A";

const HEX = /^#[0-9a-f]{6}$/i;

export interface AfterglowColours {
  ground: string;
  dark: boolean;
  /** The chunky words. */
  heavy: string;
  /** The handwriting. */
  script: string;
  /** The light round it. */
  glow: string;
  /** Words on the page and on the cards. */
  ink: string;
  soft: string;
  /** A service's raised card. */
  card: string;
  /** The tilted cards behind a photo. */
  shade: string;
  /** Words on a button filled with `heavy`. */
  onHeavy: string;
}

/** The two parts of a name cross, so they must be told apart. */
const CROSSING = 1.45;

/** Afterglow's colours from their colour and the page's. On a dark page the
 *  chunky words are their colour and the handwriting a near-white tube lit in
 *  it; on a pale one the chunky words are a deep shade of it and the
 *  handwriting their colour. */
export function afterglowColours(accent: string, page: string): AfterglowColours {
  const ground = HEX.test(page) ? page : AFTERGLOW_PAGE;
  const theirs = HEX.test(accent) ? accent : AFTERGLOW_TAN;
  const dark = isDarkColor(ground);
  const ink = dark ? "#FFFFFF" : "#2E2320";
  const script = dark ? blend(theirs, "#FFFFFF", 0.78) : accentOnSheet(theirs, ground, 4.5);
  const card = blend(ground, "#FFFFFF", dark ? 0.045 : 0.6);
  let heavy = dark ? accentOnSheet(theirs, ground, 4.5) : blend(accentOnSheet(theirs, ground, 4.5), "#1E1512", 0.55);
  // A colour near white on a dark page, or near black on a pale one, leaves the
  // two parts alike: the chunky words step towards the page until they aren't.
  for (let step = 1; step <= 8 && contrastRatio(heavy, script) < CROSSING; step++) {
    const next = blend(heavy, ground, 0.1);
    if (Math.min(contrastRatio(next, ground), contrastRatio(next, card)) < 3) break;
    heavy = next;
  }
  return {
    ground,
    dark,
    heavy,
    script,
    // On a pale page a light tint of it: a deeper one reads as a shadow.
    glow: dark ? theirs : blend(theirs, "#FFFFFF", 0.78),
    ink,
    soft: dark ? blend(ground, "#FFFFFF", 0.82) : blend(ink, ground, 0.2),
    card,
    shade: dark ? blend(ground, "#000000", 0.45) : blend(ground, "#000000", 0.16),
    onHeavy: contrastRatio(heavy, "#FFFFFF") >= contrastRatio(heavy, "#1E1512") ? "#FFFFFF" : "#1E1512",
  };
}

/** Halos kept close to the letters, as Crossover's: a wide one spreads into a
 *  haze that reads as a box round the word. */
const HALOS = [24, 14, 7];
/** Past the widest halo, so the light fades out before the box ends. */
const GLOW_PAD = 40;

/** A word or two in the glowing handwriting. `place` is where the line sits;
 *  the room its light and loops need is added and taken back, so nothing moves.
 *  Never clamped to one line: with that room given back as margin, the web
 *  squeezes a clamped word to an ellipsis. */
export function AfterglowScript({ text, size, colours, place, face = null }: { text: string; size: number; colours: AfterglowColours; place?: ViewStyle | undefined; face?: string | null }) {
  return (
    <View style={place} pointerEvents="none">
      <View style={styles.glowRoom}>
        <GlowText
          style={withScriptRoom([styles.script, { fontSize: size, lineHeight: Math.round(size * AFTERGLOW_SCRIPT_LINE) }, face ? { fontFamily: face } : null])}
          tube={colours.script}
          glow={colours.glow}
          strength={colours.dark ? 0.75 : 0.9}
          halos={size < 40 ? HALOS.slice(1) : HALOS}
        >
          {text}
        </GlowText>
      </View>
    </View>
  );
}

/** Chunky words at a size, with room over them for an accent ("É"). */
function heavyType(size: number): TextStyle {
  const room = Math.ceil(size * 0.24);
  return { fontSize: size, lineHeight: Math.ceil(size * AFTERGLOW_HEAVY_LINE), letterSpacing: size * AFTERGLOW_TRACKING, paddingTop: room, marginTop: -room };
}

/** Chunky words crossed at the foot by the handwriting. */
function Pair({
  lines,
  script,
  heavySize,
  scriptSize,
  colours,
  lean,
  face = null,
}: {
  /** The picked Business Name Font's face, over both: only the face, since
   *  the chunky word's measured width places the handwriting. */
  face?: string | null;
  lines: readonly string[];
  script: string;
  heavySize: number;
  scriptSize: number;
  colours: AfterglowColours;
  /** How far along the chunky word the handwriting starts, 0 to 1; left out, it ends with the word. */
  lean?: number | undefined;
}) {
  const heavyWidth = Math.max(0, ...lines.map(line => afterglowHeavyWidth(line, heavySize)));
  const scriptWidth = afterglowScriptWidth(script, scriptSize);
  const left = lean === undefined ? Math.max(0, heavyWidth * 0.96 - scriptWidth) : heavyWidth * lean;
  return (
    <View style={styles.pair}>
      {lines.map(line => (
        <NameText dropCap={line === lines[0]} key={line} style={withScriptRoom([styles.heavy, heavyType(heavySize), { color: colours.heavy }, face ? { fontFamily: face } : null])}>{line}</NameText>
      ))}
      {script ? (
        <AfterglowScript
          text={script}
          size={scriptSize}
          colours={colours}
          face={face}
          place={lines.length > 0 ? { alignSelf: "flex-start", marginLeft: Math.round(left), ...afterglowCross(script, heavySize, scriptSize) } : undefined}
        />
      ) : null}
    </View>
  );
}

export function AfterglowHero({
  pickedFont = null,
  name,
  phrase,
  kicker,
  location,
  accent,
  page,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  /** What they do, its parts split by "·". */
  kicker: string;
  location: string;
  accent: string;
  page: string;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = afterglowColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { heavy, script, person, trade } = afterglowName(name, afterDarkTrade(kicker).toLowerCase());
  const room = width > 0 ? width : 350;
  const { lines, size } = afterglowHeavyType(letterName(heavy, person ? "asWritten" : "lower", nameCase), room);
  // Only their name takes the AA / Ab / aa pick; what they do stays as it is.
  const words = !trade && nameCase ? letterName(script, "asWritten", nameCase) : script;
  const place = location.trim();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.welcome, { color: colours.ink }]}>{tr("discover.page.zebraWelcome")}</Text>
      <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        <Pair
          lines={lines}
          script={words}
          // A picked font takes the room each of the top's own faces was measured for.
          heavySize={pickedFitSize(size, lines, pickedFont, AFTERGLOW_HEAVY, AFTERGLOW_TRACKING)}
          scriptSize={pickedFitSize(afterglowScriptSize(words, size, room), [words], pickedFont, AFTERGLOW_SCRIPT)}
          colours={colours}
          face={pickedFont ? pickedFamily(pickedFont, "") : null}
        />
      </View>
      {phrase || place || tick ? (
        <View style={styles.place}>
          {place ? <Ionicons name="location-outline" size={18} color={colours.ink} /> : null}
          <Text style={[styles.placeText, { color: colours.ink }]}>{[phrase, place].filter(Boolean).join(" | ")}</Text>
          {tick}
        </View>
      ) : null}
      {onBookNow ? (
        <TouchableOpacity
          onPress={onBookNow}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={tr("discover.page.bookNowGoToServices")}
          style={[styles.book, { backgroundColor: colours.heavy }]}
        >
          <Text style={[styles.bookText, { color: colours.onHeavy }]}>{tr("discover.page.book")}</Text>
        </TouchableOpacity>
      ) : null}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Afterglow's titles: the chunky word, then the handwriting beside it
 *  (afterglowTitleScript gives it its capital). */
export const AFTERGLOW_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["about", "me"],
  policies: ["booking", "policies"],
  services: ["my", "services"],
  reviews: ["kind", "words"],
  hours: ["open", "hours"],
  contact: ["find", "me"],
  info: ["good to", "know"],
  portfolio: ["recent", "work"],
  specialities: ["what I", "love"],
  policyPages: ["before you", "book"],
  keyInfo: ["key", "info"],
  faq: ["your", "questions"],
  aftercare: ["after", "care"],
  custom: ["", ""],
  disclaimer: ["please", "note"],
};

/** The two parts of a title. A section's own name has its last word in the
 *  handwriting; a one-word name is chunky alone. */
export function afterglowTitleParts(section: PageSectionKey, custom: string | null): [string, string] {
  if (!custom) return AFTERGLOW_TITLES[section];
  const words = custom.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return [afterglowLower(custom.trim()), ""];
  return [afterglowLower(words.slice(0, -1).join(" ")), words[words.length - 1]!];
}

/** A title, centred. `small` is the hours and contact columns' size. */
export function AfterglowTitle({ section, custom, title, colours, small = false }: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  colours: AfterglowColours;
  small?: boolean;
}) {
  const [heavy, script] = afterglowTitleParts(section, custom);
  return <AfterglowWords heavy={heavy} script={script} label={title} colours={colours} size={small ? 46 : 60} room={small ? 150 : 320} style={small ? styles.titleSmall : styles.title} />;
}

/** Any chunky and handwritten pair used as a heading: on one line, the
 *  handwriting slightly over the chunky word's last letter and starting with
 *  a capital; one too long for that keeps the handwriting across its foot. */
function AfterglowWords({ heavy, script, label, colours, size, room, style }: { heavy: string; script: string; label: string; colours: AfterglowColours; size: number; room: number; style?: ViewStyle | undefined }) {
  const words = afterglowTitleScript(script);
  const beside = words ? afterglowBeside(heavy, words, room, size) : null;
  if (beside) {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={label} style={[styles.heading, style]}>
        <View style={styles.beside}>
          <Text style={[styles.heavy, heavyType(beside.heavySize), { color: colours.heavy }]}>{heavy}</Text>
          <AfterglowScript text={words} size={beside.scriptSize} colours={colours} place={{ marginLeft: -beside.tuck, marginTop: beside.drop }} />
        </View>
      </View>
    );
  }
  const { lines, size: fitted } = afterglowHeavyType(heavy, room);
  const heavySize = Math.min(size, fitted);
  // The handwriting starts 0.45 along the chunky word, so it has what's left of the room.
  const start = Math.max(...lines.map(line => afterglowHeavyWidth(line, heavySize))) * 0.45;
  const fits = Math.floor((room - start) / Math.max(0.2, afterglowScriptWidth(words, 1)));
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={label} style={[styles.heading, style]}>
      <Pair lines={lines} script={words} heavySize={heavySize} scriptSize={Math.max(20, Math.min(Math.round(size * 0.98), fits))} colours={colours} lean={0.45} />
    </View>
  );
}

/** Their portrait on two tilted dark cards beside "Meet Nia" and their words,
 *  signed "love, Nia". A business name with nobody in it says "about me" and
 *  isn't signed. With no portrait the words take the row and the title alone
 *  stays over on the right, as if the portrait were there (owner, 2026-12-19). */
export function AfterglowAbout({ uri, name, colours, children }: { uri: string | null | undefined; name: string; colours: AfterglowColours; children: React.ReactNode }) {
  useTranslation();
  const person = afterglowPerson(name);
  const label = person ? `${tr("discover.page.afterglowMeet")} ${person}` : PAGE_SECTION_TITLES.about;
  return (
    <View style={styles.aboutRow}>
      {uri ? (
        <View style={styles.portrait}>
          <View style={[styles.tilt, { backgroundColor: colours.shade, transform: [{ rotate: "-8deg" }] }]} />
          <View style={[styles.tilt, { backgroundColor: colours.shade, transform: [{ rotate: "6deg" }] }]} />
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
        </View>
      ) : null}
      <View style={styles.aboutSide}>
        <AfterglowWords
          heavy={person ? tr("discover.page.afterglowMeet") : AFTERGLOW_TITLES.about[0]}
          script={person ?? AFTERGLOW_TITLES.about[1]}
          label={label}
          colours={colours}
          size={52}
          room={176}
          style={uri ? undefined : styles.aboutTitleAlone}
        />
        <View style={styles.aboutText}>{children}</View>
        {person ? <AfterglowScript text={tr("discover.page.afterglowLove", { name: person })} size={31} colours={colours} place={styles.love} /> : null}
      </View>
    </View>
  );
}

export interface AfterglowPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** The policies two across, centred, with no boxes. */
export function AfterglowPolicies({ rows, colours }: { rows: readonly AfterglowPolicyRow[]; colours: AfterglowColours }) {
  return (
    <View style={styles.policies}>
      {rows.map(row => (
        <View key={row.label} style={styles.policy}>
          <Text style={[styles.policyLabel, { color: colours.heavy }]}>{afterglowLower(row.label)}</Text>
          <Text style={[styles.policyValue, { color: colours.ink }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.policyValue, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.policyValue, styles.policyTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Their work in one row that swipes, each photo on a tilted dark card. A
 *  list, so only the photos near the screen are drawn. */
export function AfterglowWork({ photos, colours, onOpen }: {
  photos: readonly { id: string; uri: string; caption: string | null }[];
  colours: AfterglowColours;
  onOpen?: ((index: number) => void) | undefined;
}) {
  return (
    <FlatList
      data={photos}
      horizontal
      keyExtractor={item => item.id}
      showsHorizontalScrollIndicator={false}
      style={styles.work}
      contentContainerStyle={styles.workContent}
      nestedScrollEnabled
      initialNumToRender={3}
      maxToRenderPerBatch={4}
      windowSize={5}
      renderItem={({ item, index }) => (
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => onOpen?.(index)}
          disabled={!onOpen}
          style={styles.workTile}
          accessibilityRole="imagebutton"
          accessibilityLabel={item.caption || `Portfolio photo ${index + 1} of ${photos.length}`}
        >
          <View style={[styles.tilt, { backgroundColor: colours.shade, transform: [{ rotate: index % 2 === 0 ? "-6deg" : "5deg" }] }]} />
          <Image source={{ uri: item.uri }} style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colours.ink, 0.12) }]} contentFit="cover" transition={0} recyclingKey={item.id} />
        </TouchableOpacity>
      )}
    />
  );
}

/** The foot: "thank you", and with their Instagram a line asking to be tagged. */
export function AfterglowThankYou({ handle, colours, onInstagram }: { handle: string; colours: AfterglowColours; onInstagram: () => void }) {
  useTranslation();
  const thank = tr("discover.page.afterglowThank");
  const you = tr("discover.page.afterglowYou");
  return (
    <View style={styles.thanks}>
      <AfterglowWords heavy={thank} script={you} label={`${thank} ${you}`.trim()} colours={colours} size={92} room={330} />
      {handle ? (
        <TouchableOpacity onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`} style={styles.tagMe}>
          <Text style={[styles.tagMeText, { color: colours.ink }]}>{tr("discover.page.afterglowTagMe", { handle })}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", alignItems: "center", paddingHorizontal: 20 },
  welcome: { fontFamily: AFTERGLOW_BODY, fontSize: 15, lineHeight: 22, textAlign: "center" },
  name: { alignSelf: "stretch", alignItems: "center", marginTop: 22 },
  pair: { alignItems: "center" },
  heavy: { fontFamily: AFTERGLOW_HEAVY, textAlign: "center" },
  script: { fontFamily: AFTERGLOW_SCRIPT, padding: GLOW_PAD },
  glowRoom: { margin: -GLOW_PAD },
  place: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12 },
  placeText: { flexShrink: 1, fontFamily: AFTERGLOW_BODY, fontSize: 15, lineHeight: 22, textAlign: "center" },
  book: { minHeight: 46, marginTop: 20, paddingHorizontal: 36, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  bookText: { fontFamily: AFTERGLOW_BODY_MEDIUM, fontSize: 15, lineHeight: 22 },
  details: { alignSelf: "stretch", alignItems: "center", paddingTop: 16 },
  heading: { alignItems: "center" },
  beside: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center" },
  title: { marginBottom: 14 },
  titleSmall: { marginBottom: 8 },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 28, paddingLeft: 8, paddingTop: 12 },
  portrait: { width: 124, height: 220 },
  tilt: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  // With no portrait the title stays where it sits beside one: 124 and the gap over.
  aboutTitleAlone: { marginLeft: 152 },
  aboutSide: { flex: 1, minWidth: 0 },
  aboutText: { marginTop: 8 },
  love: { alignSelf: "flex-end", marginTop: 2, marginRight: 8 },
  policies: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: 24 },
  policy: { width: "50%", paddingHorizontal: 10, alignItems: "center" },
  policyLabel: { fontFamily: AFTERGLOW_HEAVY, fontSize: 22, lineHeight: 25, letterSpacing: -0.3, textAlign: "center", marginBottom: 5 },
  policyValue: { fontFamily: AFTERGLOW_BODY, fontSize: 13, lineHeight: 20, textAlign: "center" },
  policyTag: { marginTop: 3, fontFamily: AFTERGLOW_BODY_MEDIUM },
  work: { marginHorizontal: -20 },
  workContent: { gap: 38, paddingHorizontal: 34, paddingVertical: 16 },
  workTile: { width: 170, height: 226 },
  thanks: { alignItems: "center", paddingTop: 30, paddingBottom: 48 },
  tagMe: { minHeight: 44, marginTop: 6, justifyContent: "center" },
  tagMeText: { fontFamily: AFTERGLOW_BODY, fontSize: 15, lineHeight: 22, textAlign: "center" },
});
