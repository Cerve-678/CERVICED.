// src/features/providers/heroes/NameText.tsx
//
// The business name with a drop cap (Branding → Name, owner 2026-12-30, A2
// on the name-font boards): the first letter about twice as tall as the rest,
// on the same baseline, in whatever font the name is in. Every top draws the
// name's first line through <NameText> in place of <Text>; with any other
// pick it is exactly the <Text> it replaces.
//
// The rest of the line is drawn a little smaller, so the line takes no more
// room across than the top measured for it, and the big letter's line is
// tall enough for it, so iOS doesn't cut its top off.

import React from "react";
import { StyleSheet, Text, type StyleProp, type TextProps, type TextStyle } from "react-native";
import type { NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { NAME_FONT_METRICS } from "./nameFontWidths";
import { nameTextUnits } from "./pickedFace";

/** How much taller the first letter is than the rest of the name. The boards
 *  showed four times, which is wider than a phone on a page top. */
export const DROP_CAP_SCALE = 2;

/** What a face that wasn't measured is taken to be: a letter 0.6 of the size
 *  wide, capitals reaching 0.75 of it above the line. */
const UNMEASURED_LETTER = 0.6;
const UNMEASURED_INK_TOP = 0.75;
/** What React Native draws a line at when the style sets no line height. */
const DEFAULT_LINE = 1.2;
const FALLBACK_SIZE = 28;

export type DropCapParts = {
  /** Anything before the first letter or number ("@", a quote), drawn plain. */
  lead: string;
  first: string;
  rest: string;
  /** Laid over the line's own style: the smaller size and the taller line. */
  lineStyle: TextStyle;
  /** The big first letter. */
  capStyle: TextStyle;
};

/** The drop cap for `text` drawn in `style`, or null when it has no letter or
 *  number to make big. */
export function dropCapParts(text: string, style: StyleProp<TextStyle>): DropCapParts | null {
  const letters = Array.from(text);
  const at = letters.findIndex(letter => /[\p{L}\p{N}]/u.test(letter));
  if (at < 0) return null;
  const flat = StyleSheet.flatten(style) ?? {};
  const size = typeof flat.fontSize === "number" ? flat.fontSize : FALLBACK_SIZE;
  const family = typeof flat.fontFamily === "string" ? flat.fontFamily : "";
  const first = letters[at] as string;
  const whole = nameTextUnits(family, text) ?? letters.length * UNMEASURED_LETTER;
  const cap = nameTextUnits(family, first) ?? UNMEASURED_LETTER;
  // The big letter adds (scale − 1) of its own width; the whole line shrinks
  // by that share so it's as wide as it was.
  const shrink = whole > 0 ? whole / (whole + (DROP_CAP_SCALE - 1) * cap) : 1;
  const restSize = Math.floor(size * shrink * 10) / 10;
  const capSize = Math.round(restSize * DROP_CAP_SCALE);
  const lineRatio = typeof flat.lineHeight === "number" && size > 0 ? flat.lineHeight / size : DEFAULT_LINE;
  const inkTop = NAME_FONT_METRICS[family]?.inkTop ?? UNMEASURED_INK_TOP;
  // The line's own room under and around its letters, plus the big letter's
  // reach above the baseline in place of a small one's.
  const lineHeight = Math.ceil(restSize * lineRatio + (capSize - restSize) * inkTop);
  return {
    lead: letters.slice(0, at).join(""),
    first,
    rest: letters.slice(at + 1).join(""),
    // The rest keep their own line (scaled with their size); the big letter's
    // taller line makes room on the first line only, where a browser lays it
    // out. (An iPhone uses the tallest line for every line of one text.)
    lineStyle: { fontSize: restSize, ...(typeof flat.lineHeight === "number" ? { lineHeight: Math.ceil(restSize * lineRatio) } : null) },
    capStyle: { fontSize: capSize, lineHeight },
  };
}

type NameTextProps = TextProps & {
  children: string;
  /** False for a line that isn't the name's first (the drop cap starts the name only). */
  dropCap?: boolean;
  /** Drawn on the same line after the name (Editorial's full stop). */
  after?: React.ReactNode;
  /** The pick, for a name drawn outside a top that provides it (the page's
   *  own plain top); a top's name reads it from heroNameCase. */
  nameCase?: NameCase | null;
};

/** <Text> for the business name: with a drop cap when it's picked, the plain
 *  <Text> otherwise. */
export function NameText({ children, dropCap = true, after = null, nameCase, style, ...props }: NameTextProps) {
  const fromTop = useHeroNameCase();
  const picked = (nameCase === undefined ? fromTop : nameCase) === "dropCap";
  const parts = picked && dropCap ? dropCapParts(children, style) : null;
  if (!parts) {
    return <Text style={style} {...props}>{children}{after}</Text>;
  }
  return (
    <Text style={[style, parts.lineStyle]} {...props}>
      {parts.lead}
      <Text style={parts.capStyle}>{parts.first}</Text>
      {parts.rest}
      {after}
    </Text>
  );
}
