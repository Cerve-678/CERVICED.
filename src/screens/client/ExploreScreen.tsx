// ExploreScreen.tsx - Pinterest Discovery
import React, { useState, useCallback, useMemo, memo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  useWindowDimensions,
  ActivityIndicator,
  AccessibilityInfo,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { ViewInstance } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from '../../components/SafeArea';
import * as Haptics from 'expo-haptics';
import { useNavigation, useFocusEffect, useIsFocused, useRoute, NavigationProp, type RouteProp } from '@react-navigation/native';
import { useExploreFocusStore } from '../../stores/useExploreFocusStore';
import { exploreScrollHandler, exploreScrollY, explorePillVisible, resetExplorePillTracking, settleExplorePillTracking, subscribeExploreScrollOffset } from '../../utils/exploreTabBarScroll';
import { FLOATING_TAB_BAR_CLEARANCE } from '../../components/IslandPillTabBar';
import { getMasonryItemHeight } from '../../utils/masonryHeight';
import { useMeasuredAspectRatios } from '../../utils/useMeasuredAspectRatios';
import { roundRobinMix } from '../../utils/roundRobinMix';
import { exploreSeenNow, loadExploreSeen, recordExploreSeen } from '../../utils/exploreSeen';
import { spreadApart, type SpreadRule } from '../../utils/spreadApart';
import { pickTourCardId } from '../../utils/coachMarkTargets';
import { mergeSavedExploreCards } from '../../utils/mergeSavedExploreCards';
import { ExploreStackParamList } from '../../navigation/types';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import { CoachMarkTour, CoachMarkStep } from '../../components/CoachMarkTour';
import TabIcon from '../../components/TabIcon';
import SlidingTabs from '../../components/SlidingTabs';
import { dimensions, fonts, spacing } from '../../constants/PlatformDimensions';

// Discover components
import { MasonryGrid, MasonryGridHandle, masonryColumnsForWidth } from '../../features/explore/MasonryGrid';
import { PortfolioCard } from '../../features/explore/PortfolioCard';
import { ImageDetailModal } from '../../features/explore/ImageDetailModal';
import { withTimeout } from '../../utils/withTimeout';

// Data types
import { PortfolioItem, ServiceCategory } from '../../types/providers';
import {
  getExplorePortfolioItems,
  getDiscoverServices,
  getDiscoverFeedTotal,
  getSavedPortfolioDetails,
  prefetchProviderBySlug,
  forgetCachedReads,
} from '../../services/databaseService';
import type { PortfolioItemWithProvider, DiscoverServiceWithProvider } from '../../types/database';

// Stores
import { useBookmarkStore } from '../../stores/useBookmarkStore';
import { useCollectionsStore } from '../../stores/useCollectionsStore';
import type { ExploreCollection } from '../../types/collections';
import { CollectionsRow } from '../../features/explore/collections/CollectionsRow';
import { OpenCollectionHeader } from '../../features/explore/collections/OpenCollectionHeader';
import { CollectionOfferBar } from '../../features/explore/collections/CollectionOfferBar';
import { AddToCollectionSheet } from '../../features/explore/collections/AddToCollectionSheet';
import { CollectionEditorSheet } from '../../features/explore/collections/CollectionEditorSheet';
import type { FolderPaperRect } from '../../features/explore/collections/CollectionFolder';
import {
  CollectionFlight,
  CollectionFlightTarget,
  CollectionOpenFlight,
} from '../../features/explore/collections/CollectionOpenFlight';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { resolveTourForUser, recordTourSeen } from '../../services/tourService';
import { logger } from '../../utils/logger';
import { tr, useTranslation, trp } from '../../i18n';


// Mixes portfolio photos with service ("bookable") cards for a
// Pinterest-style feed, instead of stacking every source back-to-back or
// front-loading bookable cards near the top. Portfolio cards vastly
// outnumber bookable ones, so a random weighted draw exhausts the bookable
// pool early and leaves the rest of the scroll portfolio-only — instead,
// bookable cards are spread at even intervals across the FULL feed length
// (see interleaveDiscoverFeed), so every stretch of scrolling has some.
//
// There are deliberately no provider "cover" cards. The only image a provider
// row has for one is providers.background_image_url — the backdrop a provider
// picks on the Branding screen to theme their own profile page. That's
// profile decoration, not work they've posted for discovery, and it read as
// a stray photo leaking into the feed.

// The discover sources are queried independently and share no dedupe, so the
// same photo file can legitimately arrive from both: a service_images row can
// be the same upload as a portfolio photo. The card ids differ, so nothing
// errors and React keys stay unique — it just reads as the same picture
// appearing twice in the feed. Dedupe on the image URL, which is the thing
// the user actually perceives as duplicated.
//
// Keeps the FIRST occurrence in the order given, so callers control which
// source wins by argument order: portfolio photos (the richest cards — real
// aspect ratio, caption, tags) are passed first and therefore beat a service
// photo pointing at the same file.

// MasonryGrid owns one stable ScrollView. Fed subscribeExploreScrollOffset,
// it mounts only the cards within a few screens of the scroll position, so a
// long browse doesn't keep every photo it passed decoded. It still lays out
// every card it receives, so Explore hands it a list that grows near the end
// rather than a whole discovery catalogue on the first frame.
const INITIAL_EXPLORE_ITEMS = 20;
const EXPLORE_BATCH_SIZE = 18;
const LOAD_MORE_THRESHOLD = 900;
const LOAD_MORE_COOLDOWN_MS = 300;
// The first load fetches a wide pool and mixes all of it. Rows come back
// newest first, and providers upload in batches, so a first page of only the
// 20 newest photos was routinely two or three providers' latest uploads —
// the same handful of pictures at the top of Explore every time. The pool is
// the lean card projection, and only the rendered window's images download.
// Pages fetched on scroll after the pool stay small.
const DISCOVER_FIRST_PORTFOLIO_POOL = 200;
const DISCOVER_FIRST_SERVICE_POOL = 40;
const DISCOVER_PAGE_PORTFOLIO_LIMIT = 20;
const DISCOVER_PAGE_SERVICE_LIMIT = 10;
// The back-to-top arrow appears once the grid is scrolled this many screen
// heights down, fading in over the next fifth of a screen.
const BACK_TO_TOP_AFTER_SCREENS = 1;

type DiscoverPageCursor = {
  portfolioOffset: number;
  serviceOffset: number;
  hasMore: boolean;
};

function isNearGridEnd(event: NativeSyntheticEvent<NativeScrollEvent>): boolean {
  const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
  return contentOffset.y + layoutMeasurement.height >= contentSize.height - LOAD_MORE_THRESHOLD;
}

function dedupeByImageUri(cards: PortfolioItem[]): PortfolioItem[] {
  const seen = new Set<string>();
  return cards.filter(card => {
    const uri = (card.image as { uri?: string } | undefined)?.uri;
    // A card with no usable URL can't be compared — keep it rather than
    // collapsing every such card into one.
    if (!uri) return true;
    if (seen.has(uri)) return false;
    seen.add(uri);
    return true;
  });
}

// The DB hands rows back in upload order, so a provider who posts ten photos at
// once, or one service's whole carousel, arrives as a block, and a shuffle
// inside one page can't scatter a block that big. After mixing, nothing from
// the same provider sits within six cards of itself, and the same category
// isn't shown three in a row where something else is available.
const EXPLORE_SPREAD: SpreadRule<PortfolioItem>[] = [
  { keyOf: card => card.providerSlug ?? card.providerId, gap: 6 },
  { keyOf: card => card.category, gap: 2 },
];
// How much of the feed already on screen a new page is spread against.
const EXPLORE_SPREAD_LOOKBACK = 8;

// What a card is "seen" by: the photo itself, so the same upload reached as a
// portfolio card and as a service card counts once.
function exploreSeenKey(card: PortfolioItem): string {
  return (card.image as { uri?: string } | undefined)?.uri ?? card.id;
}

// One card per provider per round, neighbouring providers in different
// categories, and each provider leading with a photo this phone hasn't shown
// yet. See roundRobinMix and utils/exploreSeen.
function mixExploreCards(cards: PortfolioItem[]): PortfolioItem[] {
  const seen = exploreSeenNow();
  return roundRobinMix(
    cards,
    card => card.providerSlug ?? card.providerId,
    card => card.category,
    seen.size > 0 ? card => seen.get(exploreSeenKey(card)) : undefined,
  );
}

function interleaveDiscoverFeed(
  portfolioCards: PortfolioItem[],
  serviceCards: PortfolioItem[],
): PortfolioItem[] {
  const bookable = serviceCards;
  const total = portfolioCards.length + bookable.length;
  if (total === 0) return [];

  const result: PortfolioItem[] = [];
  let pIdx = 0;
  let bIdx = 0;

  for (let i = 0; i < total; i++) {
    // A bookable card belongs here if, by this point in the feed, fewer
    // bookable cards have been placed than its fair share of the whole
    // feed's length — that's what spreads it evenly instead of letting it
    // all land near the top.
    const fairShareSoFar = ((i + 1) * bookable.length) / total;
    const wantsBookable = bIdx < fairShareSoFar;

    if (wantsBookable && bIdx < bookable.length) {
      result.push(bookable[bIdx++]!);
    } else if (pIdx < portfolioCards.length) {
      result.push(portfolioCards[pIdx++]!);
    } else if (bIdx < bookable.length) {
      result.push(bookable[bIdx++]!);
    }
  }

  return result;
}

// ── Skeleton Masonry Grid ────────────────────────────────────────────────
function SkeletonMasonryGrid() {
  const { palette: P } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.65] });
  const base = P.surface;
  const { width: screenWidth } = useWindowDimensions();
  // Mirrors the real grid's column count so the skeleton doesn't reflow into a
  // different shape the moment real data lands.
  const columns = masonryColumnsForWidth(screenWidth);
  const colWidth =
    (screenWidth - spacing.lg * 2 - spacing.sm * (columns - 1)) / columns;
  // Staggered per column so the placeholder reads as masonry rather than a
  // plain grid, and long enough to cover the widest column count.
  const columnHeights = [
    [200, 140, 180, 120, 160],
    [160, 210, 130, 175, 150],
    [185, 125, 205, 145, 170],
    [140, 195, 155, 210, 130],
    [210, 150, 175, 135, 190],
  ];
  return (
    <View style={{ flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.sm, marginTop: 12 }}>
      {Array.from({ length: columns }, (_, col) => (
        <View key={col} style={{ flex: 1, gap: spacing.sm }}>
          {columnHeights[col % columnHeights.length]!.map((h, i) => (
            <Animated.View
              key={i}
              style={{ width: colWidth, height: h, borderRadius: 12, backgroundColor: base, opacity }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

// ============================================================================
// SUB-TAB SELECTOR
// ============================================================================
interface SubTabProps {
  activeTab: 'discover' | 'favourites';
  onTabChange: (tab: 'discover' | 'favourites') => void;
  // Coach-mark target for the first-visit tour's "where your saves land" step.
  favouritesRef?: React.RefObject<ViewInstance | null>;
}

const SUB_TABS = [
  { key: 'discover' as const,   get label() { return tr('discover.explore.tab.discover'); } },
  { key: 'favourites' as const, get label() { return tr('discover.explore.tab.favourites'); } },
];

// Both tabs match — same heavier BakbakOne treatment, sitting side by side
// on the left. Underline-when-active, no shared SlidingTabs pill (that
// treatment is used elsewhere — Bookings, the filter chips below).
const SubTabBar = memo<SubTabProps>(({ activeTab, onTabChange, favouritesRef }) => {
  const { palette: P } = useTheme();
  return (
    <View style={[styles.subTabBar, { backgroundColor: P.bg }]}>
      {SUB_TABS.map(tab => {
        const active = tab.key === activeTab;
        return (
          <TouchableOpacity
            key={tab.key}
            {...(tab.key === 'favourites' && favouritesRef ? { ref: favouritesRef } : {})}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onTabChange(tab.key);
            }}
            activeOpacity={0.5}
            style={styles.subTab}
          >
            <Text style={[styles.discoverLabel, { color: active ? P.text : P.sub }]}>
              {tab.label}
            </Text>
            <View style={[styles.subTabUnderline, { backgroundColor: active ? P.accent : 'transparent' }]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
});
SubTabBar.displayName = 'SubTabBar';

// ============================================================================
// MAIN EXPLORE SCREEN
// ============================================================================
const ExploreScreen = memo(() => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const navigation = useNavigation<NavigationProp<ExploreStackParamList>>();
  const { isDarkMode, palette: P } = useTheme();
  // Measured per render, not captured at module load: the masonry column
  // width is half the screen, so a stale width mis-sizes every card.
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const setExploreFocused = useExploreFocusStore(s => s.setExploreFocused);

  // Tell the floating tab bar it should apply its scroll-hide/opacity
  // treatment only while this exact screen (not Search, not a provider
  // profile pushed on top of it) is the visible one — and always start
  // fully shown when arriving here.
  useFocusEffect(
    useCallback(() => {
      resetExplorePillTracking();
      setExploreFocused(true);
      return () => {
        setExploreFocused(false);
        // Don't leave the "Add to a collection" bar waiting for when you come back.
        useCollectionsStore.getState().dismissHost('explore');
      };
    }, [setExploreFocused])
  );

  // State
  const [activeTab, setActiveTab] = useState<'discover' | 'favourites'>('discover');

  // Switching Discover <-> Favourites swaps in a different ScrollView at
  // offset 0 — reset the pill's tracking so it doesn't carry over a
  // scrolled-away state (or stale direction baseline) from the other tab.
  useEffect(() => {
    resetExplorePillTracking();
  }, [activeTab]);
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [selectedImage, setSelectedImage] = useState<PortfolioItem | null>(null);
  const [isDetailVisible, setIsDetailVisible] = useState(false);

  // Discover's MasonryGrid is one persistent ScrollView for the whole tab,
  // not one per filter — swapping `data` when selectedFilter changes doesn't
  // reset native scroll position on its own, so without this a filter switch
  // leaves the grid wherever the previous filter happened to be scrolled to
  // instead of jumping back to the top.
  const discoverGridRef = useRef<MasonryGridHandle>(null);
  const favouritesGridRef = useRef<MasonryGridHandle>(null);
  useEffect(() => {
    discoverGridRef.current?.scrollToTop();
  }, [selectedFilter]);

  // Back-to-top arrow. Its fade runs on the native thread off the same
  // scroll value the tab bar uses, so it costs no JS per frame; whether it
  // takes taps is decided when a scroll settles, which is JS anyway.
  const [backToTopActive, setBackToTopActive] = useState(false);
  const backToTopFrom = screenHeight * BACK_TO_TOP_AFTER_SCREENS;
  const backToTopOpacity = useMemo(
    () => exploreScrollY.interpolate({
      inputRange: [backToTopFrom, backToTopFrom + screenHeight * 0.2],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    }),
    [backToTopFrom, screenHeight],
  );
  // Sits just above the tab bar, and drops to the bottom of the screen when
  // the bar hides on a downward scroll so it doesn't float in empty space.
  const backToTopDrop = Math.max(0, FLOATING_TAB_BAR_CLEARANCE - (insets.bottom + 24));
  const backToTopTranslateY = useMemo(
    () => explorePillVisible.interpolate({
      inputRange: [0, 1],
      outputRange: [backToTopDrop, 0],
    }),
    [backToTopDrop],
  );
  const updateBackToTop = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setBackToTopActive(event.nativeEvent.contentOffset.y > backToTopFrom);
    },
    [backToTopFrom],
  );
  useEffect(() => {
    setBackToTopActive(false);
  }, [activeTab, selectedFilter]);

  // Stores
  const { loadSavedPortfolio, savedPortfolioIds } = useBookmarkStore();

  // ---------------------------------------------------------------------
  // First-visit coach-mark tour for Explore.
  //
  // Deliberately a SEPARATE flag from HomeScreen's `@client_tour_seen_*`:
  // the home tour runs the moment a new client lands in the app, and the
  // grid's own affordances (heart, price badge) only exist once this screen
  // has been opened and its feed has actually loaded. So this one is armed
  // on the first visit to Explore instead of piggy-backing on the other.
  // ---------------------------------------------------------------------
  const { user } = useAuth();

  // Collections: folders of hearted looks at the top of Favourites.
  const collections = useCollectionsStore(s => s.collections);
  const loadCollections = useCollectionsStore(s => s.load);
  const rememberPhotos = useCollectionsStore(s => s.rememberPhotos);
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null);
  const [collectionEditor, setCollectionEditor] = useState<{ collection?: ExploreCollection } | null>(null);
  useEffect(() => {
    void loadCollections(user?.id ?? null);
  }, [loadCollections, user?.id]);
  useEffect(() => {
    if (activeTab !== 'favourites') {
      setOpenCollectionId(null);
      flownCountRef.current = 0;
      setFlight(null);
    }
  }, [activeTab]);
  const openCollection = useMemo(
    () => collections.find(c => c.id === openCollectionId) ?? null,
    [collections, openCollectionId],
  );
  // The editor reads the live collection, so a rename shows straight away.
  const editingCollection = useMemo(
    // Falls back to the snapshot so a just-deleted folder doesn't flip the
    // sheet to "New collection" while it closes.
    () => (collectionEditor?.collection
      ? collections.find(c => c.id === collectionEditor.collection?.id) ?? collectionEditor.collection
      : undefined),
    [collectionEditor, collections],
  );
  // Opening a folder flies its looks into the grid (CollectionOpenFlight).
  // Skipped when the phone asks for less motion.
  const reduceMotionRef = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => { reduceMotionRef.current = enabled; })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      reduceMotionRef.current = enabled;
    });
    return () => sub.remove();
  }, []);
  // Cards report where they are to the flight object itself, not to this
  // screen's state, so measuring doesn't re-render Explore mid-flight.
  const [flight, setFlight] = useState<CollectionFlight | null>(null);
  // How many looks flew in when the open collection opened. The rest of its
  // cards wait for them to land, then follow straight on.
  const flownCountRef = useRef(0);
  const handleOpenCollection = useCallback((collection: ExploreCollection, papers: FolderPaperRect[]) => {
    const flying = papers.filter(p => p.uri);
    const next = !reduceMotionRef.current && flying.length > 0 ? new CollectionFlight(flying) : null;
    flownCountRef.current = next?.count ?? 0;
    setFlight(next);
    setOpenCollectionId(collection.id);
    favouritesGridRef.current?.scrollToTop();
  }, []);
  const handleFlightDone = useCallback(() => setFlight(null), []);
  const handleCloseCollection = useCallback(() => {
    flownCountRef.current = 0;
    setFlight(null);
    setOpenCollectionId(null);
  }, []);
  const handleEditCollection = useCallback(
    (collection: ExploreCollection) => setCollectionEditor({ collection }),
    [],
  );
  const handleNewCollection = useCallback(() => setCollectionEditor({}), []);
  const handleCloseEditor = useCallback(() => setCollectionEditor(null), []);
  const handleCollectionDeleted = useCallback((collectionId: string) => {
    setOpenCollectionId(current => (current === collectionId ? null : current));
  }, []);
  // Home's Collections opens one folder here, in Favourites. The param is
  // cleared once read, so coming back to Explore later doesn't reopen it.
  const route = useRoute<RouteProp<ExploreStackParamList, 'ExploreMain'>>();
  const collectionToOpen = route.params?.openCollectionId;
  useEffect(() => {
    if (!collectionToOpen) return;
    setActiveTab('favourites');
    setOpenCollectionId(collectionToOpen);
    navigation.setParams({ openCollectionId: undefined });
  }, [collectionToOpen, navigation]);

  const [showTour, setShowTour] = useState(false);
  // Explore is a tab screen — it stays mounted after you tap a card through to
  // a provider profile, and CoachMarkTour is a full-screen Modal. Without this
  // gate, an armed tour (700ms timer, or one that was mid-show) pops the
  // spotlight over whatever screen is now on top. Only present it while Explore
  // is actually the focused screen; a still-pending tour just waits for you to
  // come back.
  const isFocused = useIsFocused();
  const tourCheckedRef = useRef(false);
  const tourHeartRef = useRef<ViewInstance>(null);
  const tourPriceRef = useRef<ViewInstance>(null);
  const tourFavouritesRef = useRef<ViewInstance>(null);
  const tourSavedRef = useRef<ViewInstance>(null);

  // Category-pill (filter chips) entrance — matches the fade+slide-up every
  // other card/pill row in the app already does on mount.
  const filterFadeAnim = useRef(new Animated.Value(0)).current;
  const filterSlideAnim = useRef(new Animated.Value(12)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(filterFadeAnim, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(filterSlideAnim, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Favourites — anything the user hearted, resolved from useBookmarkStore's
  // saved ids (a mix of portfolio/provider/service ids from the mixed feed)
  const [favouriteItems, setFavouriteItems] = useState<PortfolioItem[]>([]);
  const [favouritesLoading, setFavouritesLoading] = useState(false);
  // True while saved looks are being fetched, even when some already show.
  // An open collection waits on this before saying it's empty.
  const [favouritesHydrating, setFavouritesHydrating] = useState(false);
  // Read by the fetch below so a re-run keeps what's already loaded.
  const favouriteItemsRef = useRef<PortfolioItem[]>([]);
  favouriteItemsRef.current = favouriteItems;
  const [favouritesVisibleCount, setFavouritesVisibleCount] = useState(INITIAL_EXPLORE_ITEMS);

  // Portfolio items from Supabase
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  // The feed failed to load (usually the 8s timeout while the server is
  // stalled). Kept apart from "loaded and empty" so the grid can say it
  // couldn't load rather than claiming the category has no looks.
  const [discoverFailed, setDiscoverFailed] = useState(false);
  const [discoverRetryKey, setDiscoverRetryKey] = useState(0);
  const [portfolioRefreshing, setPortfolioRefreshing] = useState(false);
  // The header count per filter: the whole feed's size, not how many pages
  // have loaded so far (portfolioItems grows as the client scrolls).
  const [discoverTotals, setDiscoverTotals] = useState<Record<string, number>>({});
  const [discoverVisibleCount, setDiscoverVisibleCount] = useState(INITIAL_EXPLORE_ITEMS);
  const discoverLoadMoreAtRef = useRef(0);
  const discoverPageLoadingRef = useRef(false);
  // A next-page fetch failed. Hides the bottom spinner so it doesn't spin
  // forever offline; the next scroll to the end tries again.
  const [discoverMoreFailed, setDiscoverMoreFailed] = useState(false);
  const favouritesLoadMoreAtRef = useRef(0);

  useEffect(() => {
    setDiscoverVisibleCount(INITIAL_EXPLORE_ITEMS);
    setDiscoverMoreFailed(false);
    discoverLoadMoreAtRef.current = 0;
  }, [selectedFilter]);

  useEffect(() => {
    if (activeTab === 'favourites') {
      setFavouritesVisibleCount(INITIAL_EXPLORE_ITEMS);
      favouritesLoadMoreAtRef.current = 0;
    }
  }, [activeTab]);

  // The discover feed is shuffled client-side (see interleaveDiscoverFeed)
  // since every source query is deterministically ordered. Without caching
  // that shuffle per filter, switching filter chips back and forth (or any
  // re-render that re-triggers the fetch effect) would reshuffle the same
  // content every time, which reads as the grid never settling rather than
  // as intentional randomness. Keyed by filter so each category gets its
  // own remembered order for the rest of the session; a ref (not state)
  // since writing it must never itself trigger a render. Pull-to-refresh is
  // the only thing allowed to discard an entry and force a fresh shuffle.
  const discoverFeedCache = useRef<Map<string, PortfolioItem[]>>(new Map());
  const discoverPageCursors = useRef<Map<string, DiscoverPageCursor>>(new Map());

  // Map a Supabase portfolio row to the local PortfolioItem shape
  const mapDbPortfolioItem = useCallback((item: PortfolioItemWithProvider): PortfolioItem => {
    const p = item.provider;
    return {
      id: item.id,
      image: { uri: item.image_url },
      caption: item.caption ?? '',
      // Falls back to the provider's own service_category rather than a
      // fixed literal — addPortfolioItem now stamps category on insert
      // (see databaseService.ts), but any legacy row still sitting at
      // category = NULL should read as whatever its provider's real
      // category is, not silently masquerade as Nails.
      category: (item.category?.toUpperCase() as ServiceCategory) ?? (p.service_category as unknown as ServiceCategory),
      aspectRatio: item.aspect_ratio ?? 0.8,
      aspectRatioIsFallback: item.aspect_ratio == null,
      providerId: p?.slug ?? item.provider_id,
      tags: item.tags ?? [],
      imageUri: item.image_url,
      providerName: p.display_name,
      providerSlug: p.slug,
      providerRating: p.rating,
      providerReviewCount: p.review_count,
      kind: 'portfolio',
      ...(item.price != null ? { price: `£${item.price}` } : {}),
      ...(p.logo_url ? { providerLogoUri: p.logo_url, providerLogoFraming: p.logo_framing ?? null } : {}),
    };
  }, []);

  // Map a service to one card PER photo in its carousel (not just the cover
  // shot) — each carries the same serviceId/price/provider so tapping any of
  // them books the same service. Ids carry a `__<imageIndex>` suffix so each
  // photo is independently favouritable and uniquely keyed; see the matching
  // strip-and-dedupe in getSavedPortfolioDetails.
  const mapDbServiceToCards = useCallback((s: DiscoverServiceWithProvider): PortfolioItem[] => {
    const images = [...s.service_images].sort((a, b) => a.sort_order - b.sort_order);
    const imageSources = images.map(img => ({ uri: img.url }));
    // Same order as imageSources — the detail modal sizes its carousel from
    // the whole set rather than from whichever photo was tapped. Same 0.8
    // fallback as the per-card ratio below, so a legacy null never lands as
    // NaN in the median.
    const imageAspectRatios = images.map(img => img.aspect_ratio ?? 0.8);
    // Same order again. 'cover' is the column default, so a provider who has
    // never touched the control still gets exactly today's behaviour.
    const imageFits = images.map(img =>
      img.fit === 'contain' ? ('contain' as const) : ('cover' as const),
    );
    const p = s.provider;
    return images.map((img, idx) => ({
      id: `service-${s.id}__${idx}`,
      image: { uri: img.url },
      images: imageSources,
      imageAspectRatios,
      imageFits,
      caption: s.description ?? '',
      serviceName: s.name,
      // This service's own category, not the provider's headline
      // (p.service_category) — a Makeup+Hair provider's Hair service must
      // read as Hair even though the provider's own headline is Makeup.
      category: s.service_category.toUpperCase() as ServiceCategory,
      // Real stored ratio where the upload measured one (see
      // service_images.aspect_ratio). Older rows predate that column and
      // come back null — those fall back to 0.8 for the first paint only,
      // then get corrected by useMeasuredAspectRatios measuring the file.
      aspectRatio: img.aspect_ratio ?? 0.8,
      aspectRatioIsFallback: img.aspect_ratio == null,
      providerId: p.slug,
      price: `£${s.price}`,
      providerName: p.display_name,
      providerSlug: p.slug,
      providerRating: p.rating,
      providerReviewCount: p.review_count,
      kind: 'service' as const,
      serviceId: s.id,
      ...(p.logo_url ? { providerLogoUri: p.logo_url, providerLogoFraming: p.logo_framing ?? null } : {}),
    }));
  }, []);

  // Load stores on mount
  useEffect(() => {
    loadSavedPortfolio();
  }, [loadSavedPortfolio]);

  // Filters
  const filters = useMemo(() => ['All', 'Hair', 'Nails', 'Makeup', 'Aesthetics', 'Brows', 'Lashes'], []);
  const filterTabs = useMemo(() => filters.map(f => ({ key: f, label: f })), [filters]);

  const filterMap: Record<string, ServiceCategory> = useMemo(() => ({
    Hair: 'HAIR',
    Nails: 'NAILS',
    Makeup: 'MUA',
    Aesthetics: 'AESTHETICS',
    Brows: 'BROWS',
    Lashes: 'LASHES',
  }), []);

  // Builds one filter's shuffled feed and stores it in discoverFeedCache —
  // shared by the normal fetch effect below and by pull-to-refresh, which is
  // the only caller that passes forceRefresh (bypassing/overwriting whatever
  // was cached for the current filter).
  const loadDiscoverFeed = useCallback(async (filter: string): Promise<PortfolioItem[]> => {
    const category = filter !== 'All' ? filterMap[filter] : undefined;
    const [portfolioData, serviceData] = await withTimeout(
      Promise.all([
        // Explore is a browse surface, including for providers viewing their
        // own public work. Do not hide a provider's images from this feed.
        getExplorePortfolioItems(category, DISCOVER_FIRST_PORTFOLIO_POOL),
        getDiscoverServices(category, DISCOVER_FIRST_SERVICE_POOL, undefined, { excludeOwnProvider: false }),
        // Read alongside the fetch, never after it: what this phone has
        // already shown, which mixExploreCards reads.
        loadExploreSeen(),
      ]),
      8_000,
      'Explore feed',
    );

    // Every getDiscover*/getPortfolioItems query is deterministically
    // ordered (created_at, rating, scraped_at — see databaseService.ts) so
    // the DB always returns rows in the same order. Each source is mixed
    // here (mixExploreCards) before interleaveDiscoverFeed puts the two types
    // together: one photo per provider per round, in a random provider order
    // each load, so every provider is on the first screen before anyone
    // repeats. A plain shuffle gave a provider with 33 photos about a fifth
    // of the top of the feed and one with two photos almost none of it.
    // spreadApart then breaks up anything the interleave clumps (see
    // EXPLORE_SPREAD).
    // Deduped across both sources before interleaving — the same photo
    // file can arrive from both (see dedupeByImageUri). Order matters:
    // portfolio cards are passed first so they win over a service photo
    // pointing at the same upload.
    const portfolioCards = mixExploreCards(portfolioData.map(mapDbPortfolioItem));
    const serviceCards = mixExploreCards(serviceData.flatMap(mapDbServiceToCards));
    const deduped = dedupeByImageUri([...portfolioCards, ...serviceCards]);
    const keep = new Set(deduped.map(c => c.id));
    const feed = spreadApart(
      interleaveDiscoverFeed(
        portfolioCards.filter(c => keep.has(c.id)),
        serviceCards.filter(c => keep.has(c.id)),
      ),
      EXPLORE_SPREAD,
    );
    discoverFeedCache.current.set(filter, feed);
    discoverPageCursors.current.set(filter, {
      portfolioOffset: portfolioData.length,
      serviceOffset: serviceData.length,
      hasMore:
        portfolioData.length === DISCOVER_FIRST_PORTFOLIO_POOL ||
        serviceData.length === DISCOVER_FIRST_SERVICE_POOL,
    });
    return feed;
  }, [filterMap, mapDbPortfolioItem, mapDbServiceToCards]);

  const loadNextDiscoverPage = useCallback(async (filter: string) => {
    const cursor = discoverPageCursors.current.get(filter);
    if (!cursor?.hasMore || discoverPageLoadingRef.current) return;

    const category = filter !== 'All' ? filterMap[filter] : undefined;
    discoverPageLoadingRef.current = true;
    setDiscoverMoreFailed(false);
    try {
      const [portfolioData, serviceData] = await withTimeout(
        Promise.all([
          getExplorePortfolioItems(
            category,
            DISCOVER_PAGE_PORTFOLIO_LIMIT,
            cursor.portfolioOffset,
          ),
          getDiscoverServices(
            category,
            DISCOVER_PAGE_SERVICE_LIMIT,
            undefined,
            { excludeOwnProvider: false },
            cursor.serviceOffset,
          ),
        ]),
        8_000,
        'More Explore results',
      );

      discoverPageCursors.current.set(filter, {
        portfolioOffset: cursor.portfolioOffset + portfolioData.length,
        serviceOffset: cursor.serviceOffset + serviceData.length,
        hasMore:
          portfolioData.length === DISCOVER_PAGE_PORTFOLIO_LIMIT ||
          serviceData.length === DISCOVER_PAGE_SERVICE_LIMIT,
      });

      setPortfolioItems(existing => {
        const knownUris = new Set(
          existing
            .map(card => (card.image as { uri?: string } | undefined)?.uri)
            .filter((uri): uri is string => Boolean(uri)),
        );
        // Shuffled and spread like the first page, and against the end of
        // what's already showing so the join doesn't clump either.
        const portfolioCards = mixExploreCards(portfolioData.map(mapDbPortfolioItem));
        const serviceCards = mixExploreCards(serviceData.flatMap(mapDbServiceToCards));
        const nextCards = spreadApart(
          interleaveDiscoverFeed(portfolioCards, serviceCards)
            .filter(card => {
              const uri = (card.image as { uri?: string } | undefined)?.uri;
              if (!uri || knownUris.has(uri)) return false;
              knownUris.add(uri);
              return true;
            }),
          EXPLORE_SPREAD,
          existing.slice(-EXPLORE_SPREAD_LOOKBACK),
        );
        const updated = [...existing, ...nextCards];
        discoverFeedCache.current.set(filter, updated);
        return updated;
      });
      // The user has already reached the end of the rendered window. Reveal
      // the first part of this newly-arrived page immediately instead of
      // requiring a second scroll gesture after the network response.
      setDiscoverVisibleCount(current => current + EXPLORE_BATCH_SIZE);
    } catch (error) {
      logger.warn('Failed to load more Explore results:', error);
      setDiscoverMoreFailed(true);
    } finally {
      discoverPageLoadingRef.current = false;
    }
  }, [filterMap, mapDbPortfolioItem, mapDbServiceToCards]);

  // Fetch the mixed discovery feed whenever the category filter changes —
  // but only if this filter hasn't been shuffled yet this session. Revisiting
  // a filter you've already seen (switching chips back and forth, or leaving
  // and returning to the tab) shows the same cached order instead of
  // reshuffling; only an explicit pull-to-refresh (handleRefreshDiscover
  // below) discards a filter's cache entry. Explore's search bar isn't a
  // live filter — tapping it opens SearchScreen instead — so there's no
  // text-query branch here.
  useEffect(() => {
    const cached = discoverFeedCache.current.get(selectedFilter);
    if (cached) {
      setPortfolioItems(cached);
      // Switching here mid-way through another filter's fetch cancels that
      // fetch, which skips its finally — so the skeleton is cleared here or
      // it would stay up over this filter's already-loaded feed.
      setPortfolioLoading(false);
      setDiscoverFailed(false);
      return;
    }

    let cancelled = false;
    setPortfolioLoading(true);
    setDiscoverFailed(false);

    loadDiscoverFeed(selectedFilter)
      .then(feed => {
        if (!cancelled) setPortfolioItems(feed);
      })
      .catch(error => {
        logger.warn('Failed to load Explore feed:', error);
        if (cancelled) return;
        setPortfolioItems([]);
        setDiscoverFailed(true);
      })
      .finally(() => {
        if (!cancelled) setPortfolioLoading(false);
      });

    return () => { cancelled = true; };
    // discoverRetryKey re-runs this for the "Try again" button; a failed
    // load is never cached, so the retry fetches afresh.
  }, [selectedFilter, loadDiscoverFeed, discoverRetryKey]);

  const loadDiscoverTotal = useCallback((filter: string) => {
    const category = filter !== 'All' ? filterMap[filter] : undefined;
    getDiscoverFeedTotal(category)
      .then(total => setDiscoverTotals(existing => ({ ...existing, [filter]: total })))
      .catch(error => logger.warn('Failed to count Explore results:', error));
  }, [filterMap]);

  useEffect(() => {
    if (discoverTotals[selectedFilter] === undefined) loadDiscoverTotal(selectedFilter);
  }, [selectedFilter, discoverTotals, loadDiscoverTotal]);

  // Other filters load on demand and remain cached for this screen session.
  // Eagerly prefetching every alternative cost 24 speculative database
  // requests and competed with images in the feed being viewed.

  // Pull-to-refresh is the only user action allowed to force a new shuffle
  // for the currently-selected filter — discards that filter's cache entry
  // and re-fetches, leaving every other filter's cached order untouched.
  const handleRefreshDiscover = useCallback(() => {
    // Pull-to-refresh asks for the latest, not the short read cache.
    forgetCachedReads();
    discoverFeedCache.current.delete(selectedFilter);
    discoverPageCursors.current.delete(selectedFilter);
    // A refresh replaces the feed rather than extending the current one.
    // Return to the lightweight initial window so a deeply-scrolled session
    // does not mount the same large card count against all-new image URLs.
    setDiscoverVisibleCount(INITIAL_EXPLORE_ITEMS);
    discoverLoadMoreAtRef.current = 0;
    setPortfolioRefreshing(true);
    loadDiscoverTotal(selectedFilter);
    loadDiscoverFeed(selectedFilter)
      .then(feed => {
        setPortfolioItems(feed);
        setDiscoverFailed(false);
      })
      .catch(error => {
        logger.warn('Failed to refresh Explore feed:', error);
        setPortfolioItems([]);
        setDiscoverFailed(true);
      })
      .finally(() => setPortfolioRefreshing(false));
  }, [selectedFilter, loadDiscoverFeed, loadDiscoverTotal]);

  // Fetch favourites whenever the tab is opened or the saved-ids list changes
  // (e.g. hearting/unhearting something while already on this tab).
  useEffect(() => {
    if (activeTab !== 'favourites') return;
    if (savedPortfolioIds.length === 0) {
      setFavouriteItems([]);
      setFavouritesHydrating(false);
      return;
    }

    let cancelled = false;
    const localSavedCards = portfolioItems.filter((card) =>
      savedPortfolioIds.includes(card.id),
    );
    // A card just hearted in Discover is already complete and visible. Put it
    // in Favourites now; the database fetch fills in older saves afterwards.
    // Saves already loaded stay too. This runs again every time the tab opens
    // and whenever the Discover feed changes, and dropping back to only the
    // looks that happen to be in Discover made an open collection briefly
    // claim it was empty.
    const keptCards = mergeSavedExploreCards(savedPortfolioIds, localSavedCards, favouriteItemsRef.current);
    setFavouriteItems(keptCards);
    setFavouritesLoading(keptCards.length === 0);
    setFavouritesHydrating(true);

    const load = async () => {
      try {
        const { portfolioItems: savedPortfolio, services } =
          await getSavedPortfolioDetails(savedPortfolioIds);
        if (cancelled) return;

        // getSavedPortfolioDetails returns each saved service's full row —
        // every photo in its carousel, not just the specific one(s) that
        // were actually saved — so the flat-mapped cards need filtering back
        // down to exactly the saved ids before they're shown as favourites.
        const savedIdSet = new Set(savedPortfolioIds);
        const hydratedCards = [
          ...savedPortfolio.map(mapDbPortfolioItem),
          ...services.flatMap(mapDbServiceToCards).filter(c => savedIdSet.has(c.id)),
        ];
        setFavouriteItems(
          mergeSavedExploreCards(savedPortfolioIds, localSavedCards, hydratedCards),
        );
      } catch (error) {
        // Logged, because a silent failure here once read as "Can't show
        // these looks right now" in every collection, with no trace why.
        logger.warn('Failed to load saved looks for Favourites:', error);
        // Retain current-session saves when the background hydration fails.
        // An empty state would falsely imply that a heart did not work.
        if (!cancelled) setFavouriteItems(keptCards);
      } finally {
        if (!cancelled) {
          setFavouritesLoading(false);
          setFavouritesHydrating(false);
        }
      }
    };
    load();
    return () => { cancelled = true; };
  }, [activeTab, savedPortfolioIds, portfolioItems, mapDbPortfolioItem, mapDbServiceToCards]);

  // Column width for masonry
  // Must match MasonryGrid's own column maths exactly — it lays the cards out,
  // this sizes what goes inside them.
  const columnWidth = useMemo(() => {
    const columns = masonryColumnsForWidth(screenWidth);
    return (screenWidth - spacing.lg * 2 - spacing.sm * (columns - 1)) / columns;
  }, [screenWidth]);

  const visiblePortfolioItems = useMemo(
    () => portfolioItems.slice(0, discoverVisibleCount),
    [portfolioItems, discoverVisibleCount],
  );
  // Remember what's been put on screen, so the next load or refresh leads
  // with photos this phone hasn't shown yet.
  useEffect(() => {
    if (portfolioLoading || visiblePortfolioItems.length === 0) return;
    recordExploreSeen(visiblePortfolioItems.map(exploreSeenKey));
  }, [visiblePortfolioItems, portfolioLoading]);
  // More looks exist below the last card: either already fetched and not yet
  // mounted, or another page on the server. Read off the cursor ref, which is
  // always written just before the setPortfolioItems that re-renders here.
  const discoverHasMore =
    discoverVisibleCount < portfolioItems.length ||
    (discoverPageCursors.current.get(selectedFilter)?.hasMore ?? false);
  // An open collection narrows Favourites to its looks, newest added first.
  const shownFavouriteItems = useMemo(() => {
    if (!openCollection) return favouriteItems;
    const byId = new Map(favouriteItems.map(card => [card.id, card]));
    return [...openCollection.itemIds]
      .reverse()
      .map(id => byId.get(id))
      .filter((card): card is PortfolioItem => card !== undefined);
  }, [favouriteItems, openCollection]);
  // While a collection's looks fly in, only the cards they land on are built.
  // Building the whole window at once (photos, gradients, fade-ins) in the
  // same frames made the flight stutter in a folder with lots of looks. The
  // masonry packs in order, so those first cards don't move when the rest
  // arrive.
  const favouritesWindow = flight ? Math.min(flight.count, favouritesVisibleCount) : favouritesVisibleCount;
  const visibleFavouriteItems = useMemo(
    () => shownFavouriteItems.slice(0, favouritesWindow),
    [shownFavouriteItems, favouritesWindow],
  );
  // Folders draw the saved photos themselves, so hand the store every photo
  // this screen has resolved.
  useEffect(() => {
    rememberPhotos(
      [...favouriteItems, ...portfolioItems].map(card => ({
        id: card.id,
        uri: (card.image as { uri?: string } | undefined)?.uri,
      })),
    );
  }, [favouriteItems, portfolioItems, rememberPhotos]);

  // Only measure visible cards whose ratio is a fallback. Upload-time ratios
  // are already trustworthy, and probing every offscreen URL on mount was
  // competing with the images needed for the first viewport.
  const measuredUris = useMemo(
    () =>
      (activeTab === 'discover' ? visiblePortfolioItems : visibleFavouriteItems)
        .filter(i => i.aspectRatioIsFallback)
        .map(i => (i.image as { uri?: string } | undefined)?.uri),
    [activeTab, visiblePortfolioItems, visibleFavouriteItems],
  );
  const { resolveRatio } = useMeasuredAspectRatios(measuredUris);

  // Masonry item height calculator. Goes through getMasonryItemHeight (not a
  // plain colWidth / aspectRatio) so the reserved slot the packer computes is
  // identical to what PortfolioCard actually renders at — see that helper's
  // comment for why they must never diverge. Both sides resolve the ratio the
  // same way: measured-if-known, declared otherwise.
  const getItemHeight = useCallback(
    (item: PortfolioItem, colWidth: number) => {
      const ratio = resolveRatio(
        (item.image as { uri?: string } | undefined)?.uri,
        item.aspectRatio,
      );
      return getMasonryItemHeight(item.id, ratio, colWidth);
    },
    [resolveRatio]
  );

  // Handlers
  const handleOpenSearch = useCallback(() => {
    // morph: true — this search bar is a real search-bar mockup (unlike
    // HomeScreen's plain icon button), so it should float-up-and-merge into
    // SearchScreen's own search bar the same way a Home "Choose Service"
    // pill tap does, instead of popping in at rest. The screen-level
    // transition itself is suppressed by the `animation: 'none'` static
    // option on ExploreNavigator's Search screen, not by a per-navigate
    // override (navigate() has no such 3rd argument).
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    navigation.navigate('Search', { morph: true });
  }, [navigation]);

  const prepareDetailItem = useCallback((item: PortfolioItem): PortfolioItem => {
    const uri = (item.image as { uri?: string } | undefined)?.uri;
    return {
      ...item,
      // The masonry grid has usually measured this image already. Carry that
      // result into the modal instead of reverting to the legacy 4:5 fallback
      // and making the sheet jump when the same file decodes a second time.
      aspectRatio: resolveRatio(uri, item.aspectRatio),
    };
  }, [resolveRatio]);

  const handleImagePress = useCallback((item: PortfolioItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedImage(prepareDetailItem(item));
    setIsDetailVisible(true);
  }, [prepareDetailItem]);

  const handleSelectSimilarItem = useCallback((item: PortfolioItem) => {
    setSelectedImage(prepareDetailItem(item));
  }, [prepareDetailItem]);

  const handleCloseDetail = useCallback(() => {
    // Deliberately does NOT clear selectedImage. ImageDetailModal returns
    // null without an item, so nulling it here tore the <Modal> out of the
    // tree the instant close was tapped — the dismissal animation never
    // completed and its onDismiss never fired, which is what silently ate
    // the "view profile" / "book now" navigation queued behind it. Hiding it
    // via `visible` lets the dismissal finish properly; the stale item is
    // never seen, and the next open overwrites it.
    setIsDetailVisible(false);
  }, []);

  const handleDiscoverScrollSettled = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      settleExplorePillTracking(event);
      updateBackToTop(event);
      if (!isNearGridEnd(event)) return;
      const now = Date.now();
      if (now - discoverLoadMoreAtRef.current < LOAD_MORE_COOLDOWN_MS) return;
      discoverLoadMoreAtRef.current = now;
      if (discoverVisibleCount >= portfolioItems.length) {
        void loadNextDiscoverPage(selectedFilter);
        return;
      }
      setDiscoverVisibleCount(current =>
        Math.min(portfolioItems.length, current + EXPLORE_BATCH_SIZE),
      );
    },
    [discoverVisibleCount, portfolioItems.length, loadNextDiscoverPage, selectedFilter, updateBackToTop],
  );

  const handleFavouritesScrollSettled = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      settleExplorePillTracking(event);
      updateBackToTop(event);
      if (favouritesVisibleCount >= shownFavouriteItems.length || !isNearGridEnd(event)) return;
      const now = Date.now();
      if (now - favouritesLoadMoreAtRef.current < LOAD_MORE_COOLDOWN_MS) return;
      favouritesLoadMoreAtRef.current = now;
      setFavouritesVisibleCount(current =>
        Math.min(shownFavouriteItems.length, current + EXPLORE_BATCH_SIZE),
      );
    },
    [shownFavouriteItems.length, favouritesVisibleCount, updateBackToTop],
  );

  const handleBackToTop = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const grid = activeTab === 'discover' ? discoverGridRef : favouritesGridRef;
    grid.current?.scrollToTop(true);
    setBackToTopActive(false);
  }, [activeTab]);

  const handleViewProfile = useCallback(
    (providerId: string, _providerName: string, _providerService: string, _providerLogo: any) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      prefetchProviderBySlug(providerId);
      navigation.navigate('ProviderProfile', {
        providerId,
        source: 'explore',
      });
    },
    [navigation]
  );

  // Was previously adding a fake placeholder cart item (£75, "1 hour",
  // service id 1 — not a real services row) before navigating away. Now it
  // just navigates, passing the real service id when this card is backed by
  // one (kind === 'service') — ProviderProfileScreen picks openServiceId up
  // on load and opens that exact service's booking modal automatically,
  // ready for date/time, instead of leaving a fake item sitting in the cart.
  const handleBookNow = useCallback(
    (providerId: string, _providerName: string, _providerService: string, _providerLogo: any, serviceId?: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      prefetchProviderBySlug(providerId);
      navigation.navigate('ProviderProfile', {
        providerId,
        source: 'explore',
        // Flags the intent, not just the target: a provider who taps Book Now
        // on their own card needs the can't-book-yourself toast on arrival
        // even when there's no serviceId to auto-open (or it fails to match),
        // otherwise they land on a silent profile and the tap looks broken.
        bookIntent: true,
        ...(serviceId ? { openServiceId: serviceId } : {}),
      });
    },
    [navigation]
  );

  // The one card the tour spotlights — see pickTourCardId for the rule.
  const tourCardId = useMemo(() => pickTourCardId(portfolioItems), [portfolioItems]);

  const finishTour = useCallback(() => {
    setShowTour(false);
  }, []);

  const tourSteps = useMemo<CoachMarkStep[]>(() => [
    {
      key: 'heart',
      title: tr('discover.explore.tour.heartTitle'),
      body: tr('discover.explore.tour.heartBody'),
      target: { ref: tourHeartRef },
      radius: 15,
      icon: 'heart',
    },
    {
      key: 'price',
      title: tr('discover.explore.tour.priceTitle'),
      body: tr('discover.explore.tour.priceBody'),
      target: { ref: tourPriceRef },
      radius: 10,
      icon: 'pricetag',
    },
    {
      key: 'favourites',
      title: tr('discover.explore.tour.favouritesTitle'),
      body: tr('discover.explore.tour.favouritesBody'),
      target: { ref: tourFavouritesRef },
      radius: 10,
      icon: 'sparkles',
    },
    {
      key: 'saved',
      title: tr('discover.explore.tour.savedTitle'),
      body: tr('discover.explore.tour.savedBody'),
      target: { ref: tourSavedRef },
      radius: 18,
      icon: 'bookmark',
    },
  ], []);

  // Which step keys this account still has coming; null until resolved.
  const [tourStepKeys, setTourStepKeys] = useState<string[] | null>(null);

  useEffect(() => {
    // Wait for a real feed: the grid's affordances are the whole point of
    // this tour, so there's nothing to spotlight until cards exist.
    if (tourCheckedRef.current || !user?.id || portfolioLoading || !tourCardId) return;
    tourCheckedRef.current = true;
    const userId = user.id;
    void (async () => {
      const decision = await resolveTourForUser(TOUR_KEYS.CLIENT_EXPLORE, tourSteps, userId);
      if (!decision.show) return;
      setTourStepKeys(decision.steps.map(step => step.key));
      // Recorded on SHOW, not on finish — see tourService.
      void recordTourSeen(TOUR_KEYS.CLIENT_EXPLORE, userId, decision.stampVersion);
      // Let the cards finish their staggered entrance (PortfolioCard fades
      // in with an index-based delay) before measuring where they landed.
      setTimeout(() => setShowTour(true), 700);
    })();
  }, [user?.id, portfolioLoading, tourCardId, tourSteps]);

  // Only the steps this account is actually owed; filtered from tourSteps so
  // the live element refs inside each step stay the ones this render measures.
  const visibleTourSteps = useMemo(
    () => (tourStepKeys ? tourSteps.filter(step => tourStepKeys.includes(step.key)) : []),
    [tourSteps, tourStepKeys],
  );

  // imageHeight is passed in rather than recomputed inside the card: the
  // packer's reserved slot and the card's rendered box must be the exact
  // same number (see masonryHeight.ts), and only this screen holds the
  // measured-ratio cache both sides need to agree on.
  // While a folder's looks are flying in, the cards they land on wait hidden.
  // Those cards skip their own fade-in: the flying look is their entrance.
  const flightCount = flight?.count ?? 0;
  // Cards whose fade-in has already played. The grid unmounts cards scrolled
  // far away and mounts them again on the way back; those come back as they
  // were, not fading in a second time.
  const enteredCardIdsRef = useRef(new Set<string>());
  const markCardEntered = useCallback((itemId: string) => {
    enteredCardIdsRef.current.add(itemId);
  }, []);
  const renderPortfolioCard = useCallback(
    (item: PortfolioItem, index: number) => {
      const imageHeight = getItemHeight(item, columnWidth);
      const card = (
        <PortfolioCard
          item={item}
          columnWidth={columnWidth}
          imageHeight={imageHeight}
          entrance={index >= flightCount && !enteredCardIdsRef.current.has(item.id)}
          onEntrance={markCardEntered}
          // Cards after the flown-in looks fade in one after another from
          // the moment those land, not after the usual per-position wait.
          {...(flownCountRef.current > 0
            ? { entranceDelayMs: Math.max(0, index - flownCountRef.current) * 60 }
            : {})}
          onPress={handleImagePress}
          index={index}
          offersCollections
          {...(item.id === tourCardId ? { heartRef: tourHeartRef, priceRef: tourPriceRef } : {})}
        />
      );
      return (
        <CollectionFlightTarget index={index} flight={flight} landHeight={imageHeight}>
          {card}
        </CollectionFlightTarget>
      );
    },
    [columnWidth, handleImagePress, getItemHeight, tourCardId, flight, flightCount, markCardEntered]
  );


  return (
    <ThemedBackground style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />

        {/* Sub-tab bar */}
        <SubTabBar activeTab={activeTab} onTabChange={setActiveTab} favouritesRef={tourFavouritesRef} />

        {/* ============ DISCOVER TAB ============ */}
        {activeTab === 'discover' && (
          <>
            {/* Search Bar — not a live filter; tapping it opens SearchScreen,
                same as "about to start typing" jumping straight there. */}
            <View style={[styles.searchContainer, { backgroundColor: P.bg }]}>
              <TouchableOpacity
                style={[styles.searchBar, { backgroundColor: P.card }]}
                activeOpacity={0.7}
                onPress={handleOpenSearch}
              >
                <TabIcon name="magnifying-glass" size={18} color={P.sub} />
                <Text style={[styles.searchInput, { color: P.sub }]} numberOfLines={1}>
                  {tr('discover.explore.searchPlaceholder')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                ref={tourSavedRef}
                style={styles.savedButton}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  navigation.navigate('BookmarkedProviders');
                }}
              >
                <TabIcon name="bookmark" size={20} color={P.text} />
              </TouchableOpacity>
            </View>

            {/* Filter Chips */}
            <Animated.View
              style={[
                styles.filterSection,
                { backgroundColor: P.bg, borderBottomColor: P.sep, opacity: filterFadeAnim, transform: [{ translateY: filterSlideAnim }] },
              ]}
            >
              <SlidingTabs
                tabs={filterTabs}
                activeKey={selectedFilter}
                onPress={(key) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setSelectedFilter(key);
                }}
                accentColor={P.accent}
                activeTextColor={P.onAccent}
                inactiveTextColor={P.sub}
                containerStyle={styles.filterScrollContent}
              />
            </Animated.View>

            {/* Masonry Grid */}
            {portfolioLoading ? (
              <SkeletonMasonryGrid />
            ) : (
              <MasonryGrid
                ref={discoverGridRef}
                data={visiblePortfolioItems}
                renderItem={renderPortfolioCard}
                getItemHeight={getItemHeight}
                keyExtractor={item => item.id}
                onScroll={exploreScrollHandler}
                subscribeToScrollOffset={subscribeExploreScrollOffset}
                onScrollEndDrag={handleDiscoverScrollSettled}
                onMomentumScrollEnd={handleDiscoverScrollSettled}
                refreshing={portfolioRefreshing}
                onRefresh={handleRefreshDiscover}
                ListFooterComponent={
                  discoverHasMore && !discoverMoreFailed ? (
                    <View style={styles.loadMoreFooter}>
                      <ActivityIndicator color={P.accent} />
                    </View>
                  ) : null
                }
                ListHeaderComponent={
                  <View style={styles.gridHeader}>
                    {/* Total only — never the pages loaded so far. A blank line
                        holds the header's height until the count arrives, so
                        the grid doesn't shift down when it does. */}
                    <Text style={[styles.gridCount, { color: P.sub }]}>
                      {discoverTotals[selectedFilter] !== undefined
                        ? trp('discover.explore.results', discoverTotals[selectedFilter] ?? 0)
                        : ' '}
                    </Text>
                  </View>
                }
                ListEmptyComponent={
                  discoverFailed ? (
                    <View style={styles.emptyContainer}>
                      <TabIcon name="magnifying-glass" size={48} color={P.sub} />
                      <Text style={[styles.emptyText, { color: P.text }]}>{tr('discover.explore.loadFailed')}</Text>
                      <Text style={[styles.emptySubtext, { color: P.sub }]}>
                        {tr('discover.explore.checkConnection')}
                      </Text>
                      <TouchableOpacity
                        style={[styles.retryButton, { backgroundColor: P.accent }]}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                          setDiscoverRetryKey(key => key + 1);
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.retryButtonText, { color: P.onAccent }]}>{tr('common.tryAgain')}</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.emptyContainer}>
                      <TabIcon name="magnifying-glass" size={48} color={P.sub} />
                      <Text style={[styles.emptyText, { color: P.text }]}>{tr('discover.explore.noLooks')}</Text>
                      <Text style={[styles.emptySubtext, { color: P.sub }]}>
                        {tr('discover.explore.noLooksSub')}
                      </Text>
                    </View>
                  )
                }
              />
            )}
          </>
        )}

        {/* ============ FAVOURITES TAB ============ */}
        {activeTab === 'favourites' && (
          favouritesLoading ? (
            <SkeletonMasonryGrid />
          ) : (
            <MasonryGrid
              ref={favouritesGridRef}
              data={visibleFavouriteItems}
              renderItem={renderPortfolioCard}
              getItemHeight={getItemHeight}
              keyExtractor={item => item.id}
              onScroll={exploreScrollHandler}
              subscribeToScrollOffset={subscribeExploreScrollOffset}
              onScrollEndDrag={handleFavouritesScrollSettled}
              onMomentumScrollEnd={handleFavouritesScrollSettled}
              ListHeaderComponent={
                openCollection ? (
                  <OpenCollectionHeader
                    collection={openCollection}
                    onBack={handleCloseCollection}
                    onEdit={() => handleEditCollection(openCollection)}
                  />
                ) : (
                  <View style={styles.gridHeader}>
                    {/* Bleeds past the grid's side padding so the row can
                        scroll edge to edge. */}
                    <View style={styles.collectionsBleed}>
                      <CollectionsRow
                        collections={collections}
                        onOpen={handleOpenCollection}
                        onEdit={handleEditCollection}
                        onNew={handleNewCollection}
                        inset={spacing.lg}
                      />
                    </View>
                    <Text style={[styles.gridCount, { color: P.sub }]}>
                      {favouriteItems.length} saved
                    </Text>
                  </View>
                )
              }
              ListEmptyComponent={
                openCollection && openCollection.itemIds.length > 0 && favouritesHydrating ? (
                  // Its looks are still on the way; it isn't empty.
                  <View style={styles.emptyContainer}>
                    <ActivityIndicator color={P.sub} />
                  </View>
                ) : openCollection && openCollection.itemIds.length > 0 ? (
                  // It has looks, but none could be shown (for example, their
                  // provider is no longer on CERVICED).
                  <View style={styles.emptyContainer}>
                    <TabIcon name="heart" size={48} color={P.sub} />
                    <Text style={[styles.emptyText, { color: P.text }]}>{tr('discover.explore.cantShow')}</Text>
                    <Text style={[styles.emptySubtext, { color: P.sub }]}>
                      {tr('discover.explore.checkBack')}
                    </Text>
                  </View>
                ) : openCollection ? (
                  <View style={styles.emptyContainer}>
                    <TabIcon name="heart" size={48} color={P.sub} />
                    <Text style={[styles.emptyText, { color: P.text }]}>{tr('discover.explore.collectionEmpty', { name: openCollection.name })}</Text>
                    <Text style={[styles.emptySubtext, { color: P.sub }]}>
                      {tr('discover.explore.collectionEmptySub')}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.emptyContainer}>
                    <TabIcon name="heart" size={48} color={P.sub} />
                    <Text style={[styles.emptyText, { color: P.text }]}>{tr('discover.explore.noFavourites')}</Text>
                    <Text style={[styles.emptySubtext, { color: P.sub }]}>
                      {tr('discover.explore.noFavouritesSub')}
                    </Text>
                  </View>
                )
              }
            />
          )
        )}
      </SafeAreaView>

      {/* Back to top */}
      <Animated.View
        pointerEvents={backToTopActive ? 'box-none' : 'none'}
        style={[
          styles.backToTopWrap,
          {
            bottom: FLOATING_TAB_BAR_CLEARANCE,
            opacity: backToTopOpacity,
            transform: [{ translateY: backToTopTranslateY }],
          },
        ]}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={tr('discover.explore.backToTop')}
          style={[styles.backToTopButton, { backgroundColor: P.card, borderColor: P.sep }]}
          onPress={handleBackToTop}
          activeOpacity={0.7}
          hitSlop={8}
        >
          <Ionicons name="arrow-up" size={18} color={P.text} />
        </TouchableOpacity>
      </Animated.View>

      {flight && (
        <CollectionOpenFlight key={flight.key} flight={flight} onDone={handleFlightDone} />
      )}

      {/* After a heart: offer to put the look in a collection. */}
      <CollectionOfferBar host="explore" bottom={FLOATING_TAB_BAR_CLEARANCE} />

      {/* Modals */}
      <AddToCollectionSheet host="explore" />
      <CollectionEditorSheet
        visible={collectionEditor !== null}
        collection={editingCollection}
        onClose={handleCloseEditor}
        onDeleted={handleCollectionDeleted}
      />
      <ImageDetailModal
        visible={isDetailVisible}
        item={selectedImage}
        onClose={handleCloseDetail}
        onViewProfile={handleViewProfile}
        onBookNow={handleBookNow}
        similarItems={portfolioItems}
        onSelectItem={handleSelectSimilarItem}
      />

      {/* First-visit walkthrough of the grid's own affordances. Rendered
          outside SafeAreaView so its scrim covers the full window. */}
      <CoachMarkTour visible={showTour && isFocused} steps={visibleTourSteps} onFinish={finishTour} />
    </ThemedBackground>
  );
});

