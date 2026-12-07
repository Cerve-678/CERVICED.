/**
 * Branding's full Preview: the provider's page as clients will see it. It
 * opens zoomed out, whole pages side by side to swipe between, and "Use this
 * style" zooms in on the one in the middle; "All styles" zooms back out
 * (owner, 2026-12-06). Along the bottom, the style it's on with its Options, a
 * drawer of the Layout settings that change the page behind it. BrandingScreen
 * supplies the page and the settings; nothing here saves.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, FlatList, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { MiniProfile } from '../../components/PageStylePicker';
import { PAGE_STYLES, getPageStyle, type PageStyle, type PageStyleKey } from '../../constants/pageStyles';
import { withAlpha } from '../../constants/providerThemes';
import { tr, useTranslation } from '../../i18n';

// The bar along the bottom (the style it's on, and Options) shows BAR_HEIGHT
// above the home indicator while the drawer is down.
const BAR_HEIGHT = 84;
// MiniProfile draws a page at 116 × 180; zoomed out, each page is that
// drawing scaled up to the card's width.
const MINI_WIDTH = 116;
const MINI_HEIGHT = 180;
// Zoomed out, the page in the middle is full size and the ones either side
// peek in, a little smaller and fainter.
const CARD_GAP = 14;
const SIDE_SCALE = 0.92;
const SIDE_OPACITY = 0.6;

/** The Branding screen's own colours, for the zoomed-out view, the bar and the drawer. */
export interface BrandingPreviewPalette {
  bg: string;
  surface: string;
  card: string;
  text: string;
  sub: string;
  border: string;
}

/** The full preview: opens zoomed out on whole pages to swipe between, zooms
 *  in on the one picked, and along the bottom the style it's on with its
 *  Options, a drawer of the Layout settings (owner, 2026-12-06). */
