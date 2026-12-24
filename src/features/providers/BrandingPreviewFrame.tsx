/**
 * Branding's full Preview: the provider's page as clients will see it, the
 * page styles in a column down the right edge, and along the bottom the style
 * it's on with its Options, a drawer of the Layout settings that change the
 * page behind it (owner, 2026-12-06; taken out 2026-12-07, back as mockup C
 * "Arrange it here" 2026-12-19). BrandingScreen supplies the page and the
 * settings; nothing here saves.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, FlatList, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import type { ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from './PageStylePicker';
import { PAGE_STYLES, getPageStyle, type PageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { withAlpha } from '../../constants/providerThemes';
import { tr, useTranslation } from '../../i18n';
import { CoachMarkTour, type CoachMarkStep } from '../../components/CoachMarkTour';
import { BRANDING_PREVIEW_TOUR_STEPS } from './brandingTour';

// The full preview's furniture. The column of styles down the right edge is
// RAIL_WIDTH wide; the bar along the bottom (the style it's on, and Options)
// shows BAR_HEIGHT above the home indicator while the drawer is down.
const RAIL_WIDTH = 80;
const RAIL_THUMB = 62;
export const PREVIEW_BAR_HEIGHT = 84;
// MiniProfile draws at 116 × 180; the column shows it scaled to RAIL_THUMB wide.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const RAIL_THUMB_HEIGHT = Math.round((RAIL_THUMB * MINI_HEIGHT) / MINI_WIDTH);
// Each style in the column is a fixed height (gap above, drawing, name), so
// the list can jump straight to any of them without measuring.
const RAIL_GAP = 10;
const RAIL_NAME_HEIGHT = 18;
const RAIL_ITEM_HEIGHT = RAIL_GAP + RAIL_THUMB_HEIGHT + RAIL_NAME_HEIGHT;

/** The Branding screen's own colours, for the column, the bar and the drawer. */
export interface BrandingPreviewPalette {
  bg: string;
  surface: string;
  card: string;
  text: string;
  sub: string;
  border: string;
}

/** The full preview: the page as clients will see it, the page styles in a
 *  column down the side, and along the bottom the style it's on with its
 *  Options, a drawer of the Layout settings that change the page behind it. */
