// src/features/providers/heroes/ReelHero.tsx
//
// The Reel page style, after the pink "Hair by …" Acuity template the owner
// sent on 2026-12-17 (round four, design canvas "Page styles: round four",
// artboard Filmstrip; reference .claude/handoffs/acuity-round4/1.png). It is
// called Reel because an older style already has the name Filmstrip.
//
// One plain page (barePage) in their colour. The top (hero 'reelTop'):
// "WELCOME TO" in small spaced capitals, the first word of the name huge in
// script in their colour with a paper-plane doodle trailing off it, the rest
// of the name in heavy capitals under it, "BASED IN …", and a strip of film
// in their colour running down the right edge with two of their photos in
// its frames. Titles (heading 'reelPair') lay a big script word over heavy
// capitals ("Booking" / "POLICIES") or the capitals over the script
// ("OPENING" / "Hours"). The About (flag `reelPage`) sits beside a round
// portrait ringed in their colour, under their name in script and "YOUR …
// ARTIST". Hours and contact are two boxes outlined in their colour; the
// policies (policies 'reelCross') sit two across split by lines of their
// colour; services (serviceLayout 'reelRows') are rows in heavy capitals
// with an outlined BOOK pill (buttonShape 'reelPill'); the work (photoLayout
// 'reelStrip') is a second strip of film across the page; their own short
// lists are outlined pills two across; and the page signs off "Thank you
// for booking with me", "Tag me in your SELFIES".

import React, { useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { statementArtistTitle } from "./StatementHero";
import { familyFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

export const REEL_SCRIPT = "MrsSaintDelafield-Regular";
export const REEL_HEAVY = "Montserrat-ExtraBold";
export const REEL_BODY = "Montserrat-Medium";
/** The pink of the page it's after, for a page with no usable colour. */
const REEL_PINK = "#D6247F";

function solid(colour: string | undefined | null): colour is string {
  return typeof colour === "string" && /^#[0-9a-f]{6}$/i.test(colour);
}

export interface ReelColours {
  /** The film: their colour as it is. */
  film: string;
  /** The sprocket holes: the page showing through. */
  hole: string;
  /** Big script words and the lines of the boxes and rules (3:1 on the page). */
  script: string;
  /** Small words in their colour (4.5:1 on the page). */
  text: string;
  /** Words and icons on the film or a filled circle of their colour. */
  onFilm: string;
  /** "SELFIES"'s hard shadow, a step deeper (or lighter on a dark page). */
  shadow: string;
}

/** Reel's colours from their colour and the page's. */
export function reelColours(accent: string, page: string): ReelColours {
  const ground = solid(page) ? page : "#FFFFFF";
  const film = solid(accent) ? accent : REEL_PINK;
  const dark = contrastRatio(ground, "#000000") < contrastRatio(ground, "#FFFFFF");
  return {
    film,
    hole: ground,
    script: accentOnSheet(film, ground, 3),
    text: accentOnSheet(film, ground, 4.5),
    onFilm: contrastRatio(film, "#FFFFFF") >= contrastRatio(film, "#1A1416") ? "#FFFFFF" : "#1A1416",
    shadow: dark ? blend(film, "#FFFFFF", 0.55) : blend(film, "#000000", 0.45),
  };
}

/** The name as Reel sets it: the first word in script, the rest in heavy capitals. */
export function reelName(name: string): { script: string; caps: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { script: words[0] ?? "", caps: words.slice(1).join(" ") };
}

/** The name the About writes in script: the person after "by" ("Hair by
 *  Amara" → "Amara"), else the name's first word. */
export function reelAboutName(name: string): string {
  const by = /\bby\s+(.+)$/i.exec(name.trim());
  if (by?.[1]) return by[1].trim().split(/\s+/)[0] ?? "";
  return name.trim().split(/\s+/)[0] ?? "";
}

/** The About name's size: 60 for a short name, smaller for a long one so it
 *  stays inside the column beside the portrait. */
export function reelAboutSize(word: string): number {
  return word.length <= 6 ? 60 : Math.max(word.length > 14 ? 22 : 36, Math.round(360 / word.length));
}

/** Mrs Saint Delafield's own line: 0.906 of its size above the baseline and
 *  0.619 under it (measured from the font file), rounded up. */
export const REEL_SCRIPT_LINE = 1.55;

/**
 * A script word at `size`, set as if on a line `tight` times its size, with
 * room round its loops so nothing is cut. iOS only centres a line when its
 * height is at least the font's own; on a shorter one it cuts the tops of
 * the letters off (owner, 2026-12-18: Reel's titles cut off on a phone; the
 * browser never shows it). So the word always gets the font's full line, and
 * the difference is taken back as negative margin: it sits where the tight
 * line put it, on the web and on a phone. The padding round its loops is
 * given back the same way.
 */
export function reelScriptType(size: number, tight: number): TextStyle {
  const across = Math.ceil(size * 0.4);
  const down = Math.ceil(size * 0.25);
  const lineHeight = Math.ceil(size * REEL_SCRIPT_LINE);
  const giveBack = (lineHeight - Math.round(size * tight)) / 2;
  return {
    fontSize: size,
    lineHeight,
    paddingHorizontal: across,
    marginHorizontal: -across,
    paddingVertical: down,
    marginTop: -down - giveBack,
    marginBottom: -down - giveBack,
  };
}

/** The size the first word is drawn at in a column `width` wide. */
export function reelScriptSize(word: string, width: number): number {
  if (width <= 0) return 96;
  // Mrs Saint Delafield runs about 0.42 of its size a letter.
  const fitted = width / (Math.max(word.length, 2) * 0.42);
  // It may run on over the film, but a name written as one long handle comes
  // down further, so it doesn't run off the page.
  return Math.round(Math.max(Math.min(56, fitted * 1.55), Math.min(112, fitted)));
}

/** A column (or row) of sprocket holes in the page's colour. */
function Sprockets({ count, colour, across = false }: { count: number; colour: string; across?: boolean }) {
  return (
    <View style={[across ? styles.holesAcross : styles.holesDown]} pointerEvents="none">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[across ? styles.holeAcross : styles.holeDown, { backgroundColor: colour }]} />
      ))}
    </View>
  );
}