export function BrandingPreviewFrame({
  children,
  onClose,
  pageStyle,
  savedPageStyle,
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
  /** Replaces the zoomed-out view and the bar (Custom's Tap Your Page panel). */
  renderBar?: ((bottomInset: number) => React.ReactNode) | undefined;
  pageStyle: PageStyleKey;
  /** The style their page is saved with, named under "Use this style". */
  savedPageStyle: PageStyleKey;
  onPickStyle: (key: PageStyleKey) => void;
  isLocked: (key: PageStyleKey) => boolean;
  onLockedPress: () => void;
  /** What the Options drawer holds: the Layout tab's own settings. */
  options: React.ReactNode;
  palette: BrandingPreviewPalette;
  /** What each style's page is drawn with, zoomed out. */
  thumb: { gradient: readonly string[]; accent: string; sheet: string; cardColour: string; backgroundImage: string | null };
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [optionsOpen, setOptionsOpen] = useState(false);
  // The drawer's settings mount the first time it opens, not with the preview.
  const [optionsMounted, setOptionsMounted] = useState(false);
  const [drawer] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(drawer, { toValue: optionsOpen ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [optionsOpen, drawer]);

  // Zoomed out is where the preview opens. The view stays mounted only while
  // it shows or is zooming in, so its 79 pages aren't kept behind the page.
  const [zoomedOut, setZoomedOut] = useState(true);
  const [zoomMounted, setZoomMounted] = useState(true);
  const [zoom] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(zoom, { toValue: zoomedOut ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished && !zoomedOut) setZoomMounted(false);
    });
  }, [zoomedOut, zoom]);

  const barHeight = BAR_HEIGHT + insets.bottom;
  const drawerHeight = Math.round(screenHeight * 0.62);
  const drawerY = drawer.interpolate({ inputRange: [0, 1], outputRange: [drawerHeight - barHeight, 0] });

  const style = getPageStyle(pageStyle);
  const pickedIndex = Math.max(0, PAGE_STYLES.findIndex(s => s.key === pageStyle));
  const position = pickedIndex + 1;

  // Each page, zoomed out: as wide as leaves the next ones peeking in, and no
  // taller than the room between the name above and the button below.
  const roomForCard = screenHeight - insets.top - insets.bottom - 280;
  const cardWidth = Math.round(Math.min(screenWidth * 0.72, (roomForCard * MINI_WIDTH) / MINI_HEIGHT, 340));
  const cardHeight = Math.round((cardWidth * MINI_HEIGHT) / MINI_WIDTH);
  const snap = cardWidth + CARD_GAP;
  const sidePadding = (screenWidth - snap) / 2;

  // The page in the middle; swiping changes it, "Use this style" picks it.
  const [centred, setCentred] = useState(pickedIndex);
  const [scrollX] = useState(() => new Animated.Value(pickedIndex * snap));
  const listRef = useRef<FlatList<PageStyle>>(null);
  const centredStyle = PAGE_STYLES[centred] ?? style;
  const centredLocked = isLocked(centredStyle.key);

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true });
  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.min(PAGE_STYLES.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / snap)));
    if (index === centred) return;
    Haptics.selectionAsync().catch(() => {});
    setCentred(index);
  };

  const zoomOut = () => {
    Haptics.selectionAsync().catch(() => {});
    setOptionsOpen(false);
    // Opens on the style the page is showing now.
    setCentred(pickedIndex);
    scrollX.setValue(pickedIndex * snap);
    // Still mounted if it hadn't finished zooming in: line it up again.
    listRef.current?.scrollToOffset({ offset: pickedIndex * snap, animated: false });
    setZoomMounted(true);
    setZoomedOut(true);
  };
  const pickCentred = useCallback(() => {
    if (centredLocked) {
      Haptics.selectionAsync().catch(() => {});
      onLockedPress();
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPickStyle(centredStyle.key);
    setZoomedOut(false);
  }, [centredLocked, centredStyle.key, onLockedPress, onPickStyle]);

  const renderCard = useCallback(({ item, index }: { item: PageStyle; index: number }) => {
    const locked = isLocked(item.key);
    const range = [(index - 1) * snap, index * snap, (index + 1) * snap];
    const scale = scrollX.interpolate({ inputRange: range, outputRange: [SIDE_SCALE, 1, SIDE_SCALE], extrapolate: 'clamp' });
    const opacity = scrollX.interpolate({ inputRange: range, outputRange: [SIDE_OPACITY, 1, SIDE_OPACITY], extrapolate: 'clamp' });
    return (
      <TouchableOpacity
        style={{ width: snap, alignItems: 'center' }}
        onPress={() => {
          // A page either side slides to the middle; the middle one is picked.
          if (index === centred) pickCentred();
          else {
            Haptics.selectionAsync().catch(() => {});
            setCentred(index);
            listRef.current?.scrollToIndex({ index, animated: true });
          }
        }}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityState={{ selected: index === centred }}
        accessibilityLabel={locked ? tr('providerProfile.ui.previewStyleLocked', { style: item.name }) : item.name}
      >
        <Animated.View style={[previewStyles.card, { width: cardWidth, height: cardHeight, opacity, transform: [{ scale }] }]}>
          <View style={[previewStyles.cardScale, { transform: [{ scale: cardWidth / MINI_WIDTH }] }]} pointerEvents="none">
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
            <View style={previewStyles.cardLock}>
              <Ionicons name="lock-closed" size={14} color="#FFFFFF" />
            </View>
          ) : null}
        </Animated.View>
      </TouchableOpacity>
    );
  }, [isLocked, snap, scrollX, centred, pickCentred, cardWidth, cardHeight, thumb.gradient, thumb.accent, thumb.sheet, thumb.cardColour, thumb.backgroundImage]);

  const toggleOptions = () => {
    Haptics.selectionAsync().catch(() => {});
    setOptionsMounted(true);
    setOptionsOpen(open => !open);
  };

  const coveredByZoom = zoomedOut && !renderBar;
  const zoomScale = zoom.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] });

  return (
    <View style={previewStyles.root}>
      {/* Zoomed out, the page behind is covered: keep screen readers out of it. */}
      <View
        style={previewStyles.root}
        aria-hidden={coveredByZoom}
      >
        {children}
      </View>
      {renderBar ? renderBar(insets.bottom) : (
        <>
          {/* Back to the pages side by side. */}
          <TouchableOpacity
            style={[previewStyles.allStyles, { bottom: barHeight + 14, backgroundColor: withAlpha(P.card, 0.94), opacity: optionsOpen ? 0 : 1 }]}
            onPress={zoomOut}
            disabled={optionsOpen || zoomedOut}
            aria-hidden={zoomedOut}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Ionicons name="grid" size={14} color={P.text} />
            <Text style={[previewStyles.allStylesText, { color: P.text }]}>{tr('providerProfile.ui.previewAllStyles')}</Text>
          </TouchableOpacity>

          {/* The style it's on, big, and Options: pulls up the Layout settings. */}
          <Animated.View
            style={[previewStyles.drawer, { height: drawerHeight, backgroundColor: P.bg, transform: [{ translateY: drawerY }] }]}
            aria-hidden={zoomedOut}
          >
            <TouchableOpacity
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
                  <Text style={[previewStyles.barPosition, { color: P.sub }]}>
                    {tr('providerProfile.ui.previewStylePosition', { position, total: PAGE_STYLES.length })}
                  </Text>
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
              style={[previewStyles.drawerBody, { borderTopColor: P.border }]}
              contentContainerStyle={[previewStyles.drawerContent, { paddingBottom: insets.bottom + 24 }]}
              showsVerticalScrollIndicator={false}
            >
              {optionsMounted ? options : null}
            </ScrollView>
          </Animated.View>

          {/* Zoomed out: whole pages side by side. Picking one here is the
              same as picking it in Page Style; nothing saves until Save. */}
          {zoomMounted ? (
            <Animated.View
              style={[StyleSheet.absoluteFill, { backgroundColor: P.bg, opacity: zoom, transform: [{ scale: zoomScale }] }]}
              pointerEvents={zoomedOut ? 'auto' : 'none'}
            >
              <View style={[previewStyles.zoomHead, { paddingTop: insets.top + 64 }]}>
                <Text style={[previewStyles.zoomName, { color: P.text }]} numberOfLines={1}>{centredStyle.name}</Text>
                <Text style={[previewStyles.barPosition, { color: P.sub }]}>
                  {tr('providerProfile.ui.previewStylePosition', { position: centred + 1, total: PAGE_STYLES.length })}
                </Text>
              </View>
              {/* The pages, the button and what's saved sit in the middle of the room left. */}
              <View style={[previewStyles.zoomBody, { paddingBottom: insets.bottom + 48 }]}>
                <Animated.FlatList
                  ref={listRef}
                  data={PAGE_STYLES}
                  keyExtractor={item => item.key}
                  renderItem={renderCard}
                  extraData={centred}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={snap}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingHorizontal: sidePadding, alignItems: 'center' }}
                  getItemLayout={(_, index) => ({ length: snap, offset: snap * index, index })}
                  initialScrollIndex={pickedIndex}
                  initialNumToRender={3}
                  windowSize={3}
                  onScroll={onScroll}
                  scrollEventThrottle={16}
                  onMomentumScrollEnd={onSettle}
                  style={previewStyles.zoomList}
                />
                <TouchableOpacity
                  style={[previewStyles.useButton, { backgroundColor: P.text }]}
                  onPress={pickCentred}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityHint={centredLocked ? tr('providerProfile.ui.previewStyleLocked', { style: centredStyle.name }) : undefined}
                >
                  {centredLocked ? <Ionicons name="lock-closed" size={14} color={P.bg} /> : null}
                  <Text style={[previewStyles.useText, { color: P.bg }]}>{tr('providerProfile.ui.previewUseThisStyle')}</Text>
                </TouchableOpacity>
                <Text style={[previewStyles.saved, { color: P.sub }]}>
                  {tr('providerProfile.ui.previewSavedStyle', { style: getPageStyle(savedPageStyle).name })}
                </Text>
              </View>
            </Animated.View>
          ) : null}
        </>
      )}
      <TouchableOpacity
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
      <View style={[previewStyles.badge, { top: insets.top + 14 }]} pointerEvents="none">
        <Text style={previewStyles.badgeText}>{tr('textSizing.section.preview')}</Text>
      </View>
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
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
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
  zoomHead: { alignItems: 'center', paddingBottom: 14, paddingHorizontal: 24 },
  zoomName: { fontFamily: 'BakbakOne-Regular', fontSize: 22, marginBottom: 4 },
  zoomBody: { flex: 1, justifyContent: 'center' },
  zoomList: { flexGrow: 0 },
  card: {
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
  },
  cardScale: {
    width: MINI_WIDTH,
    height: MINI_HEIGHT,
    transformOrigin: 'top left',
  },
  cardLock: {
    position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center',
  },
  useButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 28,
    borderRadius: 100,
    marginTop: 18,
  },
  useText: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  saved: { textAlign: 'center', fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, marginTop: 10 },
  allStyles: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 100,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  allStylesText: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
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
