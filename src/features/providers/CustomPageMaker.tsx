// src/features/providers/CustomPageMaker.tsx
//
// Branding → Custom: the provider makes a plain page of their own (owner,
// 2026-11-18, from the "Simple template" canvas): a layout, three fonts that
// go together (or each picked by hand), how the headings read, and the corners.
// Picking anything here switches the page to Custom; picking a style under
// Layout switches it back. The name font is the same Business Name Font that
// Branding → Name sets, and the corners are the same Card Shape as Layout's.

import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

import {
  CUSTOM_HEADING_FONTS,
  CUSTOM_LAYOUTS,
  CUSTOM_PARTS,
  LAYOUT_PARTS,
  matchingLook,
  partsOf,
  type CustomPartKey,
  CUSTOM_TEXT_FONTS,
  FONT_SET_COLLECTIONS,
  FONT_SETS,
  customHeadingFont,
  customTextFont,
  matchingFontSet,
  type CustomChoices,
  type CustomLayout,
} from '../../constants/customPageStyle';
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS, resolveProviderFontFamily, resolveProviderFontScale } from '../../constants/providerFonts';
import { CARD_SHAPES, isDarkColor, type CardShape } from '../../constants/providerThemes';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { withScriptRoom } from "./heroes/scriptRoom";

export interface CustomPageMakerPalette {
  surface: string;
  card: string;
  text: string;
  sub: string;
  border: string;
}

interface Props {
  choices: CustomChoices;
  onChange: (next: CustomChoices) => void;
  /** Whether the page is on Custom right now. */
  active: boolean;
  onUse: () => void;
  brandFont: string;
  onBrandFontChange: (key: string) => void;
  cardShape: CardShape;
  onCardShapeChange: (shape: CardShape) => void;
  /** Opens Branding → Colours, where the page's colours are set. */
  onOpenColours: () => void;
  /** Opens the full preview, where tapping a part of the page changes it. */
  onOpenTapEdit: () => void;
  /** Link-only providers get Classic only, so Custom shows locked. */
  locked: boolean;
  onLockedPress: () => void;
  accent: string;
  P: CustomPageMakerPalette;
}

type FontMode = 'sets' | 'mix';

function tap(): void {
  Haptics.selectionAsync().catch(() => {});
}

