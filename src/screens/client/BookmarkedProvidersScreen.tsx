import React, { useState, useCallback, useLayoutEffect, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  type ListRenderItem,
  TouchableOpacity,
  Platform,
  Animated,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { StackNavigationProp } from '@react-navigation/stack';
import { useFocusEffect } from '@react-navigation/native';
import { HomeStackParamList } from '../../navigation/types';
import { useBooking, BookingStatus } from '../../contexts/BookingContext';
import { useBookmarkStore } from '../../stores/useBookmarkStore';
import { peekLastShown, rememberLastShown } from '../../stores/lastShown';
import { useAuth } from '../../contexts/AuthContext';
import { getBookmarkedProviders, getBookmarkedListings, removeBookmark as dbRemoveBookmark, getProviderIdsWithActivePromotions, type DirectoryListingRow } from '../../services/databaseService';
import type { PublicProviderSummary } from '../../types/database';
import Icon from '../../components/IconLibrary';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/theme';
import { ThemedBackground } from '../../components/ThemedBackground';
import SlidingTabs from '../../components/SlidingTabs';
import { masonryColumnsForWidth } from '../../features/explore/MasonryGrid';
import { logger } from '../../utils/logger';
import { toUserMessage } from '../../utils/userFacingError';
import { tr, useTranslation } from '../../i18n';


type ServiceType = 'ALL' | 'HAIR' | 'NAILS' | 'MUA' | 'LASHES' | 'AESTHETICS' | 'BROWS';
const SERVICE_TABS: { key: ServiceType; label: string }[] =
  (['ALL', 'HAIR', 'NAILS', 'MUA', 'LASHES', 'AESTHETICS', 'BROWS'] as ServiceType[])
    .map(s => ({ key: s, label: s }));
type BookmarkedProvidersScreenNavigationProp = StackNavigationProp<HomeStackParamList, 'BookmarkedProviders'>;

interface Props {
  navigation: BookmarkedProvidersScreenNavigationProp;
}

interface Provider {
  id: string;   // UUID — for bookmark remove operations
  slug: string; // slug — for navigation to ProviderProfile
  name: string;
  service: string;
  logo: any;
  location: string;
  rating: number;
  /** A "Not on CERVICED yet" listing: no rating, opens its listing page. */
  isListing?: boolean;
}

function mapDbProvider(p: PublicProviderSummary): Provider {
  return {
    id: p.id,
    slug: p.slug,
    name: p.display_name,
    service: p.service_category,
    logo: p.logo_url ? { uri: p.logo_url } : null,
    location: p.location_text ?? '',
    rating: p.rating,
  };
}

function mapListing(row: DirectoryListingRow): Provider {
  return {
    id: row.id,
    slug: row.id,
    name: row.display_name,
    service: row.service_category,
    logo: row.logo_url ? { uri: row.logo_url } : null,
    location: row.location_text ?? '',
    rating: 0,
    isListing: true,
  };
}

// ── Skeleton (mirrors the 2-col gallery grid) ─────────────────────────────────
function SkeletonProviderCard() {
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
  return (
    <View style={skeletonStyles.card}>
      <Animated.View style={[skeletonStyles.image, { backgroundColor: base, opacity }]} />
      <Animated.View style={[skeletonStyles.line, { width: '70%', backgroundColor: base, opacity }]} />
      <Animated.View style={[skeletonStyles.line, { width: '45%', backgroundColor: base, opacity, marginTop: 6 }]} />
    </View>
  );
}

const skeletonStyles = StyleSheet.create({
  card: { width: '48%', marginBottom: 20 },
  image: { width: '100%', aspectRatio: 0.8, borderRadius: 18, marginBottom: 10 },
  line: { height: 10, borderRadius: 5 },
});

/** What lastShown keeps for this screen. */
interface SavedProvidersShown {
  providers: Provider[];
  offerIds: string[];
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function BookmarkedProvidersScreen({ navigation }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { theme, palette: P } = useTheme();
  const insets = useSafeAreaInsets();


  const { removeBookmark, loadBookmarks } = useBookmarkStore();
  const { bookings } = useBooking();
  const { user } = useAuth();
  const userId = user?.id;
  // What this list showed last time it was open, so it opens on that instead
  // of a loader; the fresh read below still runs and replaces it.
  const [seed] = useState(() => peekLastShown<SavedProvidersShown>('savedProviders', userId));
  const [loading, setLoading] = useState(!seed);
  const [selectedService, setSelectedService] = useState<ServiceType>('ALL');
  const [savedProviders, setSavedProviders] = useState<Provider[]>(seed?.providers ?? []);
  const [providerIdsWithOffers, setProviderIdsWithOffers] = useState<Set<string>>(() => new Set(seed?.offerIds ?? []));
  // Why the last read failed, in plain words, or null. A failed read keeps
  // whatever is on screen (still the latest we know) and says it may be out
  // of date; with nothing on screen it takes the empty state's place, so "no
  // saved providers" never stands in for "we couldn't check".
  const [loadError, setLoadError] = useState<string | null>(null);

  // Remembered whenever it changes, removals included, so the next open
  // never shows a provider this one just took off.
  useEffect(() => {
    if (loading) return;
    rememberLastShown<SavedProvidersShown>('savedProviders', userId, {
      providers: savedProviders,
      offerIds: [...providerIdsWithOffers],
    });
  }, [loading, providerIdsWithOffers, savedProviders, userId]);

  // Category-pill (service tabs) entrance — matches the fade+slide-up every
  // other card/pill row in the app already does on mount.
  const tabsFadeAnim = useRef(new Animated.Value(0)).current;
  const tabsSlideAnim = useRef(new Animated.Value(12)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(tabsFadeAnim, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(tabsSlideAnim, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // How many completed appointments the client has had with each provider —
  // powers the "X appointments" badge on the card.
  const appointmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of bookings) {
      if (b.status !== BookingStatus.COMPLETED || !b.providerId) continue;
      counts[b.providerId] = (counts[b.providerId] ?? 0) + 1;
    }
    return counts;
  }, [bookings]);

  const filteredProviders = useMemo(
    () => selectedService === 'ALL'
      ? savedProviders
      : savedProviders.filter(p => p.service === selectedService),
    [savedProviders, selectedService],
  );

  const handleServicePress = useCallback((service: ServiceType) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedService(service);
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      headerTransparent: true,
      headerTitleAlign: 'center',
      headerTitle: () => (
        // pointerEvents="none" is load-bearing, not decoration. A function
        // headerTitle is mounted into the iOS navigation bar's titleView,
        // whose container is laid out across the bar rather than shrink-
        // wrapped to this row — so an interactive title sits on top of the
        // back chevron and silently eats its taps, which is exactly how this
        // screen ended up with a back button that drew fine and did nothing.
        // A title is never interactive, so it should never take touches.
        <View style={styles.headerTitleRow} pointerEvents="none">
          <Text style={[styles.screenTitle, { color: P.text }]}>{tr('discover.saved.title')}</Text>
          {savedProviders.length > 0 && (
            <View style={[styles.countBadge, { backgroundColor: P.surface, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
              <Text style={[styles.countBadgeText, { color: P.sub }]}>{savedProviders.length}</Text>
            </View>
          )}
        </View>
      ),
      // The system back control, deliberately — it carries the platform
      // chevron, the back-swipe affordance and the long-press history menu,
      // none of which a hand-drawn TouchableOpacity reproduces. The reason it
      // used to do nothing was the titleView above swallowing its taps, which
      // pointerEvents="none" fixes at the source; replacing the button was
      // treating the symptom.
      headerBackButtonDisplayMode: 'minimal',
      headerTintColor: P.text,
      headerStyle: { backgroundColor: 'transparent' },
      // No headerBackground: `() => null` still counts as "a custom header
      // background" to native-stack, which then renders an empty absolutely
      // positioned View over the top of the screen for no reason. Leaving it
      // unset with headerTransparent already gives a transparent bar.
    });
  }, [navigation, P, savedProviders.length]);

  // Coming back to this list (from a provider's page, say) keeps what's on
  // screen and refreshes it quietly; only a list with nothing to show yet
  // starts on the loader.
  const loadSaved = useCallback(async () => {
    try {
      const [, supabaseData, listingData] = await Promise.all([
        loadBookmarks(),
        getBookmarkedProviders(),
        // A listing failing to load shouldn't take the live ones with it.
        getBookmarkedListings().catch(error => {
          logger.warn('Failed to load bookmarked listings:', error);
          return [] as DirectoryListingRow[];
        }),
      ]);
      setSavedProviders([...supabaseData.map(mapDbProvider), ...listingData.map(mapListing)]);
      setLoadError(null);
      setLoading(false);
      void getProviderIdsWithActivePromotions()
        .then(ids => setProviderIdsWithOffers(new Set(ids)))
        .catch(() => {});
    } catch (error) {
      setLoadError(toUserMessage(error, tr('discover.saved.loadFailed'), '[YourProviders] load saved providers failed'));
    } finally {
      setLoading(false);
    }
  }, [loadBookmarks]);

  useFocusEffect(
    useCallback(() => {
      void loadSaved();
    }, [loadSaved])
  );

  const handleRemoveBookmark = useCallback(async (provider: Provider) => {
    try {
      await dbRemoveBookmark(provider.id).catch(() => {});
      setSavedProviders(prev => prev.filter(p => p.id !== provider.id));
      await removeBookmark(provider.id);
    } catch (error) {
      logger.error('Failed to remove bookmark:', error);
    }
  }, [removeBookmark]);

  const handleViewProfile = useCallback((provider: Provider) => {
    // A listing opens its listing page by id, as Search's listing cards do.
    navigation.navigate('ProviderProfile', { providerId: provider.isListing ? provider.id : provider.slug });
  }, [navigation]);

  // Two columns on a phone, more as the screen widens (an iPad, or one turned
  // sideways), so the cards stay card-sized instead of growing to fill two.
  const { width: windowWidth } = useWindowDimensions();
  const gridColumns = masonryColumnsForWidth(windowWidth);
  const gridCardWidth = (windowWidth - GRID_SIDE_PADDING * 2 - GRID_GAP * (gridColumns - 1)) / gridColumns;

  const renderProviderCard: ListRenderItem<Provider> = useCallback(({ item, index }) => (
    <BookmarkGridCard
      provider={item}
      index={index}
      hasOffer={providerIdsWithOffers.has(item.id)}
      appointmentCount={appointmentCounts[item.id] ?? 0}
      P={P}
      onPress={handleViewProfile}
      onRemove={handleRemoveBookmark}
      cardWidth={gridCardWidth}
    />
  ), [P, appointmentCounts, gridCardWidth, handleRemoveBookmark, handleViewProfile, providerIdsWithOffers]);

  const renderEmptyState = useCallback(() => (loadError && savedProviders.length === 0 ? (
    <View style={styles.emptyState}>
      <View style={[styles.emptyCard, { backgroundColor: P.card, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
        <View style={[styles.emptyIconCircle, { backgroundColor: P.surface }]}>
          <Icon name="bookmark" size={26} color={P.accentText} />
        </View>
        <Text style={[styles.emptyTitle, { color: P.text }]}>{tr('discover.saved.loadErrorTitle')}</Text>
        <Text style={[styles.emptySubtitle, { color: P.sub }]}>{loadError}</Text>
        <TouchableOpacity
          style={[styles.exploreButton, { backgroundColor: P.accent }]}
          onPress={() => { void loadSaved(); }}
          activeOpacity={0.8}
        >
          <Text style={[styles.exploreButtonText, { color: P.onAccent }]}>{tr('common.tryAgain')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  ) : (
    <View style={styles.emptyState}>
      <View style={[styles.emptyCard, { backgroundColor: P.card, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
        <View style={[styles.emptyIconCircle, { backgroundColor: P.surface }]}>
          <Icon name="bookmark" size={26} color={P.accentText} />
        </View>
        <Text style={[styles.emptyTitle, { color: P.text }]}>
          {savedProviders.length === 0 ? tr('discover.saved.emptyTitle') : tr('discover.saved.emptyFiltered', { service: selectedService })}
        </Text>
        <Text style={[styles.emptySubtitle, { color: P.sub }]}>
          {savedProviders.length === 0
            ? tr('discover.saved.emptySub')
            : tr('discover.saved.emptyFilteredSub', { service: selectedService.toLowerCase() })}
        </Text>
        {savedProviders.length === 0 ? (
          <TouchableOpacity
            style={[styles.exploreButton, { backgroundColor: P.accent }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
          >
            <Text style={[styles.exploreButtonText, { color: P.onAccent }]}>{tr('discover.saved.explore')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  )), [P, savedProviders.length, navigation, selectedService, loadError, loadSaved]);

  if (loading) {
    return (
      <ThemedBackground>
        <FocusAwareStatusBar barStyle={theme.statusBar} />
        <SafeAreaView style={styles.container}>
          <View style={[styles.gridRow, { paddingTop: insets.top + 48, paddingHorizontal: 16 }]}>
            {[1, 2, 3, 4, 5, 6].map(k => (
              <SkeletonProviderCard key={k} />
            ))}
          </View>
        </SafeAreaView>
      </ThemedBackground>
    );
  }

  return (
    <ThemedBackground>
      <FocusAwareStatusBar barStyle={theme.statusBar} />
      <SafeAreaView style={styles.container} edges={['bottom']}>

        {/* ── Header (tabs only — title now lives in the nav bar) ── */}
        <Animated.View
          style={[
            styles.screenHeader,
            { paddingTop: insets.top + 64, borderBottomColor: P.sep, borderBottomWidth: StyleSheet.hairlineWidth },
            { opacity: tabsFadeAnim, transform: [{ translateY: tabsSlideAnim }] },
          ]}
        >
          {savedProviders.length > 0 && (
            <SlidingTabs
              tabs={SERVICE_TABS}
              activeKey={selectedService}
              onPress={handleServicePress}
              accentColor={P.accent}
              activeTextColor={P.onAccent}
              inactiveTextColor={P.sub}
              containerStyle={styles.tabsContent}
            />
          )}
        </Animated.View>

        {/* ── Gallery grid ── */}
        <FlatList
          style={styles.scrollContainer}
          data={filteredProviders}
          renderItem={renderProviderCard}
          keyExtractor={provider => provider.id}
          // FlatList can't change numColumns while mounted, so a new count
          // (rotating an iPad) remounts it under a new key.
          key={`grid-${gridColumns}`}
          numColumns={gridColumns}
          columnWrapperStyle={styles.gridColumnWrapper}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          removeClippedSubviews={Platform.OS === 'android'}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          updateCellsBatchingPeriod={50}
          ListEmptyComponent={renderEmptyState}
          ListHeaderComponent={loadError && savedProviders.length > 0 ? (
            <View style={[styles.errorBanner, { backgroundColor: P.card, borderColor: P.border }]}>
              <Text style={[styles.errorBannerText, { color: P.text }]}>
                {loadError} {tr('discover.saved.outOfDate')}
              </Text>
              <TouchableOpacity onPress={() => { void loadSaved(); }} activeOpacity={0.7}>
                <Text style={[styles.errorRetry, { color: P.accentText }]}>{tr('common.retry')}</Text>
              </TouchableOpacity>
            </View>
          ) : undefined}
        />
      </SafeAreaView>
    </ThemedBackground>
  );
}

// ── Gallery card — photo-forward, matches the app's portfolio-card language ──
interface BookmarkGridCardProps {
  provider: Provider;
  index: number;
  hasOffer: boolean;
  appointmentCount: number;
  P: AppTheme;
  onPress: (provider: Provider) => void;
  onRemove: (provider: Provider) => void;
  /** Sized by the screen from its column count, so cards fill the row evenly. */
  cardWidth: number;
}

const BookmarkGridCard = React.memo(function BookmarkGridCard({ provider, index, hasOffer, appointmentCount, P, onPress, onRemove, cardWidth }: BookmarkGridCardProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    const delay = (index % 10) * 90;
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 560, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 560, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, index, slideAnim]);

  return (
    <Animated.View style={[styles.gridCard, { width: cardWidth, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
      <TouchableOpacity
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress(provider);
        }}
        activeOpacity={0.88}
      >
        <View style={styles.imageWrap}>
          {provider.logo ? (
            <Image source={provider.logo} style={styles.image} contentFit="cover" />
          ) : (
            <View style={[styles.imagePlaceholder, { backgroundColor: P.surface }]}>
              <Text style={[styles.imagePlaceholderInitial, { color: P.sub }]}>
                {provider.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}

          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.05)', 'rgba(0,0,0,0.75)']}
            style={styles.imageGradient}
            pointerEvents="none"
          />

          {/* Floating top row */}
          <View style={styles.topRow}>
            <View style={styles.topLeftChips}>
              {provider.isListing ? (
                <View style={styles.ratingChip}>
                  <Text style={styles.ratingChipText} numberOfLines={1}>{tr('discover.notOnCerviced')}</Text>
                </View>
              ) : (
                <View style={styles.ratingChip}>
                  <Icon name="star" size={9} color="#FFC94D" />
                  <Text style={styles.ratingChipText}>{provider.rating}</Text>
                </View>
              )}
              {hasOffer && (
                <View style={[styles.offerChip, { backgroundColor: P.accent }]}>
                  <Text style={[styles.offerChipText, { color: P.onAccent }]}>{tr('discover.offers.offerBadge')}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              style={styles.bookmarkFloating}
              onPress={(e) => {
                e.stopPropagation();
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onRemove(provider);
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
            >
              <Icon name="bookmark" size={14} color={P.accent} />
            </TouchableOpacity>
          </View>

          {/* Name + service overlay on the gradient */}
          <View style={styles.imageOverlayInfo}>
            <Text style={styles.overlayName} numberOfLines={1}>{provider.name}</Text>
            <View style={styles.overlayServiceChip}>
              <Text style={styles.overlayServiceText}>{provider.service}</Text>
            </View>
          </View>
        </View>

        {(provider.location || appointmentCount > 0) && (
          <View style={styles.metaCaptionRow}>
            {provider.location ? (
              <Text style={[styles.locationCaption, { color: P.text }]} numberOfLines={1}>
                {provider.location}
              </Text>
            ) : null}

            {appointmentCount > 0 && (
              <View style={[styles.visitsChip, { backgroundColor: P.surface, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
                <Text style={[styles.visitsChipText, { color: P.text }]}>
                  {appointmentCount} {appointmentCount === 1 ? 'appointment' : 'appointments'}
                </Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
});

/** Space between grid cards, and either side of the grid. */
const GRID_GAP = 12;
const GRID_SIDE_PADDING = 16;

const styles = StyleSheet.create({
  container: { flex: 1 },

  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  screenTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  countBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    fontWeight: '700',
  },

  screenHeader: {
    paddingBottom: 12,
    paddingHorizontal: 16,
  },
  tabsContent: {
    paddingRight: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scrollContainer: { flex: 1 },
  scrollContent: {
    paddingTop: 16,
    paddingHorizontal: GRID_SIDE_PADDING,
    paddingBottom: Platform.OS === 'android' ? 120 : 140,
  },

  // ── Gallery grid ──
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridColumnWrapper: {
    columnGap: GRID_GAP,
  },
  gridCard: {
    marginBottom: 20,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: 18,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderInitial: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 30,
  },
  imageGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '60%',
  },

  topRow: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  topLeftChips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  ratingChipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  offerChip: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  offerChipText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 8,
    letterSpacing: 0.4,
    color: '#FFFFFF',
  },
  bookmarkFloating: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
  },

  imageOverlayInfo: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
  },
  overlayName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 5,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  overlayServiceChip: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  overlayServiceText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 8.5,
    letterSpacing: 0.3,
    color: '#FFFFFF',
  },

  metaCaptionRow: {
    marginTop: 8,
    gap: 6,
  },
  locationCaption: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
  },
  visitsChip: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  visitsChipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10.5,
    fontWeight: '700',
  },

  // Over the grid when a refresh fails but the last list is still shown.
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  errorBannerText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, flex: 1, lineHeight: 17 },
  errorRetry: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyCard: {
    width: '100%',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 19,
    opacity: 0.7,
  },
  exploreButton: {
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  exploreButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: '#fff',
    fontWeight: '700',
  },
});