export function BrandingPreviewFrame({
  children,
  onClose,
  pageStyle,
  onPickStyle,
  isLocked,
  onLockedPress,
  renderBar,
  options,
  optionsScrollEnabled = true,
  palette: P,
  thumb,
  walkThrough = false,
  onWalkThroughShown,
}: {
  children: React.ReactNode;
  onClose: () => void;
  /** Replaces the column and the bar (Custom's Tap Your Page panel). */
  renderBar?: ((bottomInset: number) => React.ReactNode) | undefined;
  pageStyle: PageStyleKey;
  onPickStyle: (key: PageStyleKey) => void;
  isLocked: (key: PageStyleKey) => boolean;
  onLockedPress: () => void;
  /** What the Options drawer holds: the Layout tab's own settings. */
  options: React.ReactNode;
  /** Off while a setting in the drawer is being dragged (Order of your page). */
  optionsScrollEnabled?: boolean;
  palette: BrandingPreviewPalette;
  /** What each style's little page is drawn with. */
  thumb: { gradient: readonly string[]; accent: string; sheet: string; cardColour: string; backgroundImage: string | null };
  /** Play the Preview half of the Branding walk-through once this opens
   *  (brandingTour.ts): the first time Preview opens, or after the ⓘ. */
  walkThrough?: boolean;
  /** Called as the walk-through shows, so it's recorded as seen then. */
  onWalkThroughShown?: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [railShown, setRailShown] = useState(true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  // The drawer's settings mount the first time it opens, not with the preview.
  const [optionsMounted, setOptionsMounted] = useState(false);
  const [rail] = useState(() => new Animated.Value(1));
  const [drawer] = useState(() => new Animated.Value(0));
  // The drawer has the settings; the column steps aside while it's up.
  const railVisible = railShown && !optionsOpen;
  useEffect(() => {
    Animated.timing(rail, { toValue: railVisible ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [railVisible, rail]);
  useEffect(() => {
    Animated.timing(drawer, { toValue: optionsOpen ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [optionsOpen, drawer]);

  const barHeight = PREVIEW_BAR_HEIGHT + insets.bottom;
  // Up, it leaves more than half the page in view (owner, 2026-12-19: "a
  // little lower" than the 62% it opened to, then 52%, then lower again).
  const drawerHeight = Math.round(screenHeight * 0.45);
  const railTop = insets.top + 64;
  const railBottom = barHeight + 12;
  const railViewport = screenHeight - railTop - railBottom;
  const drawerY = drawer.interpolate({ inputRange: [0, 1], outputRange: [drawerHeight - barHeight, 0] });
  const railX = rail.interpolate({ inputRange: [0, 1], outputRange: [RAIL_WIDTH, 0] });

  const style = getPageStyle(pageStyle);
  const pickedIndex = PAGE_STYLES.findIndex(s => s.key === pageStyle);
  const position = pickedIndex + 1;

  // The column opens on the style they picked and a style tapped later slides
  // to the middle. Only the styles near the screen are drawn.
  const railRef = useRef<FlatList<PageStyle>>(null);
  const railRows = Math.max(1, Math.floor(railViewport / RAIL_ITEM_HEIGHT));
  // The first pick is placed by initialScrollIndex; later ones slide in.
  const shownStyle = useRef(pageStyle);
  useEffect(() => {
    if (shownStyle.current === pageStyle) return;
    shownStyle.current = pageStyle;
    if (pickedIndex >= 0) railRef.current?.scrollToIndex({ index: pickedIndex, viewPosition: 0.5, animated: true });
  }, [pageStyle, pickedIndex]);
  const renderThumb = useCallback(({ item }: { item: PageStyle }) => {
    const selected = item.key === pageStyle;
    const locked = isLocked(item.key);
    return (
      <TouchableOpacity
        style={previewStyles.railItem}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          if (locked) onLockedPress();
          else onPickStyle(item.key);
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={locked ? tr('providerProfile.ui.previewStyleLocked', { style: item.name }) : item.name}
      >
        <View style={[previewStyles.thumb, { borderColor: selected ? P.text : P.border }, selected && previewStyles.thumbOn, locked && previewStyles.thumbLocked]}>
          <View style={previewStyles.thumbScale} pointerEvents="none">
            <MiniProfile
              style={item}
              gradient={thumb.gradient}
              accent={thumb.accent}
              sheet={thumb.sheet}
              cardColour={thumb.cardColour}
              backgroundImage={thumb.backgroundImage}
            />
          </View>
          {locked ? (
            <View style={previewStyles.thumbLock}>
              <Ionicons name="lock-closed" size={10} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        <Text style={[previewStyles.thumbName, { color: selected ? P.text : P.sub }]} numberOfLines={1}>{item.name}</Text>
      </TouchableOpacity>
    );
  }, [pageStyle, isLocked, onLockedPress, onPickStyle, P, thumb.gradient, thumb.accent, thumb.sheet, thumb.cardColour, thumb.backgroundImage]);

  // ── The Branding walk-through, its Preview half ─────────────────────────
  // The column is nearly the screen's height, too tall to ring with room for
  // the caption, so its step rings the middle of it, where the picked style
  // opens, with the arrow that tucks it away.
  const [tourOn, setTourOn] = useState(false);
  const tourOptionsRef = useRef<ViewInstance>(null);
  const tourCloseRef = useRef<ViewInstance>(null);
  const tourBadgeRef = useRef<ViewInstance>(null);
  useEffect(() => {
    // Waits out Custom's Tap Your Page panel, which hides the column and bar.
    if (!walkThrough || renderBar) return;
    // Lets the page and the column lay out first, as My Profile's does.
    const timer = setTimeout(() => {
      setTourOn(true);
      onWalkThroughShown?.();
    }, 700);
    return () => clearTimeout(timer);
  }, [walkThrough, renderBar, onWalkThroughShown]);
  const tourSteps = useMemo<CoachMarkStep[]>(() => {
    const railMiddle = railTop + railViewport / 2;
    const stylesRect = {
      x: screenWidth - RAIL_WIDTH - 32,
      y: railMiddle - RAIL_ITEM_HEIGHT,
      width: RAIL_WIDTH + 32,
      height: RAIL_ITEM_HEIGHT * 2,
    };
    const refs = { options: tourOptionsRef, close: tourCloseRef, badge: tourBadgeRef } as const;
    return BRANDING_PREVIEW_TOUR_STEPS.map(step => ({
      ...step,
      target: step.key === 'styles' ? { rect: stylesRect } : { ref: refs[step.key] },
    }));
  }, [railTop, railViewport, screenWidth]);
  const finishTour = useCallback(() => setTourOn(false), []);

  const toggleOptions = () => {
    Haptics.selectionAsync().catch(() => {});
    setOptionsMounted(true);
    setOptionsOpen(open => !open);
  };

  return (
    <View style={previewStyles.root}>
      {children}
      {/* With the drawer up, a tap anywhere on the page puts it back down
          (owner, 2026-12-19). Clear, so the page still shows each change;
          under the close button, which still closes the Preview. */}
      {optionsOpen && !renderBar ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setOptionsOpen(false);
          }}
          accessibilityRole="button"
          accessibilityLabel={tr('providerProfile.ui.previewOptionsDown')}
          testID="preview-options-scrim"
        />
      ) : null}
      <TouchableOpacity
        ref={tourCloseRef}
        style={[previewStyles.close, { top: insets.top + 10 }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onClose();
        }}
        activeOpacity={0.7}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={tr('providerProfile.ui.closeThePreview')}
      >
        <Ionicons name="close" size={22} color="#1F1A18" />
      </TouchableOpacity>
      <View ref={tourBadgeRef} collapsable={false} style={[previewStyles.badge, { top: insets.top + 14 }]} pointerEvents="none">
        <Text style={previewStyles.badgeText}>{tr('textSizing.section.preview')}</Text>
      </View>
      {renderBar ? renderBar(insets.bottom) : (
        <>
          {/* The page styles down the side: a tap swaps the style in place.
              Picking one here is the same as picking it in Page Style; nothing
              saves until Save. */}
          <Animated.View
            style={[
              previewStyles.rail,
              { top: railTop, bottom: railBottom, backgroundColor: withAlpha(P.card, 0.94), transform: [{ translateX: railX }] },
            ]}
            pointerEvents={railVisible ? 'auto' : 'none'}
          >
            <FlatList
              ref={railRef}
              data={PAGE_STYLES}
              keyExtractor={item => item.key}
              renderItem={renderThumb}
              extraData={pageStyle}
              getItemLayout={(_, index) => ({ length: RAIL_ITEM_HEIGHT, offset: RAIL_ITEM_HEIGHT * index, index })}
              // Opens with their pick about the middle of the column.
              initialScrollIndex={Math.max(0, Math.min(pickedIndex - Math.floor(railRows / 2), PAGE_STYLES.length - railRows))}
              initialNumToRender={railRows + 2}
              windowSize={5}
              showsVerticalScrollIndicator={false}
              ListFooterComponent={<View style={{ height: RAIL_GAP }} />}
            />
          </Animated.View>
          {/* Tucks the column away, to see the whole page. */}
          <Animated.View
            style={[previewStyles.railTab, { top: railTop + railViewport / 2 - 30, backgroundColor: withAlpha(P.card, 0.94), opacity: optionsOpen ? 0 : 1, transform: [{ translateX: railX }] }]}
            pointerEvents={optionsOpen ? 'none' : 'auto'}
          >
            <TouchableOpacity
              style={previewStyles.railTabButton}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRailShown(shown => !shown);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 12, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={tr(railShown ? 'providerProfile.ui.previewHideStyles' : 'providerProfile.ui.previewShowStyles')}
            >
              <Ionicons name={railShown ? 'chevron-forward' : 'chevron-back'} size={16} color={P.text} />
            </TouchableOpacity>
          </Animated.View>

          {/* The style it's on, big, and Options: pulls up the Layout settings. */}
          <Animated.View
            style={[previewStyles.drawer, { height: drawerHeight, backgroundColor: P.bg, transform: [{ translateY: drawerY }] }]}
          >
            <TouchableOpacity
              ref={tourOptionsRef}
              onPress={toggleOptions}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ expanded: optionsOpen }}
              accessibilityLabel={`${style.name}, ${tr('providerProfile.ui.previewOptions')}`}
            >
              <View style={[previewStyles.handle, { backgroundColor: P.border }]} />
              <View style={previewStyles.barRow}>
                <View style={previewStyles.barName}>
                  <Text style={[previewStyles.barTitle, { color: P.text }]} numberOfLines={1}>{style.name}</Text>
                  {position > 0 ? (
                    <Text style={[previewStyles.barPosition, { color: P.sub }]}>
                      {tr('providerProfile.ui.previewStylePosition', { position, total: PAGE_STYLES.length })}
                    </Text>
                  ) : null}
                </View>
                <View style={[previewStyles.optionsButton, { backgroundColor: P.surface }]}>
                  <Text style={[previewStyles.optionsText, { color: P.text }]}>{tr('providerProfile.ui.previewOptions')}</Text>
                  <Ionicons name={optionsOpen ? 'chevron-down' : 'chevron-up'} size={13} color={P.text} />
                </View>
              </View>
            </TouchableOpacity>
            <ScrollView
              // Tucked away, the settings are off screen: keep screen readers
              // and stray touches out of them until the drawer is up.
              pointerEvents={optionsOpen ? 'auto' : 'none'}
              importantForAccessibility={optionsOpen ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={!optionsOpen}
              scrollEnabled={optionsScrollEnabled}
              style={[previewStyles.drawerBody, { borderTopColor: P.border }]}
              contentContainerStyle={[previewStyles.drawerContent, { paddingBottom: insets.bottom + 24 }]}
              showsVerticalScrollIndicator={false}
            >
              {optionsMounted ? options : null}
            </ScrollView>
          </Animated.View>
        </>
      )}
      {/* Mounted only while it plays: most opens of Preview never show it. */}
      {tourOn && !renderBar ? <CoachMarkTour visible steps={tourSteps} onFinish={finishTour} /> : null}
    </View>
  );
}

const previewStyles = StyleSheet.create({
  root: { flex: 1 },
  close: {
    position: 'absolute',
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
    backgroundColor: 'rgba(20,16,14,0.6)',
  },
  badgeText: { fontFamily: 'BakbakOne-Regular', fontSize: 10, letterSpacing: 1.2, color: '#FFFFFF' },
  rail: {
    position: 'absolute',
    right: 0,
    width: RAIL_WIDTH,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: -4, height: 0 },
  },
  railItem: { height: RAIL_ITEM_HEIGHT, paddingTop: RAIL_GAP, alignItems: 'center' },
  thumb: {
    width: RAIL_THUMB,
    height: RAIL_THUMB_HEIGHT,
    borderRadius: 10,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  thumbOn: { borderWidth: 2.5 },
  thumbLocked: { opacity: 0.6 },
  thumbScale: {
    width: MINI_WIDTH,
    height: MINI_HEIGHT,
    transform: [{ scale: RAIL_THUMB / MINI_WIDTH }],
    transformOrigin: 'top left',
  },
  thumbLock: {
    position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  thumbName: { fontFamily: 'BakbakOne-Regular', fontSize: 11, lineHeight: 14, marginTop: 4, maxWidth: RAIL_WIDTH - 8, textAlign: 'center' },
  railTab: {
    position: 'absolute',
    right: RAIL_WIDTH,
    width: 32,
    height: 60,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  railTabButton: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  drawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -6 },
    elevation: 12,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginTop: 10, marginBottom: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: PREVIEW_BAR_HEIGHT - 23, gap: 12 },
  barName: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  barTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 24, flexShrink: 1 },
  barPosition: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12 },
  optionsButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 100 },
  optionsText: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  drawerBody: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth },
  drawerContent: { paddingHorizontal: 20, paddingTop: 4 },
});