export function CustomPageMaker({
  choices,
  onChange,
  active,
  onUse,
  brandFont,
  onBrandFontChange,
  cardShape,
  onCardShapeChange,
  onOpenColours,
  onOpenTapEdit,
  locked,
  onLockedPress,
  accent,
  P,
}: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const current = matchingFontSet(brandFont, choices.heading, choices.text);
  // Opens on Mix when their fonts aren't one of the sets, so what they picked is what they see.
  const [mode, setMode] = React.useState<FontMode>(current || !active ? 'sets' : 'mix');

  // Every pick goes through here: a locked provider gets the explainer, and
  // anyone else's page moves to Custom with the change.
  const guard = (apply: () => void) => () => {
    tap();
    if (locked) { onLockedPress(); return; }
    apply();
    if (!active) onUse();
  };
  const set = (patch: Partial<CustomChoices>) => guard(() => onChange({ ...choices, ...patch }));
  const look = matchingLook(partsOf(choices));

  const sectionStyle = [styles.section, { backgroundColor: P.card, borderColor: P.border }];

  return (
    <View style={locked && styles.lockedAll}>
      {/* Where they stand. No separate start button: any pick below, or Tap
          Your Page, moves the page to Custom. */}
      <View style={sectionStyle}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.page.yourOwnPage')}</Text>
        {active ? (
          <View style={[styles.activeRow, styles.activeRowGap]}>
            <Ionicons name="checkmark-circle" size={18} color={accent} />
            <Text style={[styles.sectionSubFlat, { color: P.sub }]}>{tr('discover.page.yourPageIsUsingCustomChoose')}</Text>
          </View>
        ) : (
          <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('discover.page.aPlainPageYouMakeYourself')}</Text>
        )}
        {/* Changing one part at a time happens on the page itself. */}
        <TouchableOpacity
          style={[styles.tapEditBtn, { backgroundColor: accent }]}
          onPress={guard(onOpenTapEdit)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={locked ? tr('discover.page.tapYourPageLocked') : tr('discover.page.tapYourPageChangeAPart')}
        >
          <View style={styles.tapEditIcon}>
            <Ionicons name={locked ? 'lock-closed' : 'hand-left-outline'} size={18} color="#FFFFFF" />
          </View>
          <View style={styles.coloursText}>
            <Text style={styles.tapEditTitle}>{tr('discover.page.tapYourPage')}</Text>
            <Text style={styles.tapEditSub}>{tr('discover.page.seeYourPageAndTapThe')}</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* 1 · A look to start from: each sets every part of the page at once. */}
      <View style={sectionStyle}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.page.startFromALook')}</Text>
        <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('discover.page.eachOneSetsYourWholePage')}</Text>
        <View style={styles.layoutGrid}>
          {CUSTOM_LAYOUTS.map(layout => {
            const selected = active && look === layout.key;
            return (
              <TouchableOpacity
                key={layout.key}
                style={[styles.layoutOption, { borderColor: selected ? P.text : P.border }, selected && styles.selectedBorder]}
                // Keeps their headings: those are theirs, not the look's.
                onPress={set({ layout: layout.key, ...LAYOUT_PARTS[layout.key], headingStyle: choices.headingStyle })}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${layout.name}: ${layout.description}`}
              >
                <LayoutSketch layout={layout.key} accent={accent} surface={P.surface} line={P.border} card={P.card} />
                <Text style={[styles.optionName, { color: P.text }]}>{layout.name}</Text>
                <Text style={[styles.optionDesc, { color: P.sub }]} numberOfLines={2}>{layout.description}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 2 · Fonts */}
      <View style={sectionStyle}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.page.fonts')}</Text>
        <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('discover.page.yourNameYourHeadingsAndYour')}</Text>
        <View style={[styles.segment, { backgroundColor: P.surface }]}>
          {(['sets', 'mix'] as const).map(key => {
            const selected = mode === key;
            return (
              <TouchableOpacity
                key={key}
                style={[styles.segmentOption, selected && { backgroundColor: P.card }]}
                onPress={() => { tap(); setMode(key); }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.segmentLabel, { color: selected ? P.text : P.sub }]}>{key === 'sets' ? tr('discover.page.fontSets') : tr('discover.page.mixYourOwn')}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {mode === 'sets' ? (
          FONT_SET_COLLECTIONS.map(collection => (
            <View key={collection.key} style={styles.group}>
              <Text style={[styles.groupLabel, { color: P.sub }]}>{collection.name.toUpperCase()}</Text>
              {/* One swipeable row per collection, so each set keeps room to show its fonts. */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.setScroll}
                contentContainerStyle={styles.setRow}
              >
                {FONT_SETS.filter(fontSet => fontSet.collection === collection.key).map(fontSet => {
                  const selected = active && current?.key === fontSet.key;
                  const heading = customHeadingFont(fontSet.heading);
                  const text = customTextFont(fontSet.text);
                  return (
                    <TouchableOpacity
                      key={fontSet.key}
                      style={[styles.setCard, { backgroundColor: P.surface, borderColor: selected ? P.text : P.border }, selected && styles.selectedBorder]}
                      onPress={guard(() => {
                        onBrandFontChange(fontSet.nameFont);
                        onChange({ ...choices, heading: fontSet.heading, text: fontSet.text });
                      })}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={tr('discover.page.fontsA11y', { name: fontSet.name })}
                    >
                      <Text
                        style={withScriptRoom([styles.setName, {
                          color: P.text,
                          fontFamily: resolveProviderFontFamily(fontSet.nameFont),
                          fontSize: Math.round(17 * resolveProviderFontScale(fontSet.nameFont)),
                          lineHeight: Math.round(17 * resolveProviderFontScale(fontSet.nameFont) * 1.55),
                        }])}
                        numberOfLines={1}
                      >
                        {fontSet.name}
                      </Text>
                      <Text style={[styles.setHeading, { color: P.text, fontFamily: heading.fontFamily, fontSize: Math.round(14 * (heading.sizeScale ?? 1)) }]} numberOfLines={1}>{tr('discover.profile.services')}</Text>
                      <Text style={[styles.setText, { color: P.sub, fontFamily: text.fontFamily }]} numberOfLines={1}>{tr('discover.page.yourText')}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ))
        ) : (
          <>
            <FontRow
              label="YOUR NAME"
              fonts={PROVIDER_FONTS.map(font => ({ key: font.key, name: font.name, fontFamily: font.fontFamily, sizeScale: font.sizeScale }))}
              value={active ? brandFont : null}
              // Tapping the picked name font again lets it go, back to Classic.
              onPick={key => guard(() => onBrandFontChange(active && key === brandFont ? DEFAULT_PROVIDER_FONT : key))()}
              P={P}
            />
            <FontRow
              label="HEADINGS"
              fonts={CUSTOM_HEADING_FONTS}
              value={active ? choices.heading : null}
              onPick={key => set({ heading: key })()}
              P={P}
            />
            <FontRow
              label="TEXT"
              fonts={CUSTOM_TEXT_FONTS}
              value={active ? choices.text : null}
              onPick={key => set({ text: key })()}
              P={P}
            />
          </>
        )}
      </View>

      {/* 3 · Corners */}
      <View style={sectionStyle}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.page.finishingTouches')}</Text>
        <Text style={[styles.groupLabel, styles.touchLabel, { color: P.sub }]}>CORNERS</Text>
        <View style={[styles.segment, { backgroundColor: P.surface }]}>
          {CARD_SHAPES.map(shape => {
            const selected = cardShape === shape.key;
            return (
              <TouchableOpacity
                key={shape.key}
                style={[styles.segmentOption, selected && { backgroundColor: P.card }]}
                onPress={guard(() => onCardShapeChange(shape.key))}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.segmentLabel, { color: selected ? P.text : P.sub }]}>{shape.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Colours live in their own part, so there is one place to set them. */}
      <TouchableOpacity
        style={[sectionStyle, styles.coloursRow]}
        onPress={() => { tap(); onOpenColours(); }}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={tr('discover.page.yourColoursAreSetInColours')}
      >
        <View style={styles.coloursText}>
          <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.page.colours')}</Text>
          <Text style={[styles.sectionSubFlat, { color: P.sub }]}>{tr('discover.page.yourPageUsesTheColoursYou')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={P.sub} />
      </TouchableOpacity>
    </View>
  );
}

/**
 * Keeps the picked item of a sideways row in view: centred, and never past
 * either end. The first move happens without animation (the row opens on the
 * pick); after that, `follow` rows glide to each new pick, so tapping a part
 * of the page brings its tab into view.
 */
function useScrollToPicked(pickedKey: string | null, follow: boolean) {
  const ref = useRef<ScrollViewInstance>(null);
  const items = useRef(new Map<string, { x: number; width: number }>());
  const viewWidth = useRef(0);
  const contentWidth = useRef(0);
  const shownKey = useRef<string | null>(null);

  const scroll = useCallback(() => {
    if (!pickedKey || viewWidth.current === 0 || contentWidth.current === 0) return;
    if (shownKey.current === pickedKey) return;
    if (shownKey.current !== null && !follow) return;
    const item = items.current.get(pickedKey);
    if (!item) return;
    const max = Math.max(0, contentWidth.current - viewWidth.current);
    const x = Math.min(max, Math.max(0, item.x - (viewWidth.current - item.width) / 2));
    ref.current?.scrollTo({ x, animated: shownKey.current !== null });
    shownKey.current = pickedKey;
  }, [pickedKey, follow]);

  useEffect(() => { scroll(); }, [scroll]);

  const onRowLayout = (e: LayoutChangeEvent) => { viewWidth.current = e.nativeEvent.layout.width; scroll(); };
  const onContentSizeChange = (width: number) => { contentWidth.current = width; scroll(); };
  const onItemLayout = (key: string) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    items.current.set(key, { x, width });
    if (key === pickedKey) scroll();
  };
  return { ref, onRowLayout, onContentSizeChange, onItemLayout };
}

/**
 * One part's choices in a row you swipe through, in the preview's Tap Your
 * Page panel. `bleed` is the padding of whatever it sits in, so the row runs
 * edge to edge.
 */
function CustomPartPicker({
  part,
  choices,
  active,
  onPick,
  P,
  bleed = 18,
}: {
  part: CustomPartKey;
  choices: CustomChoices;
  active: boolean;
  onPick: (part: CustomPartKey, value: string) => void;
  P: CustomPageMakerPalette;
  bleed?: number;
}) {
  const config = CUSTOM_PARTS.find(p => p.key === part);
  // Opens on what's picked; a tap here doesn't move the row under the finger.
  const row = useScrollToPicked(active ? choices[part] ?? null : null, false);
  if (!config) return null;
  return (
    <ScrollView
      ref={row.ref}
      onLayout={row.onRowLayout}
      onContentSizeChange={row.onContentSizeChange}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -bleed }}
      contentContainerStyle={[styles.setRow, { paddingHorizontal: bleed }]}
    >
      {config.options.map(option => {
        const selected = active && choices[part] === option.key;
        return (
          <TouchableOpacity
            key={option.key}
            onLayout={row.onItemLayout(option.key)}
            style={[styles.partChip, { backgroundColor: P.surface, borderColor: selected ? P.text : P.border }, selected && styles.selectedBorder]}
            onPress={() => { tap(); onPick(part, option.key); }}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${config.name}: ${option.name}. ${option.description}`}
          >
            <Text style={[styles.optionName, styles.partName, { color: P.text }]} numberOfLines={1}>{option.name}</Text>
            <Text style={[styles.optionDesc, { color: P.sub }]} numberOfLines={2}>{option.description}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

/** The dark panel along the bottom of the full preview, on its glass. */
const PANEL_P: CustomPageMakerPalette = {
  surface: 'rgba(255,255,255,0.08)',
  card: 'rgba(255,255,255,0.16)',
  text: '#FFFFFF',
  sub: 'rgba(255,255,255,0.78)',
  border: 'rgba(255,255,255,0.32)',
};

/**
 * Tap Your Page's panel, along the bottom of the full preview: the part they
 * tapped on the page (or picked here) and its choices. Picking one changes
 * the page above straight away; nothing saves until Save, as everywhere in
 * Branding.
 */
export function CustomTapPanel({
  part,
  onPartChange,
  choices,
  onPick,
  accent,
  bottomInset,
}: {
  part: CustomPartKey;
  onPartChange: (part: CustomPartKey) => void;
  choices: CustomChoices;
  onPick: (part: CustomPartKey, value: string) => void;
  accent: string;
  bottomInset: number;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const onAccent = isDarkColor(accent) ? '#FFFFFF' : '#1F1A18';
  // Tapping a part of the page picks its tab: bring that tab into view.
  const tabs = useScrollToPicked(part, true);
  return (
    <View style={[styles.panel, { paddingBottom: bottomInset + 12 }]}>
      <Text style={styles.panelHint}>{tr('discover.page.tapAPartOfYourPage')}</Text>
      <ScrollView
        ref={tabs.ref}
        onLayout={tabs.onRowLayout}
        onContentSizeChange={tabs.onContentSizeChange}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.panelTabs}
      >
        {CUSTOM_PARTS.map(p => {
          const selected = p.key === part;
          return (
            <TouchableOpacity
              key={p.key}
              onLayout={tabs.onItemLayout(p.key)}
              style={[styles.panelTab, selected && { backgroundColor: accent, borderColor: accent }]}
              onPress={() => { tap(); onPartChange(p.key); }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.panelTabText, selected && { color: onAccent }]}>{p.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      {/* Keyed by part, so each part's row opens fresh on its own pick. */}
      <CustomPartPicker key={part} part={part} choices={choices} active onPick={onPick} P={PANEL_P} bleed={0} />
    </View>
  );
}

/** One wrapping row of font names, each drawn in its own font. */
function FontRow({
  label,
  fonts,
  value,
  onPick,
  P,
}: {
  label: string;
  fonts: readonly { key: string; name: string; fontFamily: string; sizeScale?: number | undefined }[];
  value: string | null;
  onPick: (key: string) => void;
  P: CustomPageMakerPalette;
}) {
  return (
    <View style={styles.group}>
      <Text style={[styles.groupLabel, { color: P.sub }]}>{label}</Text>
      <View style={styles.chipWrap}>
        {fonts.map(font => {
          const selected = value === font.key;
          const size = Math.round(15 * (font.sizeScale ?? 1));
          return (
            <TouchableOpacity
              key={font.key}
              style={[styles.chip, { backgroundColor: P.surface, borderColor: selected ? P.text : P.border }, selected && styles.selectedBorder]}
              onPress={() => onPick(font.key)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={font.name}
            >
              <Text style={{ color: P.text, fontFamily: font.fontFamily, fontSize: size, lineHeight: Math.round(size * 1.55) }}>{font.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/** A small drawing of each layout: where the name sits and what the sections sit on. */
function LayoutSketch({ layout, accent, surface, line, card }: { layout: CustomLayout; accent: string; surface: string; line: string; card: string }) {
  return (
    <View style={[styles.sketch, { backgroundColor: surface }]}>
      {layout === 'plain' && (
        <>
          <View style={[styles.sketchPhoto, { backgroundColor: line }]} />
          <View style={[styles.sketchLogo, styles.sketchCentre, { backgroundColor: accent }]} />
          <View style={[styles.sketchName, styles.sketchCentre, { backgroundColor: accent }]} />
          <View style={[styles.sketchRule, { backgroundColor: line }]} />
          <View style={[styles.sketchText, { backgroundColor: line }]} />
          <View style={[styles.sketchRule, { backgroundColor: line }]} />
          <View style={[styles.sketchText, { backgroundColor: line }]} />
        </>
      )}
      {layout === 'cards' && (
        <>
          <View style={styles.sketchRow}>
            <View style={[styles.sketchLogo, { backgroundColor: accent, marginTop: 0 }]} />
            <View style={[styles.sketchName, { backgroundColor: accent, width: 30 }]} />
          </View>
          <View style={[styles.sketchCard, { backgroundColor: card }]} />
          <View style={[styles.sketchCard, { backgroundColor: card }]} />
          <View style={[styles.sketchCard, { backgroundColor: card }]} />
        </>
      )}
      {layout === 'bigName' && (
        <>
          <View style={[styles.sketchBig, { backgroundColor: accent, width: '85%' }]} />
          <View style={[styles.sketchBig, { backgroundColor: accent, width: '55%' }]} />
          <View style={[styles.sketchText, { backgroundColor: line }]} />
          <View style={[styles.sketchRule, { backgroundColor: line, marginTop: 8 }]} />
          <View style={[styles.sketchText, { backgroundColor: line }]} />
        </>
      )}
      {layout === 'banner' && (
        <>
          <View style={[styles.sketchBand, { backgroundColor: accent }]} />
          <View style={[styles.sketchBox, { borderColor: line }]} />
          <View style={[styles.sketchBox, { borderColor: line }]} />
          <View style={[styles.sketchBox, styles.sketchBoxShort, { borderColor: line }]} />
        </>
      )}
      {layout === 'soft' && (
        <>
          <View style={[styles.sketchLogo, styles.sketchCentre, { backgroundColor: accent, marginTop: 0 }]} />
          <View style={[styles.sketchName, styles.sketchCentre, { backgroundColor: accent }]} />
          <View style={[styles.sketchCard, styles.sketchSoft, { backgroundColor: card }]} />
          <View style={[styles.sketchCard, styles.sketchSoft, { backgroundColor: card }]} />
        </>
      )}
      {layout === 'bigBoxes' && (
        <>
          <View style={[styles.sketchBig, { backgroundColor: accent, width: '80%' }]} />
          <View style={[styles.sketchBox, styles.sketchBoxRound, { borderColor: line }]} />
          <View style={[styles.sketchBox, styles.sketchBoxRound, { borderColor: line }]} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  lockedAll: { opacity: 0.6 },
  section: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 14, marginBottom: 4 },
  sectionSub: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, marginBottom: 16, opacity: 0.8 },
  sectionSubFlat: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, opacity: 0.8, flexShrink: 1 },
  activeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  activeRowGap: { marginBottom: 14 },
  layoutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  layoutOption: { width: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 14, padding: 10 },
  selectedBorder: { borderWidth: 2 },
  optionName: { fontFamily: 'BakbakOne-Regular', fontSize: 13, marginTop: 8 },
  optionDesc: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 11, marginTop: 2 },
  segment: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 12, marginBottom: 6 },
  segmentOption: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 12 },
  group: { marginTop: 14 },
  groupLabel: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 10, letterSpacing: 1.6, marginBottom: 8 },
  touchLabel: { marginTop: 12 },
  // Bleeds to the section card's edges (its padding is 18) so the row scrolls edge to edge.
  setScroll: { marginHorizontal: -18 },
  setRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 18 },
  partName: { marginTop: 0 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingHorizontal: 16, gap: 10, backgroundColor: 'rgba(20,16,14,0.86)' },
  panelHint: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, color: 'rgba(255,255,255,0.78)', textAlign: 'center' },
  panelTabs: { gap: 8 },
  panelTab: { minHeight: 36, paddingHorizontal: 14, borderRadius: 100, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', justifyContent: 'center' },
  panelTabText: { fontFamily: 'BakbakOne-Regular', fontSize: 12, color: '#FFFFFF' },
  partChip: { width: 136, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 10, minHeight: 74 },
  // The page's main button: filled in the accent, unlike the outlined Colours row.
  tapEditBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 14 },
  tapEditIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.22)' },
  tapEditTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 15, color: '#FFFFFF' },
  tapEditSub: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  setCard: { width: 132, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 10, minHeight: 92 },
  setName: { paddingHorizontal: 3 },
  setHeading: { marginTop: 2 },
  setText: { fontSize: 11, marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4, minHeight: 40, justifyContent: 'center' },
  coloursRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  coloursText: { flex: 1 },
  // Layout drawings
  sketch: { height: 92, borderRadius: 10, padding: 8, gap: 4, overflow: 'hidden' },
  sketchPhoto: { height: 20, marginHorizontal: -8, marginTop: -8 },
  sketchLogo: { width: 14, height: 14, borderRadius: 7, marginTop: -10 },
  sketchCentre: { alignSelf: 'center' },
  sketchName: { width: '55%', height: 5, borderRadius: 2 },
  sketchRule: { height: StyleSheet.hairlineWidth * 2, marginTop: 4 },
  sketchText: { width: '60%', height: 4, borderRadius: 2 },
  sketchRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sketchCard: { height: 14, borderRadius: 4 },
  sketchBig: { height: 10, borderRadius: 2 },
  sketchBand: { height: 22, marginHorizontal: -8, marginTop: -8 },
  sketchBox: { height: 14, borderWidth: 1, borderRadius: 4 },
  sketchBoxShort: { height: 10 },
  sketchSoft: { height: 18, borderRadius: 8 },
  sketchBoxRound: { height: 16, borderRadius: 8 },
});
