// Info & Reg's Preview: the provider's real page (the same hero, sheet and
// price list clients see, from features/providers/page), drawn from what's
// on the form right now. It used to be a separate copy of the page
// (ProfileStylePreview's full mode, and a hand-drawn Classic for link-only)
// that drifted whenever the page changed.
//
// The back chevron and PREVIEW badge sit where the client page's header
// does, and the top starts under them as it does there.

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
  findNodeHandle,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { heroPhotoPickLimit } from '../../constants/pageStyles';
import { BACKGROUND_PHOTO_BLUR_RADIUS, isDarkColor, parseThemeKey } from '../../constants/providerThemes';
import type { ProviderRegistrationData } from '../../services/providerRegistrationService';
import type { DbPortfolioItem } from '../../types/database';
import { tr, useTranslation } from '../../i18n';
import ProfileHeroBackdrop, { BarePageFinish, finishDrawsOverPage, ProfileHeroFrontMotion, ProfileHeroPageMotion } from '../providers/ProfileHeroBackdrop';
import { heroPhotoFramesOf } from '../providers/HeroPhoto';
import { heroPhotosForPage } from '../providers/heroPhotos';
import { additionalInfoGroups, goodToKnowText, howToGetThere } from '../providers/additionalInfo';
import { policyImageEdges, policyImageUrls } from '../providers/policyImages';
import { usePolicyEdgeColours } from '../providers/PolicyPages';
import { revealIfScrolledPast } from '../providers/ExpandableAboutText';
import { VeilBackdrop } from '../providers/heroes/SheerHero';
import { HazeBackdrop } from '../providers/heroes/HazeHero';
import { VelvetCurtain } from '../providers/heroes/VelvetHero';
import { SpotlightSatin } from '../providers/heroes/SpotlightHero';
import { BarePageWash } from '../providers/page/BarePageWash';
import { ProviderPageHero } from '../providers/page/ProviderPageHero';
import { ProviderPageServices } from '../providers/page/ProviderPageServices';
import { ProviderPageSheet } from '../providers/page/ProviderPageSheet';
import { buildProviderPagePalette } from '../providers/page/providerPagePalette';
import { pageJumpTargets, wantsSectionLinks } from '../providers/page/jumpTargets';
import { resolveBlockOrder } from '../providers/page/sectionOrder';
import { useSheetTop } from '../providers/page/useSheetTop';
import { profileDataFromDraft } from './draftPageData';

/** The client page's header height under the status bar (ProviderProfileScreen). */
const NAV_BAR_HEIGHT = Platform.OS === 'ios' ? 44 : 56;
/** As on the client page: the inline list shows six, then "Show all". */
const SERVICES_COLLAPSED_LIMIT = 6;
/** Where the client page's header takes the page colour behind it. */
const SCROLLED_AT = 100;
const noop = () => {};

export interface InfoRegPagePreviewProps {
  providerData: ProviderRegistrationData;
  isLinkOnly: boolean;
  specialities: readonly string[];
  /** Their work photos, the photos for the top only, and venue shots. */
  portfolio: DbPortfolioItem[];
  topOnlyPhotos: DbPortfolioItem[];
  venuePhotos: DbPortfolioItem[];
  onClose: () => void;
}

