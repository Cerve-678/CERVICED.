/**
 * The website's Text. metro.config.js swaps it in for react-native-web's own
 * in the web build only; the phone app never sees this file.
 *
 * Why: on a phone, `adjustsFontSizeToFit` shrinks a name or a heading until it
 * fits its lines. react-native-web ignores the prop, so on a provider's page a
 * long name broke in the middle of a word ("REESLASHE / SS") or ended in "…".
 * Here the size comes down until the text fits its lines with every word
 * whole. Like iOS, only the font size changes: line height and letter spacing
 * stay as the style set them.
 *
 * react-native-web also holds a Text with numberOfLines to the width of its
 * parent, which a phone doesn't. A name in a script font reaches past its
 * parent on purpose (withScriptRoom: padding for the loops, the same again in
 * negative margin), so on the website that padding came out of the name's own
 * width. Here the limit moves out by as much as the style reaches.
 *
 * And it counts lines for `onTextLayout`, which react-native-web never calls.
 */
import React, { createContext, forwardRef, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import type { StyleProp, TextProps, TextStyle } from 'react-native';
import BaseText from 'react-native-web/dist/exports/Text';
import StyleSheet from 'react-native-web/dist/exports/StyleSheet';

import { largestFittingScale } from './fitTextScale';

const DEFAULT_FONT_SIZE = 14;
/** Any line height works for counting lines, as long as every line has it. */
const COUNTING_LINE_HEIGHT = 100;
/** Two fitted texts in a box that is as wide as they are (Torn Paper's name and
 *  its shadow) can each change the other's room. After this many changes for
 *  the same text in the same window, the smallest size found stays. */
const MOST_RESIZES = 4;

/** The scale of the fitted Text a nested Text sits in, so a word in its own
 *  size shrinks along with the rest. */
const FittedScale = createContext<number | null>(null);

/** How far a style reaches past its parent sideways: negative margins, or
 *  negative left/right on a layer laid over another text (Neon's glow). */
function reachPastParent(flat: TextStyle): number {
  const past = (...values: unknown[]) => {
    const value = values.find(candidate => candidate != null);
    return typeof value === 'number' && value < 0 ? -value : 0;
  };
  const margins = past(flat.marginLeft, flat.marginHorizontal, flat.margin) + past(flat.marginRight, flat.marginHorizontal, flat.margin);
  return flat.position === 'absolute' ? margins + past(flat.left) + past(flat.right) : margins;
}

/** The style with react-native-web's width limit moved out by that much. A
 *  maxWidth in the style itself still wins. */
function ownWidth({ numberOfLines, style }: TextProps): StyleProp<TextStyle> {
  if (!numberOfLines) return style;
  const reach = reachPastParent((StyleSheet.flatten(style) ?? {}) as TextStyle);
  return reach > 0 ? [{ maxWidth: `calc(100% + ${reach}px)` as TextStyle['maxWidth'] }, style] : style;
}

function fontSizeOf(style: TextProps['style']): number | undefined {
  return (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize;
}

/** The scale `element` needs to fit `lines` lines, measured in place and put
 *  back as it was. `drawnScale` is the scale it's drawn at now. */
function measureScale(element: HTMLElement, lines: number, drawnScale: number): number {
  if (element.clientWidth === 0) return drawnScale;
  const parts = [element, ...Array.from(element.querySelectorAll<HTMLElement>('*'))];
  const before = parts.map(part => part.getAttribute('style'));
  const naturalSizes = parts.map(part => parseFloat(getComputedStyle(part).fontSize) / drawnScale);
  const setSizes = (scale: number) => {
    parts.forEach((part, index) => part.style.setProperty('font-size', `${naturalSizes[index]! * scale}px`));
  };
  const set = (styles: Record<string, string>) => {
    for (const [name, value] of Object.entries(styles)) element.style.setProperty(name, value);
  };

  try {
    setSizes(1);
    // Breakable anywhere while the room is measured: a line, or a long word, that
    // can't break makes its row as wide as itself, page edge or not. A phone
    // holds that row to the page.
    set({ display: 'block', overflow: 'hidden', 'min-width': '0', 'overflow-wrap': 'anywhere', '-webkit-line-clamp': 'none', 'white-space': 'pre-wrap' });
    const computed = getComputedStyle(element);
    const sides = computed.boxSizing === 'border-box'
      ? ['padding-left', 'padding-right', 'border-left-width', 'border-right-width']
      : [];
    const inside = sides.reduce((left, side) => left - parseFloat(computed.getPropertyValue(side)), parseFloat(computed.width));
    // A box no wider than its text is as wide as the text asked for: it fits.
    set({ 'box-sizing': 'content-box', width: 'max-content', 'max-width': 'none', flex: 'none' });
    if (parseFloat(computed.width) <= inside + 0.05) return 1;
    set({ 'overflow-wrap': 'normal' });
    // Half a pixel short, so rounding never pushes the last letter to a new line.
    const width = Math.floor(inside - 0.5);
    if (width <= 0) return drawnScale;
    // The text's own width, without any padding kept for a script's tails, and
    // its own height: a layer pinned to all four sides takes its box's instead.
    set({
      'box-sizing': 'content-box', flex: 'none', width: `${width}px`, 'min-width': '0', 'max-width': 'none',
      height: 'auto', bottom: 'auto', 'min-height': '0', 'max-height': 'none', padding: '0',
    });
    parts.forEach(part => part.style.setProperty('line-height', `${COUNTING_LINE_HEIGHT}px`));

    return largestFittingScale(scale => {
      setSizes(scale);
      return element.scrollWidth <= element.clientWidth
        && Math.floor(element.clientHeight / COUNTING_LINE_HEIGHT + 0.3) <= lines;
    }, naturalSizes[0]!);
  } finally {
    parts.forEach((part, index) => {
      const style = before[index];
      if (style == null) part.removeAttribute('style');
      else part.setAttribute('style', style);
    });
  }
}

const FittedText = forwardRef<HTMLElement, TextProps>(function FittedText({ style, children, ...props }, ref) {
  const lines = props.numberOfLines ?? 1;
  const element = useRef<HTMLElement | null>(null);
  const measured = useRef('');
  const drawnScale = useRef(1);
  const resizes = useRef({ count: 0, smallest: 1, windowWidth: 0 });
  const [scale, setScale] = useState(1);

  const measure = useCallback(() => {
    if (!element.current) return;
    resizes.current = { count: 0, smallest: 1, windowWidth: window.innerWidth };
    setScale(measureScale(element.current, lines, drawnScale.current));
  }, [lines]);

  const measureAfterResize = useCallback(() => {
    const seen = resizes.current;
    if (seen.windowWidth !== window.innerWidth) return measure();
    if (!element.current || seen.count >= MOST_RESIZES) return undefined;
    const next = measureScale(element.current, lines, drawnScale.current);
    if (next === drawnScale.current) return undefined;
    seen.count += 1;
    seen.smallest = Math.min(seen.smallest, next);
    return setScale(seen.count >= MOST_RESIZES ? seen.smallest : next);
  }, [lines, measure]);

  // Before the browser paints, and only when something that changes the fit
  // did: an animated name renders on every frame.
  useLayoutEffect(() => {
    drawnScale.current = scale;
    const node = element.current;
    if (!node) return;
    const { fontFamily, fontSize, fontWeight, letterSpacing, textTransform } = (StyleSheet.flatten(style) ?? {}) as TextStyle;
    const current = JSON.stringify([
      node.textContent, lines, fontFamily, fontSize, fontWeight, letterSpacing, textTransform,
    ]);
    if (current === measured.current) return;
    measured.current = current;
    measure();
  });

  // Again when its box changes, or when its font arrives (they swap in late).
  useEffect(() => {
    const node = element.current;
    if (!node) return undefined;
    const observer = new ResizeObserver(measureAfterResize);
    observer.observe(node);
    if (node.parentElement) observer.observe(node.parentElement);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, [measure, measureAfterResize]);

  const setElement = useCallback((node: HTMLElement | null) => {
    element.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);

  return (
    <BaseText
      {...props}
      ref={setElement}
      style={scale < 1 ? [ownWidth({ numberOfLines: lines, style }), { fontSize: (fontSizeOf(style) ?? DEFAULT_FONT_SIZE) * scale }] : ownWidth({ numberOfLines: lines, style })}
    >
      <FittedScale.Provider value={scale}>{children}</FittedScale.Provider>
    </BaseText>
  );
});

/** The rows a Text takes as drawn, top to bottom. Words in another size or a
 *  raised mark sit a little off their row, so a new one only starts where a
 *  piece of text begins below the middle of the last. */
function drawnLines(element: HTMLElement): { x: number; y: number; width: number; height: number }[] {
  const box = element.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(element);
  const pieces = Array.from(range.getClientRects()).filter(piece => piece.height > 0).sort((a, b) => a.top - b.top);
  const lines: { x: number; y: number; width: number; height: number }[] = [];
  for (const piece of pieces) {
    const last = lines[lines.length - 1];
    if (last && piece.top - box.top < last.y + last.height / 2) last.width = Math.max(last.width, piece.right - box.left - last.x);
    else lines.push({ x: piece.left - box.left, y: piece.top - box.top, width: piece.width, height: piece.height });
  }
  return lines;
}

/** A Text that says how many lines it took. react-native-web never calls
 *  onTextLayout, so a service's description stopped at two lines with "…" and
 *  no See more under it: the rest couldn't be read on the website at all. */
const LineCountedText = forwardRef<HTMLElement, TextProps>(function LineCountedText({ onTextLayout, ...props }, ref) {
  const element = useRef<HTMLElement | null>(null);
  const report = useRef(onTextLayout);
  useEffect(() => { report.current = onTextLayout; });
  const { children } = props;

  useEffect(() => {
    const node = element.current;
    if (!node) return undefined;
    let last = -1;
    const count = () => {
      const lines = drawnLines(node);
      if (lines.length === last || node.clientWidth === 0) return;
      last = lines.length;
      report.current?.({ nativeEvent: { lines } } as unknown as Parameters<NonNullable<TextProps['onTextLayout']>>[0]);
    };
    count();
    const observer = new ResizeObserver(count);
    observer.observe(node);
    document.fonts.addEventListener('loadingdone', count);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', count);
    };
  }, [children]);

  const setElement = useCallback((node: HTMLElement | null) => {
    element.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  return <BaseText {...props} ref={setElement} style={ownWidth(props)} />;
});

const WebText = forwardRef<HTMLElement, TextProps>(function WebText({ adjustsFontSizeToFit, minimumFontScale: _floor, ...props }, ref) {
  const fittedScale = useContext(FittedScale);
  if (fittedScale !== null) {
    const ownSize = fontSizeOf(props.style);
    const style = ownSize !== undefined && fittedScale < 1 ? [props.style, { fontSize: ownSize * fittedScale }] : props.style;
    return <BaseText {...props} ref={ref as Ref<HTMLElement>} style={style} />;
  }
  if (adjustsFontSizeToFit && (props.numberOfLines ?? 0) > 0) return <FittedText {...props} ref={ref} />;
  if (props.onTextLayout) return <LineCountedText {...props} ref={ref} />;
  return <BaseText {...props} ref={ref as Ref<HTMLElement>} style={ownWidth(props)} />;
});

export default WebText;
