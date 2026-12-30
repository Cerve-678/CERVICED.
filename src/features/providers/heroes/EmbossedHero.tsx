// src/features/providers/heroes/EmbossedHero.tsx
//
// The Embossed page style (round 4, 2026-11-15): blind emboss, tone on tone.
// React Native draws one text shadow per Text, and a pressed letter needs
// two (a lit edge and a shaded edge), so EmbossedText stacks two offset
// copies under the real text. The copies are hidden from screen readers.

import React from "react";
import { Image, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Defs, Path, Text as SvgText, TextPath } from "react-native-svg";

import { blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { nameLines } from "./nameLines";
import { pickedFace } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** The lit and shaded edges for a press into paper of this colour. */
export function pressEdges(paper: string): { high: string; shade: string; drop: string } {
  return isDarkColor(paper)
    ? { high: "rgba(255,255,255,0.14)", shade: "rgba(0,0,0,0.65)", drop: "rgba(0,0,0,0.3)" }
    : { high: "rgba(255,255,255,0.95)", shade: "rgba(70,52,40,0.34)", drop: "rgba(70,52,40,0.12)" };
}

/** How finely pressedFace steps from the paper toward the ink. */
const FACE_STEPS = 50;

/**
 * The face of letters pressed into paper of this colour: a shade off the
 * paper toward its ink, just far enough to read at 3:1 (display type). The
 * face used to be the paper itself, so only the edges showed, and on the
 * Brown or Milk content area the words all but disappeared.
 */
export function pressedFace(paper: string, minContrast = 3): string {
  const ink = isDarkColor(paper) ? "#F2EDEA" : "#26201E";
  for (let step = 1; step <= FACE_STEPS; step++) {
    const face = blend(paper, ink, step / FACE_STEPS);
    if (contrastRatio(face, paper) >= minContrast) return face;
  }
  return ink;
}

/** A plate mark: the dip a printing plate leaves round a print, shaded along
 *  its top and left inner edge and lit along the bottom and right. */
export function plateMarkEdges(paper: string): ViewStyle {
  const { high, shade } = pressEdges(paper);
  return {
    backgroundColor: blend(paper, "#000000", 0.03),
    borderTopColor: shade,
    borderLeftColor: shade,
    borderBottomColor: high,
    borderRightColor: high,
  };
}

/**
 * Text pressed up out of the page (`raised`, the default) or down into it,
 * drawn in the paper's own colour so only its edges show.
 */
export function EmbossedText({
  children,
  paper,
  style,
  raised = true,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  edges,
  face,
  depth = 1,
  lift,
  soft = false,
  dropCap = false,
}: {
  children: string;
  paper: string;
  /** The business name (not a title): takes the drop cap when it's picked. */
  dropCap?: boolean;
  style: StyleProp<TextStyle>;
  raised?: boolean;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
  /** Stronger edges than the paper's own, for a press that has to read from a distance (the hero). */
  edges?: { high: string; shade: string; drop: string };
  /** The letters' own face, when it should sit a shade off the paper so they read more clearly. */
  face?: string | undefined;
  /** How far the edges stand off the letter, in points. */
  depth?: number;
  /** A soft shadow under the face, so it reads without changing its colour (Studio). */
  lift?: string;
  /** Soft edges and no drop shadow under the letters, like a blind press
   *  into card stock (owner's "faces by ria" reference, 2026-12-20). */
  soft?: boolean;
}) {
  const { high, shade, drop } = edges ?? pressEdges(paper);
  const fit = { numberOfLines, adjustsFontSizeToFit, minimumFontScale };
  // Raised: lit from the top left, so the light edge is up-left and the shade
  // down-right. Pressed in, the other way round.
  const lit = (raised ? -1 : 1) * depth;
  const hidden = { accessible: false, importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true };
  // A soft press blurs each edge into the paper instead of a hard sliver.
  const blur = (colour: string) => (soft ? { textShadowColor: colour, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: depth * 0.8 } : null);
  return (
    <View style={pressStyles.stack}>
      <NameText dropCap={dropCap}
        {...fit}
        {...hidden}
        style={[style, StyleSheet.absoluteFill, { color: shade, transform: [{ translateX: -lit }, { translateY: -lit * 1.5 }] }, blur(shade)]}
      >
        {children}
      </NameText>
      <NameText dropCap={dropCap}
        {...fit}
        {...hidden}
        style={[style, StyleSheet.absoluteFill, { color: high, transform: [{ translateX: lit }, { translateY: lit }] }, blur(high)]}
      >
        {children}
      </NameText>
      <NameText dropCap={dropCap}
        {...fit}
        style={[
          style,
          { color: face ?? paper },
          raised && !soft ? { textShadowColor: drop, textShadowOffset: { width: 1, height: 3 }, textShadowRadius: 5 } : null,
          lift ? { textShadowColor: lift, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 } : null,
        ]}
      >
        {children}
      </NameText>
    </View>
  );
}

/**
 * The hero's press: deeper and higher-contrast than a card's, because it's
 * pressed straight into the theme backdrop with no sheet of paper round it,
 * and the name has to read clearly at a glance.
 */
export function heroPress(backdrop: string): { edges: { high: string; shade: string; drop: string }; face: string; ink: string } {
  // Blind emboss, tone on tone (owner, 2026-12-20, after a "faces by ria"
  // brand suite): the letters are the backdrop's own colour, a hair lighter
  // where the light catches them, and they read by their soft lit and shaded
  // edges alone. The face used to be lifted well off the backdrop with a drop
  // shadow under it, which read as printed light letters, not a press.
  return isDarkColor(backdrop)
    ? {
        edges: { high: "rgba(255,255,255,0.2)", shade: "rgba(0,0,0,0.6)", drop: "transparent" },
        face: blend(backdrop, "#FFFFFF", 0.05),
        ink: blend(backdrop, "#FFFFFF", 0.32),
      }
    : {
        edges: { high: "rgba(255,255,255,0.7)", shade: "rgba(50,36,28,0.36)", drop: "transparent" },
        face: blend(backdrop, "#FFFFFF", 0.03),
        ink: blend(backdrop, "#26201E", 0.3),
      };
}

/** The place as it fits round the ring: the part before the first comma when the whole is too long to go round. */
export function ringWords(location: string): string {
  const whole = location.trim().toUpperCase();
  return whole.length > 24 ? (whole.split(",")[0] ?? whole).trim() : whole;
}

/** Fine paper grain over the whole top, like card stock. */
const PAPER_GRAIN = require("../../../../assets/images/paper-grain.png");

/** How far out from the logo's centre the words round the ring run. */
const WORDS_R = 76;
const STAMP_BOX = (WORDS_R + 12) * 2;

/** The place in small spaced capitals round the top of the stamped ring, pressed into the paper. */
function RingWords({ words, ink, high }: { words: string; ink: string; high: string }) {
  const id = `ring-words-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const c = STAMP_BOX / 2;
  // A half circle over the top, left to right, so the words read upright.
  const d = `M ${c - WORDS_R} ${c} A ${WORDS_R} ${WORDS_R} 0 0 1 ${c + WORDS_R} ${c}`;
  const text = (fill: string, dx: number, dy: number) => (
    <SvgText fill={fill} fontFamily="Jost-Regular" fontSize={10} letterSpacing={3.2} textAnchor="middle" x={dx} y={dy}>
      <TextPath href={`#${id}`} startOffset="50%">{words}</TextPath>
    </SvgText>
  );
  return (
    <Svg width={STAMP_BOX} height={STAMP_BOX} style={pressStyles.ringWords} pointerEvents="none">
      <Defs>
        <Path id={id} d={d} fill="none" />
      </Defs>
      {text(high, 0.6, 0.8)}
      {text(ink, 0, 0)}
    </Svg>
  );
}