/** The paper plane and its dotted loop, trailing off the script word. */
function PaperPlane({ colour }: { colour: string }) {
  return (
    <Svg width={92} height={64} viewBox="0 0 92 64" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M2 54 C 20 62, 36 44, 28 34 C 20 26, 8 42, 26 46 C 46 52, 62 30, 72 20" fill="none" stroke={colour} strokeWidth={1.4} strokeDasharray="3 3" />
      <Path d="M64 16 L90 4 L78 30 L72 21 Z M72 21 L90 4" fill="none" stroke={colour} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}

const STRIP_FRAME = { width: 92, height: 148 };

export function ReelHero({
  name,
  location,
  heroText,
  heroSub,
  accent,
  page,
  photoUris,
  onOpenPhoto,
  tick,
  details,
  pickedNameStyle,
  photosOff = false,
}: {
  name: string;
  location: string;
  heroText: string;
  heroSub: string;
  accent: string;
  /** The page's colour, which shows through the sprocket holes. */
  page: string;
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font they picked, which replaces the script. */
  pickedNameStyle: TextStyle | null;
  /** Branding → Your Photos switched off: no strip of film, the name takes the width. */
  photosOff?: boolean;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = reelColours(accent, page);
  const [column, setColumn] = useState(0);
  const onColumn = (e: LayoutChangeEvent) => setColumn(Math.round(e.nativeEvent.layout.width));
  const { script, caps } = reelName(name);
  const size = reelScriptSize(script, column);
  const scriptWord = letterName(script, "asWritten", nameCase);
  // A picked font is drawn no wider than Mrs Saint Delafield ran, ink to ink,
  // with the room round its own loops: Reel's room was cut for its own script,
  // and Pinyon's or Ballet's swashes ran past it (owner, 2026-12-24:
  // "cursive or script fonts cut off").
  const pickedFamily = typeof pickedNameStyle?.fontFamily === "string" ? pickedNameStyle.fontFamily : null;
  const pickedSize = pickedFamily ? familyFitSize(size, [scriptWord], pickedFamily, REEL_SCRIPT) : size;
  const frames = [photoUris[0], photoUris[1]];
  const tone = withAlpha(colours.onFilm, 0.18);
  return (
    <View style={[styles.wrap, photosOff ? styles.wrapNoPhotos : null]}>
      {photosOff ? null : (
      <View style={styles.strip} pointerEvents="box-none">
        <View style={[styles.film, { backgroundColor: colours.film }]}>
          <View style={styles.holesLeft}><Sprockets count={22} colour={colours.hole} /></View>
          <View style={styles.holesRight}><Sprockets count={22} colour={colours.hole} /></View>
          {frames.map((uri, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={0.95}
              disabled={!uri || !onOpenPhoto}
              onPress={uri && onOpenPhoto ? () => onOpenPhoto(index) : undefined}
              accessibilityRole={uri ? "imagebutton" : undefined}
              accessibilityLabel={uri ? tr("discover.page.featuredWork", { name }) : undefined}
              style={[styles.frame, { backgroundColor: tone }]}
            >
              {uri ? <HeroPhoto uri={uri} /> : null}
            </TouchableOpacity>
          ))}
        </View>
      </View>
      )}
      <View style={[styles.column, photosOff ? styles.columnWide : null]} onLayout={onColumn}>
        <Text style={[styles.welcome, { color: heroText }]}>{tr("discover.page.reelWelcome").toUpperCase()}</Text>
        <View style={styles.nameBlock} accessible accessibilityRole="header" accessibilityLabel={name}>
          <View style={styles.scriptRow}>
            <Text
              // No one-line clamp: with the room round its loops given back as
              // negative margin, the web squeezes a clamped word to an ellipsis.
              style={
                pickedFamily
                  ? withScriptRoom([styles.script, { fontSize: pickedSize, lineHeight: Math.ceil(pickedSize * 1.1), color: colours.script, fontFamily: pickedFamily }])
                  : [styles.script, reelScriptType(size, 1.1), { color: colours.script }]
              }
            >
              {scriptWord}
            </Text>
            <View style={styles.plane}><PaperPlane colour={colours.script} /></View>
          </View>
          {caps ? (
            <View style={styles.capsRow}>
              <Text style={[styles.caps, { color: heroText }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
                {letterName(caps, "upper", nameCase)}
              </Text>
              {tick}
            </View>
          ) : tick ? <View style={styles.capsRow}>{tick}</View> : null}
        </View>
        {location.trim() ? (
          <Text style={[styles.area, { color: heroSub }]}>{tr("discover.page.glamBasedIn", { place: location.trim() }).toUpperCase()}</Text>
        ) : null}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Reel's titles: [script word, capitals, which comes first]. A Custom
 *  section's own name is all capitals. */
export const REEL_TITLES: Record<PageSectionKey, [string, string, "script" | "caps"]> = {
  about: ["Meet", "THE ARTIST", "script"],
  policies: ["Booking", "POLICIES", "script"],
  services: ["Signature", "SERVICES", "script"],
  reviews: ["Kind", "WORDS", "script"],
  hours: ["Hours", "OPENING", "caps"],
  contact: ["Touch", "GET IN", "caps"],
  info: ["Know", "GOOD TO", "caps"],
  portfolio: ["Recent", "WORK", "script"],
  specialities: ["My", "SPECIALITIES", "script"],
  policyPages: ["Book", "BEFORE YOU", "caps"],
  keyInfo: ["Information", "KEY", "caps"],
  faq: ["Questions", "YOUR", "caps"],
  aftercare: ["Aftercare", "YOUR", "caps"],
  custom: ["", "", "script"],
  disclaimer: ["Disclaimer", "THE", "caps"],
};

/** A big script word laid over heavy capitals, or the capitals over the script, centred. */
export function ReelTitle({
  section,
  custom,
  title,
  ink,
  script,
  size = "section",
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  /** The script word's colour. */
  script: string;
  /** Hours and contact's titles are a step smaller, inside their boxes. */
  size?: "section" | "box";
}) {
  const [ownScript, ownCaps, first] = custom ? ["", custom.toUpperCase(), "script" as const] : REEL_TITLES[section];
  const box = size === "box";
  const scriptSize = box ? 40 : 56;
  const pen = ownScript ? (
    <Text style={[styles.titleScript, reelScriptType(scriptSize, 1.05), { color: script }]}>
      {ownScript}
    </Text>
  ) : null;
  const heavy = (
    <Text
      style={[styles.titleCaps, box && styles.titleCapsBox, { color: ink }, pen && (first === "script" ? { marginTop: box ? -14 : -24 } : null)]}
      numberOfLines={2}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
    >
      {ownCaps}
    </Text>
  );
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.titleWrap, box && styles.titleWrapBox]}>
      {first === "script" ? <>{pen}{heavy}</> : (
        <>
          {heavy}
          {pen ? <View style={{ marginTop: box ? -12 : -18 }}>{pen}</View> : null}
        </>
      )}
    </View>
  );
}

/** Reel's About: their portrait in a ring of their colour beside their name
 *  in script over "YOUR … ARTIST" and their words, centred. With no
 *  portrait, all of it sits centred on its own. */
export function ReelAbout({
  uri,
  name,
  kicker,
  ink,
  colours,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  kicker: string;
  ink: string;
  colours: ReelColours;
  children: React.ReactNode;
}) {
  const aboutSize = reelAboutSize(reelAboutName(name));
  const heading = (
    <View accessible accessibilityRole="header" accessibilityLabel={statementArtistTitle(kicker)} style={styles.aboutHeading}>
      <Text style={[styles.titleScript, reelScriptType(aboutSize, 1.07), { color: colours.script }]}>
        {reelAboutName(name)}
      </Text>
      <Text style={[styles.titleCaps, styles.artistCaps, { color: ink }]} numberOfLines={2}>{statementArtistTitle(kicker)}</Text>
    </View>
  );
  return (
    <View style={uri ? styles.aboutRow : undefined}>
      {uri ? (
        <View style={[styles.portraitRing, { borderColor: colours.script }]}>
          <Image source={{ uri }} style={styles.portrait} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
        </View>
      ) : null}
      <View style={uri ? styles.aboutSide : styles.aboutAlone}>
        {heading}
        <View style={styles.aboutText}>{children}</View>
      </View>
    </View>
  );
}

/** A box outlined in their colour, its title inside its top. */
export function ReelBox({ line, children }: { line: string; children: React.ReactNode }) {
  return <View style={[styles.box, { borderColor: line }]}>{children}</View>;
}

/** A line in the contact box: their colour in a small circle with the icon, then the words. */
export function ReelContactLine({
  icon,
  text,
  ink,
  colours,
  onPress,
  label,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  text: string;
  ink: string;
  colours: ReelColours;
  onPress?: (() => void) | undefined;
  label: string;
}) {
  const body = (
    <View style={styles.contactLine}>
      <View style={[styles.contactDot, { backgroundColor: colours.script }]}>
        <Ionicons name={icon} size={10} color={contrastRatio(colours.script, "#FFFFFF") >= 3 ? "#FFFFFF" : "#1A1416"} />
      </View>
      <Text style={[styles.contactText, { color: ink }]} numberOfLines={2}>{text}</Text>
    </View>
  );
  return onPress ? (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${label}: ${text}`}>
      {body}
    </TouchableOpacity>
  ) : body;
}

export interface ReelPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

/** The policies two across, split by lines of their colour: one between the
 *  columns, one under each row but the last. */
export function ReelCross({ rows, ink, sub, colours }: { rows: readonly ReelPolicyRow[]; ink: string; sub: string; colours: ReelColours }) {
  const pairs: ReelPolicyRow[][] = [];
  for (let at = 0; at < rows.length; at += 2) pairs.push(rows.slice(at, at + 2));
  return (
    <View>
      {pairs.map((pair, rowIndex) => (
        <View key={pair.map(row => row.label).join("|")} style={[styles.crossRow, rowIndex < pairs.length - 1 && { borderBottomWidth: 1.5, borderBottomColor: colours.script }]}>
          {pair.map((row, index) => (
            <View
              key={row.label}
              style={[styles.crossCell, index === 0 && pair.length > 1 && { borderRightWidth: 1.5, borderRightColor: colours.script }]}
            >
              <Ionicons name={row.icon} size={24} color={ink} />
              <Text style={[styles.crossLabel, { color: ink }]}>{row.label.toUpperCase()}</Text>
              <Text style={[styles.crossValue, { color: sub }]}>{row.value}</Text>
              {row.notes?.map(note => <Text key={note} style={[styles.crossValue, { color: sub }]}>{note}</Text>)}
              {row.tag ? <Text style={[styles.crossValue, styles.crossTag, { color: colours.text }]}>{row.tag}</Text> : null}
            </View>
          ))}
          {pair.length < 2 ? <View style={styles.crossCell} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Their work on a strip of film across the page, tilted a touch, that swipes. */
export function ReelStrip({
  photos,
  colours,
  onOpen,
}: {
  photos: readonly { id: string; uri: string; caption?: string | null }[];
  colours: ReelColours;
  onOpen?: ((index: number) => void) | undefined;
}) {
  if (photos.length === 0) return null;
  return (
    <View style={[styles.band, { backgroundColor: colours.film }]}>
      <View style={styles.bandHolesTop}><Sprockets count={40} colour={colours.hole} across /></View>
      <View style={styles.bandHolesBottom}><Sprockets count={40} colour={colours.hole} across /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bandRow}>
        {photos.map((photo, index) => (
          <TouchableOpacity
            key={photo.id}
            activeOpacity={0.9}
            disabled={!onOpen}
            onPress={onOpen ? () => onOpen(index) : undefined}
            accessibilityRole="imagebutton"
            accessibilityLabel={photo.caption || `Portfolio photo ${index + 1}`}
            style={[styles.bandFrame, { backgroundColor: withAlpha(colours.onFilm, 0.18) }]}
          >
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} fadeDuration={0} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

/** The foot: a little strip of two of their photos beside "Thank you for
 *  booking with me", then, with their Instagram, "Tag me in your SELFIES". */
export function ReelThankYou({
  photos,
  handle,
  ink,
  sub,
  colours,
  onInstagram,
}: {
  photos: readonly string[];
  handle: string;
  ink: string;
  sub: string;
  colours: ReelColours;
  onInstagram?: (() => void) | undefined;
}) {
  useTranslation();
  return (
    <View style={styles.thanks}>
      {photos.length > 0 ? (
        <View style={[styles.mini, { backgroundColor: colours.film }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.miniHolesLeft}><Sprockets count={12} colour={colours.hole} /></View>
          <View style={styles.miniHolesRight}><Sprockets count={12} colour={colours.hole} /></View>
          {photos.slice(0, 2).map(uri => (
            <Image key={uri} source={{ uri }} style={styles.miniFrame} fadeDuration={0} />
          ))}
        </View>
      ) : null}
      <View style={styles.thanksWords}>
        <Text style={[styles.titleScript, reelScriptType(54, 58 / 54), { color: colours.script }]}>
          {tr("discover.page.bulletinThankYou")}
        </Text>
        <Text style={[styles.thanksLine, { color: ink }]}>{tr("discover.page.reelForBooking").toUpperCase()}</Text>
        {handle ? (
          <TouchableOpacity onPress={onInstagram} disabled={!onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`} style={styles.tagMe}>
            <Text style={[styles.tagLead, { color: colours.text }]}>{tr("discover.page.reelTagMeIn").toUpperCase()}</Text>
            {/* The hard shadow is a copy set off behind: the web drops a
                text shadow with no blur. */}
            <View>
              <Text style={[styles.selfies, styles.selfiesShadow, { color: colours.shadow }]} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no">
                {tr("discover.page.reelSelfies").toUpperCase()}
              </Text>
              <Text style={[styles.selfies, { color: colours.script }]} numberOfLines={1}>
                {tr("discover.page.reelSelfies").toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.handle, { color: sub }]}>{`@${handle}`.toUpperCase()}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const STRIP_WIDTH = 132;

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", minHeight: 330, paddingHorizontal: 22, paddingBottom: 12 },
  strip: { position: "absolute", top: -14, right: -6, width: STRIP_WIDTH, height: 344, transform: [{ rotate: "1.5deg" }] },
  film: { flex: 1, paddingVertical: 16, alignItems: "center", gap: 12, overflow: "hidden" },
  holesLeft: { position: "absolute", left: 6, top: 0, bottom: 0 },
  holesRight: { position: "absolute", right: 6, top: 0, bottom: 0 },
  holesDown: { flex: 1, justifyContent: "space-evenly" },
  holesAcross: { flexDirection: "row", justifyContent: "space-evenly" },
  holeDown: { width: 6, height: 7, borderRadius: 1 },
  holeAcross: { width: 7, height: 6, borderRadius: 1 },
  frame: { width: STRIP_FRAME.width, height: STRIP_FRAME.height, overflow: "hidden" },
  column: { width: "64%", marginTop: 40 },
  wrapNoPhotos: { minHeight: 0 },
  columnWide: { width: "88%", marginTop: 24 },
  welcome: { fontFamily: REEL_BODY, fontSize: 10, lineHeight: 14, letterSpacing: 3.2 },
  nameBlock: { marginTop: 4 },
  scriptRow: { flexDirection: "row", alignItems: "flex-start" },
  script: { fontFamily: REEL_SCRIPT, includeFontPadding: false },
  plane: { marginLeft: -26, marginTop: 2 },
  capsRow: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: 56, marginTop: -6 },
  caps: { flexShrink: 1, fontFamily: REEL_HEAVY, fontSize: 22, lineHeight: 26, letterSpacing: 0.2 },
  area: { marginTop: 26, fontFamily: REEL_BODY, fontSize: 9.5, lineHeight: 14, letterSpacing: 2.8 },
  details: { marginTop: 18, alignItems: "flex-start" },
  titleWrap: { alignItems: "center", marginBottom: 18 },
  titleWrapBox: { marginBottom: 8 },
  titleScript: { fontFamily: REEL_SCRIPT, textAlign: "center", includeFontPadding: false },
  titleCaps: { fontFamily: REEL_HEAVY, fontSize: 17, lineHeight: 21, letterSpacing: 0.3, textAlign: "center", zIndex: 1 },
  titleCapsBox: { fontSize: 15, lineHeight: 19 },
  aboutHeading: { alignItems: "center" },
  artistCaps: { fontSize: 15, lineHeight: 19, marginTop: -14 },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  portraitRing: { width: 146, height: 146, borderRadius: 73, borderWidth: 3, padding: 4 },
  portrait: { flex: 1, borderRadius: 66 },
  aboutSide: { flex: 1, minWidth: 0, alignItems: "center" },
  aboutAlone: { alignItems: "center", paddingHorizontal: 18 },
  aboutText: { marginTop: 10, alignSelf: "stretch", alignItems: "center" },
  box: { flex: 1, borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 10, paddingTop: 14, paddingBottom: 16 },
  contactLine: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 4 },
  contactDot: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  contactText: { flexShrink: 1, fontFamily: REEL_BODY, fontSize: 11, lineHeight: 15 },
  crossRow: { flexDirection: "row" },
  crossCell: { flex: 1, alignItems: "center", paddingHorizontal: 12, paddingVertical: 16 },
  crossLabel: { marginTop: 6, marginBottom: 4, fontFamily: REEL_BODY, fontSize: 10, lineHeight: 14, letterSpacing: 1.4, textAlign: "center" },
  crossValue: { fontFamily: REEL_BODY, fontSize: 10.5, lineHeight: 16, textAlign: "center" },
  crossTag: { marginTop: 4 },
  band: { marginHorizontal: -30, paddingVertical: 22, transform: [{ rotate: "-1.5deg" }] },
  bandHolesTop: { position: "absolute", left: 0, right: 0, top: 6 },
  bandHolesBottom: { position: "absolute", left: 0, right: 0, bottom: 6 },
  bandRow: { gap: 10, paddingHorizontal: 40 },
  bandFrame: { width: 118, height: 132, overflow: "hidden" },
  thanks: { flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 40, paddingBottom: 34, paddingHorizontal: 4 },
  mini: { paddingVertical: 10, paddingHorizontal: 14, gap: 8, transform: [{ rotate: "-4deg" }] },
  miniHolesLeft: { position: "absolute", left: 4, top: 0, bottom: 0 },
  miniHolesRight: { position: "absolute", right: 4, top: 0, bottom: 0 },
  miniFrame: { width: 72, height: 84 },
  thanksWords: { flex: 1, alignItems: "center" },
  thanksLine: { marginTop: -16, fontFamily: REEL_BODY, fontSize: 11, lineHeight: 15, letterSpacing: 0.4, textAlign: "center" },
  tagMe: { alignItems: "center", marginTop: 14 },
  tagLead: { fontFamily: REEL_HEAVY, fontSize: 15, lineHeight: 19, textAlign: "center" },
  selfies: { fontFamily: REEL_HEAVY, fontSize: 40, lineHeight: 46, letterSpacing: -0.4, textAlign: "center" },
  selfiesShadow: { position: "absolute", left: 2, top: 2, right: -2 },
  handle: { marginTop: 6, fontFamily: REEL_BODY, fontSize: 9.5, lineHeight: 13, letterSpacing: 2 },
});