ExploreScreen.displayName = 'ExploreScreen';
export default ExploreScreen;

// ============================================================================
// STYLES
// ============================================================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },

  savedButton: {
    padding: spacing.sm,
  },

  // Sub-tabs
  subTabBar: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.lg,
    // Sits directly under SafeAreaView's top edge, and the spacing scale is
    // tighter on Android (sm is 4 there against 7 on iOS), so the tabs read as
    // jammed against the status bar at sm. One step up on both platforms.
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    gap: spacing.lg,
  },
  subTab: {
    alignItems: 'center',
  },
  discoverLabel: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'BakbakOne-Regular',
  },
  subTabUnderline: {
    marginTop: 4,
    height: 2,
    width: '100%',
    borderRadius: 1,
  },
  // Search Bar
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: dimensions.card.smallBorderRadius,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: fonts.body.medium,
    fontFamily: 'Jura-VariableFont_wght',
  },

  // Filter Section
  filterSection: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  filterScrollContent: {
    paddingHorizontal: spacing.lg,
    gap: 6,
  },
  // Grid
  gridHeader: {
    paddingBottom: spacing.sm,
  },
  collectionsBleed: {
    marginHorizontal: -spacing.lg,
    marginBottom: spacing.xs,
  },
  gridCount: {
    fontSize: fonts.body.small,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
  },

  // Empty state
  loadMoreFooter: {
    paddingTop: spacing.md,
    alignItems: 'center',
  },
  backToTopWrap: {
    position: 'absolute',
    right: spacing.lg,
  },
  backToTopButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: fonts.title.small,
    fontWeight: '600',
    fontFamily: 'BakbakOne-Regular',
    marginTop: spacing.lg,
  },
  emptySubtext: {
    fontSize: fonts.body.medium,
    fontFamily: 'Jura-VariableFont_wght',
    marginTop: spacing.sm,
  },
  retryButton: {
    marginTop: spacing.lg,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryButtonText: {
    fontSize: fonts.body.medium,
    fontWeight: '600',
  },

});