/**
 * Embossed's hero, pressed straight into the theme backdrop (no card, owner
 * 2026-11-15): the logo sits in a blind-stamped ring with the place pressed
 * round it, the name is pressed into the backdrop in lowercase Gilda Display,
 * and what they do runs over its foot in a looping Mrs Saint Delafield script
 * (owner's "faces by ria" reference, 2026-12-20). The stars, years and slots
 * pill sit under it.
 */
export function PressedHero({
  pickedFont = null,
  name,
  phrase,
  location,
  backdrop,
  logo,
  details,
  tick,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** "Lashes & brows", from kickerPhrase. */
  phrase: string;
  location: string;
  /** The theme's backdrop colour, which the letters are pressed into. */
  backdrop: string;
  logo: React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const press = heroPress(backdrop);
  const { edges, face } = press;
  const around = location ? ringWords(location) : "";
  return (
    <View style={pressStyles.wrap}>
      {/* One flat sheet of card in their colour, with a fine grain: a blind
          press only reads where the paper round the letters is the letters'
          own colour, and a gradient behind them broke that. */}
      <View style={[pressStyles.paper, { backgroundColor: backdrop }]} pointerEvents="none">
        <Image source={PAPER_GRAIN} resizeMode="repeat" fadeDuration={0} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%", opacity: isDarkColor(backdrop) ? 0.3 : 0.4 }]} />
      </View>
      <View style={pressStyles.stamp} accessible={!!around} accessibilityLabel={location || undefined}>
        {around ? <RingWords words={around} ink={press.ink} high={edges.high} /> : null}
        {/* A blind stamp: a shaded ring up-left and a lit one down-right read as pressed in. */}
        <View style={[pressStyles.ring, { borderColor: edges.shade }]} pointerEvents="none" />
        <View style={[pressStyles.ring, pressStyles.ringLit, { borderColor: edges.high }]} pointerEvents="none" />
        {logo}
      </View>
      <View style={pressStyles.nameBlock} accessible accessibilityRole="header" accessibilityLabel={name}>
        <EmbossedText
          paper={backdrop}
          face={face}
          edges={edges}
          depth={1.2}
          soft
          style={withScriptRoom([pressStyles.name, pickedFace(pressStyles.name, pickedFont)])}
          numberOfLines={nameLines(name, 2)}
          adjustsFontSizeToFit
          minimumFontScale={0.45}
          dropCap
        >
          {letterName(name, "lower", nameCase)}
        </EmbossedText>
        {phrase ? (
          <View style={pressStyles.scriptWrap}>
            <EmbossedText
              paper={backdrop}
              face={face}
              edges={edges}
              depth={1}
              soft
              style={pressStyles.script}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {phrase}
            </EmbossedText>
          </View>
        ) : null}
      </View>
      {tick}
      <View style={pressStyles.details}>{details}</View>
    </View>
  );
}

/** The hero's first line sits below the header buttons, like the other text-first heroes. */
const PRESS_TOP = 56;

const pressStyles = StyleSheet.create({
  stack: { alignSelf: "stretch", flexShrink: 1 },
  wrap: { paddingHorizontal: 20, marginTop: PRESS_TOP, marginBottom: 24, alignItems: "center" },
  // The ring is drawn round the logo's centre; the logo is 104 (owner 2026-11-16: bigger, and centred).
  stamp: { width: 128, height: 128, alignItems: "center", justifyContent: "center", marginTop: 14, marginBottom: 10 },
  ringWords: { position: "absolute", left: 64 - STAMP_BOX / 2, top: 64 - STAMP_BOX / 2 },
  // Runs well past the top's own box so the grain reaches its edges and the top of the screen.
  paper: { position: "absolute", overflow: "hidden", top: -PRESS_TOP - 200, left: -200, right: -200, bottom: -60 },
  ring: { position: "absolute", top: 0, left: 0, width: 126, height: 126, borderRadius: 63, borderWidth: 1.5 },
  ringLit: { top: 1.5, left: 1.5 },
  nameBlock: { alignSelf: "stretch", alignItems: "center" },
  // The lettering of the owner's "faces by ria" reference (2026-12-20): a
  // fine, high-contrast serif in lowercase, set close, with a looping hand
  // script under it. 1.3x line height keeps ascenders and capitals whole.
  name: { fontFamily: "GildaDisplay-Regular", fontSize: 54, lineHeight: 70, letterSpacing: -0.5, textAlign: "center" },
  scriptWrap: { alignSelf: "stretch", marginTop: -22 },
  // A looping monoline script: 1.6x line height and room either side for its swashes.
  script: { fontFamily: "MrsSaintDelafield-Regular", fontSize: 60, lineHeight: 96, paddingHorizontal: 18, textAlign: "center" },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
