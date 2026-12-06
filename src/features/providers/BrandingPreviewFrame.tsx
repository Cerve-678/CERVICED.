/**
 * Branding's full Preview: the provider's page as clients will see it, the
 * page styles in a column down the right edge, and along the bottom the style
 * it's on with its Options, a drawer of the Layout settings that change the
 * page behind it (owner, 2026-12-06). BrandingScreen supplies the page and the
 * settings; nothing here saves.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from '../../components/PageStylePicker';
import { PAGE_STYLES, getPageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { withAlpha } from '../../constants/providerThemes';
import { tr, useTranslation } from '../../i18n';

// The full preview's furniture. The column of styles down the right edge is
// RAIL_WIDTH wide; the bar along the bottom (the style it's on, and Options)
// shows BAR_HEIGHT above the home indicator while the drawer is down.
const RAIL_WIDTH = 80;
const RAIL_THUMB = 62;
// MiniProfile draws at 116 × 180; the column shows it scaled to RAIL_THUMB wide.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
const RAIL_THUMB_HEIGHT = Math.round((RAIL_THUMB * MINI_HEIGHT) / MINI_WIDTH);
const BAR_HEIGHT = 84;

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
 *  Options, a drawer of the Layout settings that change the page behind it
 *  (owner, 2026-12-06). */
export function BrandingPreviewFrame({
  children,
  onClose,
  pageStyle,
  onPickStyle,
  isLocked,
  onLockedPress,
  renderBar,
  options,
  palette: P,
  thumb,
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
  palette: BrandingPreviewPalette;
  /** What each style's little page is drawn with. */
  thumb: { gradient: readonly string[]; accent: string; sheet: string; cardColour: string; backgroundImage: string | null };
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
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

  const barHeight = BAR_HEIGHT + insets.bottom;
  const drawerHeight = Math.round(screenHeight * 0.62);
  const railTop = insets.top + 64;
  const railBottom = barHeight + 12;
  const railViewport = screenHeight - railTop - railBottom;
  const drawerY = drawer.interpolate({ inputRange: [0, 1], outputRange: [drawerHeight - barHeight, 0] });
  const railX = rail.interpolate({ inputRange: [0, 1], outputRange: [RAIL_WIDTH, 0] });

  const style = getPageStyle(pageStyle);
  const position = PAGE_STYLES.findIndex(s => s.key === pageStyle) + 1;

  // The column opens on the style they picked, centred, and a style tapped
  // later slides to the middle.
  const railRef = useRef<ScrollViewInstance>(null);
  const thumbFrames = useRef(new Map<PageStyleKey, { y: number; height: number }>());
  const openedOnPick = useRef(false);
  const centreThumb = useCallback((key: PageStyleKey, animated: boolean) => {
    const frame = thumbFrames.current.get(key);
    if (!frame) return;
    railRef.current?.scrollTo({ y: Math.max(0, frame.y + frame.height / 2 - railViewport / 2), animated });
  }, [railViewport]);
  useEffect(() => {
    if (openedOnPick.current) centreThumb(pageStyle, true);
  }, [pageStyle, centreThumb]);

  const toggleOptions = () => {
    Haptics.selectionAsync().catch(() => {});
    setOptionsMounted(true);
    setOptionsOpen(open => !open);
  };

  return (
    <View style={previewStyles.root}>
      {children}
      <TouchableOpacity
        style={[previewStyles.close, { top: insets.top + 10 }]}
        onPress={onClose}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={tr('providerProfile.ui.closeThePreview')}
      >
        <Ionicons name="close" size={22} color="#1F1A18" />
      </TouchableOpacity>
      <View style={[previewStyles.badge, { top: insets.top + 14 }]} pointerEvents="none">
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
            <ScrollView ref={railRef} showsVerticalScrollIndicator={false} contentContainerStyle={previewStyles.railContent}>
              {PAGE_STYLES.map(item => {
                const selected = item.key === pageStyle;
                const locked = isLocked(item.key);
                return (
                  <TouchableOpacity
                    key={item.key}
                    onLayout={event => {
                      const { y, height } = event.nativeEvent.layout;
                      thumbFrames.current.set(item.key, { y, height });
                      // Jump straight to their pick the first time it's laid out.
                      if (selected && !openedOnPick.current) {
                        openedOnPick.current = true;
                        centreThumb(item.key, false);
                      }
                    }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      if (locked) onLockedPress();
                      else onPickStyle(item.key);
                    }}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${item.name}${locked ? ', locked' : ''}`}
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
              })}
            </ScrollView>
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
              hitSlop={8}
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
              onPress={toggleOptions}
              activeOpacity={0.9}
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
              style={[previewStyles.drawerBody, { borderTopColor: P.border }]}
              contentContainerStyle={[previewStyles.drawerContent, { paddingBottom: insets.bottom + 24 }]}
              showsVerticalScrollIndicator={false}
            >
              {optionsMounted ? options : null}
            </ScrollView>
          </Animated.View>
        </>
      )}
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
  railContent: { alignItems: 'center', gap: 10, paddingVertical: 10 },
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
  thumbName: { fontFamily: 'BakbakOne-Regular', fontSize: 10, marginTop: 4, maxWidth: RAIL_WIDTH - 8, textAlign: 'center' },
  railTab: {
    position: 'absolute',
    right: RAIL_WIDTH,
    width: 26,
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
  barRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, height: BAR_HEIGHT - 23, gap: 12 },
  barName: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  barTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 24, flexShrink: 1 },
  barPosition: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12 },
  optionsButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 100 },
  optionsText: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  drawerBody: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth },
  drawerContent: { paddingHorizontal: 20, paddingTop: 4 },
});