export function InfoRegPagePreview({
  providerData,
  isLinkOnly,
  specialities,
  portfolio,
  topOnlyPhotos,
  venuePhotos,
  onClose,
}: InfoRegPagePreviewProps) {
  useTranslation();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  // A Modal can report no top inset; fall back to the status bar's height.
  const safeTop = insets.top > 0 ? insets.top : Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 44;
  const headerBottom = safeTop + NAV_BAR_HEIGHT;

  const provider = useMemo(
    () => profileDataFromDraft(providerData, { isLinkOnly, specialities }),
    [providerData, isLinkOnly, specialities],
  );
  const palette = useMemo(() => buildProviderPagePalette(provider), [provider]);
  const { pageStyle, baseTheme, OP, adaptiveAccentColor, veilTheme, heroIsDark, heroText, pageInk } = palette;
  const theme = parseThemeKey(provider.profileTheme);
  const heroColours = provider.hasCustomGradient ? provider.gradient : [baseTheme.hero, baseTheme.bg];

  const heroItems = useMemo(
    () => heroPhotosForPage([...topOnlyPhotos, ...portfolio], heroPhotoPickLimit(pageStyle), theme.topPhotos),
    [topOnlyPhotos, portfolio, pageStyle, theme.topPhotos],
  );
  const heroPhotoUris = useMemo(() => heroItems.map(item => item.image_url), [heroItems]);
  const heroPhotoCaptions = useMemo(() => heroItems.map(item => item.caption ?? ''), [heroItems]);
  const heroPhotoFrames = useMemo(() => heroPhotoFramesOf(heroItems), [heroItems]);

  // The menu: the type switch, then the category tabs within the type.
  const [selectedServiceType, setSelectedServiceType] = useState(provider.serviceTypes[0] ?? '');
  const shownType = provider.categoriesByType[selectedServiceType] ? selectedServiceType : provider.serviceTypes[0] ?? '';
  const categoriesForType = provider.categoriesByType[shownType] ?? provider.categories;
  const categoryNames = useMemo(() => Object.keys(categoriesForType), [categoriesForType]);
  const [selectedCategory, setSelectedCategory] = useState(categoryNames[0] ?? '');
  const shownCategory = categoriesForType[selectedCategory] ? selectedCategory : categoryNames[0] ?? '';
  const categoryServices = categoriesForType[shownCategory] ?? [];
  // The client page opens the whole category in a sheet; here it opens in place.
  const [showAll, setShowAll] = useState(false);
  const pickCategory = useCallback((category: string) => {
    setSelectedCategory(category);
    setShowAll(false);
  }, []);
  const [listWidth, setListWidth] = useState(0);
  const [expanded, setExpanded] = useState<Set<string | number>>(() => new Set());
  const toggleExpanded = useCallback((id: string | number) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  const serviceCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [type, byCategory] of Object.entries(provider.categoriesByType)) {
      counts[type] = Object.values(byCategory).reduce((total, list) => total + list.length, 0);
    }
    return counts;
  }, [provider.categoriesByType]);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollYRef = useRef(0);
  const [scrolled, setScrolled] = useState(false);
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = event.nativeEvent.contentOffset.y;
    const past = scrollYRef.current > SCROLLED_AT;
    setScrolled(prev => (prev === past ? prev : past));
  }, []);
  const scrollToSection = useCallback((target: ViewInstance | null) => {
    const scrollNode = scrollRef.current;
    const scrollHandle = scrollNode ? findNodeHandle(scrollNode) : null;
    const targetHandle = target ? findNodeHandle(target) : null;
    if (!scrollNode || !scrollHandle || !targetHandle) return;
    UIManager.measureLayout(targetHandle, scrollHandle, noop, (_x: number, y: number) => {
      scrollNode.scrollTo({ y: Math.max(y - 90, 0), animated: true });
    });
  }, []);

  const aboutCardRef = useRef<ViewInstance>(null);
  const policiesSectionRef = useRef<ViewInstance>(null);
  const servicesSectionRef = useRef<ViewInstance>(null);
  const reviewsSectionRef = useRef<ViewInstance>(null);
  const policyPagesRef = useRef<ViewInstance>(null);
  const handleAboutCollapse = useCallback(() => {
    revealIfScrolledPast({
      scroll: scrollRef.current,
      target: aboutCardRef.current,
      scrollY: scrollYRef.current,
      topInset: headerBottom,
    });
  }, [headerBottom]);
  const jumpToServices = useCallback(() => scrollToSection(servicesSectionRef.current), [scrollToSection]);

  const policyPages = useMemo(() => policyImageUrls(provider.bookingPolicies), [provider.bookingPolicies]);
  const savedPolicyEdges = useMemo(() => policyImageEdges(provider.bookingPolicies), [provider.bookingPolicies]);
  const policyEdges = usePolicyEdgeColours(policyPages, savedPolicyEdges);
  const jumpTargets = useMemo(
    () => pageJumpTargets(provider, wantsSectionLinks(pageStyle), policyPages.length, {
      about: aboutCardRef,
      services: servicesSectionRef,
      policies: policiesSectionRef,
      policyPages: policyPagesRef,
      reviews: reviewsSectionRef,
    }, provider.sectionOrder ? resolveBlockOrder(provider.sectionOrder, pageStyle) : null),
    [provider, pageStyle, policyPages.length],
  );
  const additionalInfo = useMemo(() => ({
    groups: additionalInfoGroups(provider, { key: pageStyle.key, hero: pageStyle.hero }),
    goodToKnow: goodToKnowText(provider),
    directions: howToGetThere(provider),
  }), [provider, pageStyle.key, pageStyle.hero]);
  // A salon or studio on "Always visible" shows its full address in Contact,
  // as the database releases it to anyone signed in. Everyone else, the area.
  const publicAddress = providerData.addressReleasePolicy === 'always'
    && (providerData.businessType === 'salon' || providerData.businessType === 'studio')
    ? providerData.fullAddress.trim()
    : '';
  const contactDetails = useMemo(() => ({
    location: publicAddress || provider.location,
    locationMapUrl: null,
    phone: provider.phone,
    whatsapp: provider.whatsapp,
    email: provider.email,
    instagram: provider.instagram,
    website: provider.website,
    tiktok: provider.tiktok,
  }), [publicAddress, provider]);

  const [sheetTop, onSheetTop] = useSheetTop();

  const renderServices = () => (
    <ProviderPageServices
      provider={provider}
      palette={palette}
      services={showAll ? categoryServices : categoryServices.slice(0, SERVICES_COLLAPSED_LIMIT)}
      showAll={!showAll && categoryServices.length > SERVICES_COLLAPSED_LIMIT
        ? { count: categoryServices.length, onPress: () => setShowAll(true) }
        : null}
      selectedServiceType={shownType}
      serviceCountsByType={serviceCountsByType}
      onSelectServiceType={(type) => { setSelectedServiceType(type); setShowAll(false); }}
      categoryNames={categoryNames}
      selectedCategory={shownCategory}
      onSelectCategory={pickCategory}
      listWidth={listWidth}
      onListWidth={setListWidth}
      expandedServiceIds={expanded}
      onToggleExpanded={toggleExpanded}
      onOpenImages={noop}
      canBook
      ownerPreview
      takingBookings
      serviceFullyBooked={{}}
      serviceNearTermAvailability={{}}
      onBook={noop}
      selectMode={false}
      onToggleSelectMode={noop}
      selectedServiceIds={new Set()}
      addOnsBySelectedService={{}}
      onToggleServiceSelected={noop}
      onEditAddOns={noop}
      waitlistPlaces={{}}
      onOpenHeldPlace={noop}
      onOpenWaitlistPlace={noop}
      onJoinWaitlist={noop}
    />
  );

  // Over the top, the hero's ink; once scrolled, the page's, on its colour,
  // as the client page's header does.
  const chromeInk = scrolled ? pageInk.text : heroText;
  const chromeDark = scrolled ? isDarkColor(OP.bg) : heroIsDark;

  return (
    <View style={[styles.root, { backgroundColor: OP.bg }]}>
      <FocusAwareStatusBar barStyle={chromeDark ? 'light-content' : 'dark-content'} />
      {provider.backgroundImage ? (
        <>
          <Image source={{ uri: provider.backgroundImage }} style={[styles.backdrop, { opacity: 0.88 }]} contentFit="cover" transition={0} blurRadius={theme.blurBackground ? BACKGROUND_PHOTO_BLUR_RADIUS : 0} />
          <LinearGradient
            colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0.18)', 'transparent']}
            locations={[0, 0.35, 0.62]}
            style={styles.backdrop}
          />
        </>
      ) : (
        <ProfileHeroBackdrop
          colors={heroColours}
          finish={theme.finish}
          motion={theme.motion}
          frontMotionDrawnSeparately
          barePage={!!pageStyle.barePage}
          topHidesMotion={!!pageStyle.topHidesMotion}
          ground={sheetTop}
          contentArea={baseTheme.bg}
          style={styles.backdrop}
        />
      )}
      {veilTheme ? <VeilBackdrop style={styles.backdrop} /> : null}
      {pageStyle.hazePage ? (
        <HazeBackdrop uri={heroPhotoUris[0] ?? provider.backgroundImage} colour={OP.bg} accent={adaptiveAccentColor} style={styles.backdrop} />
      ) : pageStyle.barePage ? (
            !provider.backgroundImage && finishDrawsOverPage(theme.finish, pageStyle)
              ? <BarePageFinish colors={heroColours} finish={theme.finish} pageColour={OP.bg} ground={sheetTop} style={styles.backdrop} />
              : <BarePageWash colour={OP.bg} overPhoto={!!provider.backgroundImage && pageStyle.key !== 'serenade'} style={styles.backdrop} />
          ) : null}
      {pageStyle.curtainPage ? <VelvetCurtain heroColour={pageStyle.barePage ? OP.bg : heroColours[0] ?? baseTheme.hero} style={styles.backdrop} /> : null}
      {pageStyle.satinPage ? <SpotlightSatin colour={OP.bg} style={styles.backdrop} /> : null}

      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        scrollEventThrottle={16}
        onScroll={handleScroll}
        nestedScrollEnabled
      >
        {provider.backgroundImage ? null : (
          <ProfileHeroPageMotion
            colors={heroColours}
            contentArea={baseTheme.bg}
            motion={theme.motion}
            ground={sheetTop}
            barePage={!!pageStyle.barePage}
            pageColour={OP.bg}
          />
        )}
        <ProviderPageHero
          provider={provider}
          palette={palette}
          heroPhotoUris={heroPhotoUris}
          heroPhotoCaptions={heroPhotoCaptions}
          heroPhotoFrames={heroPhotoFrames}
          isLinkOnly={isLinkOnly}
          takingBookings
          headerBottom={headerBottom}
          recommendHeart={null}
          bell={{ enabled: false, loading: false, canSave: false }}
          aboutCardRef={aboutCardRef}
          onOpenHeroPhoto={noop}
          onOpenLogo={noop}
          onBookNow={jumpToServices}
          jumpTargets={jumpTargets}
          onScrollToSection={scrollToSection}
          onToggleBell={noop}
          onAboutCollapse={handleAboutCollapse}
          onGetInTouch={noop}
          onOpenLinkOnlyBooking={noop}
          onRecordStat={noop}
        />
        {provider.backgroundImage ? null : (
          <ProfileHeroFrontMotion
            topHidesMotion={!!pageStyle.topHidesMotion}
            colors={heroColours}
            contentArea={baseTheme.bg}
            motion={theme.motion}
            ground={sheetTop}
            below={headerBottom}
            pageColour={pageStyle.barePage ? OP.bg : undefined}
          />
        )}
        <ProviderPageSheet
          provider={provider}
          palette={palette}
          isLinkOnly={isLinkOnly}
          takingBookings
          closureReason={null}
          minHeight={screenHeight}
          renderServices={renderServices}
          additionalInfo={additionalInfo}
          contactDetails={contactDetails}
          reviews={[]}
          reviewsLoading={false}
          openingHours={null}
          openingHoursLoading={false}
          workPortfolio={portfolio}
          venuePortfolio={venuePhotos}
          portfolioLoading={false}
          policyPages={policyPages}
          policyEdges={policyEdges}
          jumpTargets={jumpTargets}
          aboutCardRef={aboutCardRef}
          policiesSectionRef={policiesSectionRef}
          servicesSectionRef={servicesSectionRef}
          reviewsSectionRef={reviewsSectionRef}
          policyPagesRef={policyPagesRef}
          onScrollToSection={scrollToSection}
          onAboutCollapse={handleAboutCollapse}
          onOpenPolicyStory={noop}
          onOpenPolicyImage={noop}
          onOpenReviews={noop}
          onContactLink={noop}
          onPublicContactLink={noop}
          onGetInTouch={noop}
          onOpenImage={noop}
          onPickCategory={pickCategory}
          onTopMeasured={provider.backgroundImage ? undefined : onSheetTop}
        />
      </ScrollView>

      {/* Last, so nothing on the page can sit over it or take its taps. */}
      <View
        style={[styles.header, { paddingTop: safeTop, height: headerBottom }, scrolled && { backgroundColor: OP.bg }]}
        pointerEvents="box-none"
      >
        <TouchableOpacity
          style={styles.back}
          onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onClose(); }}
          activeOpacity={0.6}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={tr('common.back')}
        >
          <Ionicons name="chevron-back" size={28} color={chromeInk} />
        </TouchableOpacity>
        <View style={[styles.badge, { backgroundColor: chromeDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)' }]} pointerEvents="none">
          <Text style={[styles.badgeText, { color: chromeInk }]}>{tr('providerSetup.preview.badge')}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginRight: 8 },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
});
