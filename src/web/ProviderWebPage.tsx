/**
 * A public provider page for links and QR codes at /@handle.
 *
 * It loads through the same hook as the app's profile (useProviderProfileData)
 * and draws the same hero, sheet and price list, so what a visitor sees here
 * is what a client sees in the app. Book opens the app's own BookingSheet and
 * then the web's review (webBooking.ts); until payment is built that only
 * shows in local development, and "Open in app" sits in the top bar.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import type { ScrollViewInstance, ViewInstance } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BookingSheet } from '../features/bookings/BookingSheet';
import type { BookingSheetProps, BookingSheetResult } from '../features/bookings/BookingSheet';
import { FullImageViewer } from '../components/FullImageViewer';
import { LogoZoomViewer, type LogoOrigin } from '../features/providers/LogoZoomViewer';
import ProfileHeroBackdrop, { BarePageFinish, finishDrawsOverPage, ProfileHeroFrontMotion, ProfileHeroPageMotion } from '../features/providers/ProfileHeroBackdrop';
import { heroPhotoPickLimit } from '../constants/pageStyles';
import { backgroundPhotoBlur, isDarkColor, parseThemeKey } from '../constants/providerThemes';
import { additionalInfoGroups, goodToKnowText, howToGetThere } from '../features/providers/additionalInfo';
import { heroPhotoFramesOf } from '../features/providers/HeroPhoto';
import { heroPhotosForPage } from '../features/providers/heroPhotos';
import { VeilBackdrop } from '../features/providers/heroes/SheerHero';
import { VelvetCurtain } from '../features/providers/heroes/VelvetHero';
import { SpotlightSatin } from '../features/providers/heroes/SpotlightHero';
import { BarePageWash } from '../features/providers/page/BarePageWash';
import { HazeBackdrop } from '../features/providers/heroes/HazeHero';
import { pageJumpTargets, wantsSectionLinks } from '../features/providers/page/jumpTargets';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';
import { ProviderPageHero } from '../features/providers/page/ProviderPageHero';
import { ProviderPageServices } from '../features/providers/page/ProviderPageServices';
import { ProviderPageSheet } from '../features/providers/page/ProviderPageSheet';
import { useSheetTop } from '../features/providers/page/useSheetTop';
import { useProviderPagePalette } from '../features/providers/page/providerPagePalette';
import { PolicyStoryViewer, usePolicyEdgeColours } from '../features/providers/PolicyPages';
import { policyImageEdges, policyImageUrls } from '../features/providers/policyImages';
import type { ProviderProfileData, ProviderProfileService } from '../features/providers/profileTypes';
import { ProviderContactSheet } from '../features/providers/ProviderContactSheet';
import { providerContactOptions } from '../features/providers/contactOptions';
import type { ProviderContactOption } from '../features/providers/contactOptions';
import { ProviderReviewsModal } from '../features/providers/ProviderReviewsModal';
import { useProviderProfileData } from '../features/providers/useProviderProfileData';
import type { ProviderProfileDataState } from '../features/providers/useProviderProfileData';
import { getPublicProviderAddress } from '../services/databaseService';
import type { PublicProviderAddress } from '../services/databaseService';
import { logger } from '../utils/logger';
import { mapsUrlFor } from '../utils/mapsLink';
import { SiteLoadingPage, SiteMessagePage } from './SiteMessagePage';
import { WEB_BOOKING_ENABLED, sheetInitialFrom } from './webBooking';
import type { WebBookingChoice } from './webBooking';
import { WebAccountStep } from './WebAccountStep';
import type { WebBookingAccount } from './WebAccountStep';
import { WebCheckoutSheet } from './WebCheckoutSheet';

/** The browser history entry each booking sheet adds, so back closes it. */
type WebSheetEntry = 'booking' | 'checkout';
import { WebPaymentStep } from './WebPaymentStep';
import { useBrowserChromeColour, useHeroTopColour } from './browserChrome';

const PAGE_WIDTH = 480;
const TOP_BAR_HEIGHT = 54;
/** The app's inline price list shows this many before "See all". */
const SERVICES_COLLAPSED_LIMIT = 6;
const noop = () => {};

/** The app isn't in the App Store or Google Play yet, so the website offers
 *  no way into it: a cerviced:// link on a phone without the app opened a
 *  blank tab, or threw the visitor out of Instagram's browser into Safari.
 *  Turn this on at launch to bring back "Open in app" and "Message in the
 *  CERVICED app". */
const APP_IN_STORES = false;
/** The white CERVICED bar over the page. It's hidden until launch along with
 *  "Open in app", so the provider's own page fills the phone screen. */
const SHOW_TOP_BAR = APP_IN_STORES;

/** Web addresses a phone hands to an installed app (Instagram, WhatsApp,
 *  TikTok), but only when the page itself goes there: from a new tab it stays
 *  in the browser and shows the website instead. */
const APP_LINK_HOSTS = /^(www\.)?(instagram\.com|wa\.me|api\.whatsapp\.com|tiktok\.com)$/i;

function opensInApp(url: string): boolean {
  if (!/^https?:/i.test(url)) return true;
  try {
    return APP_LINK_HOSTS.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

function openUrl(url: string) {
  // Messages, Mail, the phone, Instagram, WhatsApp and TikTok are handed to
  // the device from this tab, so it opens the app (a new tab is left blank,
  // or stays on the website). Any other web page opens in a new tab.
  if (opensInApp(url)) {
    window.location.href = url;
    return;
  }
  void Linking.openURL(url).catch(() => {});
}

export function ProviderWebPage({ handle }: { handle: string }) {
  const data = useProviderProfileData(handle);
  const { height } = useWindowDimensions();

  if (data.loading) return <SiteLoadingPage label="Loading this provider’s page" />;
  if (data.loadFailed) return <SiteMessagePage title="Couldn’t load profile" body="Please refresh the page and try again." />;
  if (!data.provider || !data.providerDbId) {
    return <SiteMessagePage title="Profile unavailable" body="This provider’s page is not available right now." />;
  }
  return <ProviderWebPageContent provider={data.provider} providerDbId={data.providerDbId} data={data} height={height} />;
}

function ProviderWebPageContent({
  provider, providerDbId, data, height,
}: {
  provider: ProviderProfileData;
  providerDbId: string;
  data: ProviderProfileDataState;
  height: number;
}) {
  const palette = useProviderPagePalette(provider);
  const { pageStyle, OP, adaptiveAccentColor, squareCards } = palette;
  // Safari's bars match the hero at the top of the page: the strip behind the
  // clock and battery reads as part of it, whatever the viewer's mode.
  const heroTop = useHeroTopColour(
    provider.backgroundImage,
    (provider.hasCustomGradient ? provider.gradient[0] : null) ?? palette.baseTheme.hero,
  );
  useBrowserChromeColour(heroTop, isDarkColor(heroTop));
  const isLinkOnly = provider.isLinkOnly;
  const { work: workPortfolio, venue: venuePortfolio, topOnly: topOnlyPortfolio } = data.portfolio;

  // ── Price list: the same type → category → first six as the app ──────────
  // Kept as what was picked and checked against the current catalogue, since
  // the first paint is the light profile and the full catalogue lands after.
  const [pickedServiceType, setSelectedServiceType] = useState('');
  const selectedServiceType = provider.categoriesByType[pickedServiceType] ? pickedServiceType : provider.serviceTypes[0] ?? '';
  const categoriesForType = provider.categoriesByType[selectedServiceType] ?? provider.categories;
  const categoryNames = Object.keys(categoriesForType);
  const [pickedCategory, setSelectedCategory] = useState('');
  const selectedCategory = categoriesForType[pickedCategory] ? pickedCategory : categoryNames[0] ?? '';
  const selectedCategoryServices = categoriesForType[selectedCategory] ?? [];
  // The app opens a sheet for the rest; here the list opens out in place.
  const [showAllServices, setShowAllServices] = useState(false);
  useEffect(() => setShowAllServices(false), [selectedServiceType, selectedCategory]);
  const visibleServices = showAllServices
    ? selectedCategoryServices
    : selectedCategoryServices.slice(0, SERVICES_COLLAPSED_LIMIT);
  const [listWidth, setListWidth] = useState(0);
  // Where the sheet starts, for the hero finish and moving background.
  const [sheetTop, onSheetTop] = useSheetTop();
  const [expanded, setExpanded] = useState<Set<string | number>>(new Set());
  const serviceCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [type, byCategory] of Object.entries(provider.categoriesByType)) {
      counts[type] = Object.values(byCategory).reduce((total, list) => total + list.length, 0);
    }
    return counts;
  }, [provider.categoriesByType]);

  // ── Hero photos: the style's picks and captions, as the app shows them ───
  const heroPickLimit = heroPhotoPickLimit(pageStyle);
  // Off when the provider turned photos off at the top (Branding → Your Photos).
  const topPhotos = parseThemeKey(provider.profileTheme).topPhotos;
  // A photo added for the top only shows there when picked (heroPhotos).
  const heroPhotoItems = useMemo(
    () => heroPhotosForPage([...topOnlyPortfolio, ...workPortfolio], heroPickLimit, topPhotos),
    [topOnlyPortfolio, workPortfolio, heroPickLimit, topPhotos],
  );
  const heroPhotoUris = useMemo(() => heroPhotoItems.map(item => item.image_url), [heroPhotoItems]);
  const heroPhotoCaptions = useMemo(() => heroPhotoItems.map(item => item.caption ?? ''), [heroPhotoItems]);
  const heroPhotoFrames = useMemo(() => heroPhotoFramesOf(heroPhotoItems), [heroPhotoItems]);

  // ── Contact: a salon on "Always visible" shows its full address ──────────
  // The server decides who qualifies and returns null for everyone else.
  const [publicAddress, setPublicAddress] = useState<PublicProviderAddress | null>(null);
  useEffect(() => {
    setPublicAddress(null);
    if (isLinkOnly) return;
    let cancelled = false;
    getPublicProviderAddress(providerDbId)
      .then(address => { if (!cancelled) setPublicAddress(address); })
      .catch((error: unknown) => logger.warn('[ProviderWebPage] public address load failed:', error));
    return () => { cancelled = true; };
  }, [providerDbId, isLinkOnly]);
  const contactDetails = useMemo(() => ({
    location: publicAddress?.fullAddress ?? provider.location,
    locationMapUrl: publicAddress ? mapsUrlFor(publicAddress) : null,
    phone: provider.phone,
    whatsapp: provider.whatsapp,
    email: provider.email,
    instagram: provider.instagram,
    website: provider.website,
    tiktok: provider.tiktok,
  }), [publicAddress, provider]);
  const additionalInfo = useMemo(() => ({
    groups: additionalInfoGroups(provider, pageStyle),
    goodToKnow: goodToKnowText(provider),
    directions: howToGetThere(provider),
  }), [provider, pageStyle]);

  // ── Policy pictures ──────────────────────────────────────────────────────
  const policyPages = useMemo(() => policyImageUrls(provider.bookingPolicies), [provider.bookingPolicies]);
  const savedPolicyEdges = useMemo(() => policyImageEdges(provider.bookingPolicies), [provider.bookingPolicies]);
  const policyEdges = usePolicyEdgeColours(policyPages, savedPolicyEdges);
  const [policyStoryIndex, setPolicyStoryIndex] = useState<number | null>(null);
  const [showPolicyImage, setShowPolicyImage] = useState(false);

  // ── Section links and scrolling ──────────────────────────────────────────
  const aboutCardRef = useRef<ViewInstance>(null);
  const policiesSectionRef = useRef<ViewInstance>(null);
  const servicesSectionRef = useRef<ViewInstance>(null);
  const reviewsSectionRef = useRef<ViewInstance>(null);
  const policyPagesRef = useRef<ViewInstance>(null);
  const jumpTargets = useMemo(() => pageJumpTargets(provider, wantsSectionLinks(pageStyle), policyPages.length, {
    about: aboutCardRef,
    services: servicesSectionRef,
    policies: policiesSectionRef,
    policyPages: policyPagesRef,
    reviews: reviewsSectionRef,
  }, provider.sectionOrder ? resolveBlockOrder(provider.sectionOrder, pageStyle) : null), [provider, pageStyle, policyPages.length]);
  // The page scrolls inside this ScrollView, not the window, so a jump has to
  // move it: window.scrollBy did nothing here.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const scrollToSection = useCallback((target: ViewInstance | null) => {
    target?.measureInWindow((_x, y) => {
      scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + y - (SHOW_TOP_BAR ? TOP_BAR_HEIGHT : 0) - 16), animated: true });
    });
  }, []);

  // ── Viewers, the same ones the app opens ─────────────────────────────────
  const [photoViewer, setPhotoViewer] = useState<string[] | null>(null);
  const openImages = useCallback((images: { uri: string }[], index: number) => {
    const uri = images[index]?.uri;
    if (uri) setPhotoViewer([uri]);
  }, []);
  const [showLogo, setShowLogo] = useState(false);
  const [logoOrigin, setLogoOrigin] = useState<LogoOrigin | null>(null);
  const [showReviews, setShowReviews] = useState(false);
  const { loadAllReviews } = data;
  const openReviews = useCallback(() => {
    setShowReviews(true);
    void loadAllReviews();
  }, [loadAllReviews]);

  // Get In Touch: the ways they publish, then their page in the app, where
  // Get In Touch opens the chat (a visitor here isn't signed in, so there's
  // no chat on the website).
  const [contactSheetVisible, setContactSheetVisible] = useState(false);
  const [contactNote, setContactNote] = useState<string | null>(null);
  const contactOptions = useMemo<ProviderContactOption[]>(() => [
    ...providerContactOptions(provider),
    ...(APP_IN_STORES ? [{
      key: 'app',
      icon: 'chatbubbles-outline',
      label: 'Message in the CERVICED app',
      detail: 'Opens their page in the app',
      url: `cerviced://provider/${provider.id}`,
    } satisfies ProviderContactOption] : []),
  ], [provider]);
  const openContact = useCallback(() => {
    setContactNote(null);
    setContactSheetVisible(true);
  }, []);
  const pickContact = useCallback((option: ProviderContactOption) => {
    openUrl(option.url);
    if (option.key !== 'app') {
      setContactSheetVisible(false);
      return;
    }
    // A browser gives no answer when the app isn't installed. If the page is
    // still showing a moment later, nothing opened: say so and keep the other
    // ways in view.
    setContactNote(null);
    setTimeout(() => {
      if (document.visibilityState === 'visible') {
        setContactNote('Nothing opened? The CERVICED app isn’t on this device. You can still reach them another way above.');
      }
    }, 1500);
  }, []);

  // ── Booking: the app's own sheet, then the web's checkout in place of the Cart ──
  // A link-only provider takes bookings on their own site, as in the app.
  // A provider is bookable here once their Stripe setup is finished: a
  // booking can't be paid for before then.
  const canBook = WEB_BOOKING_ENABLED && !isLinkOnly && provider.takesOnlinePayment;
  // The service and the booking stay set after their sheet closes, so each
  // sheet still has its content while it slides away.
  const [sheetService, setSheetService] = useState<ProviderProfileService | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetInitial, setSheetInitial] = useState<BookingSheetProps['initial']>(undefined);
  const [choice, setChoice] = useState<WebBookingChoice | null>(null);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  // Both sheets fill the screen in the same colour. When one hands over to the
  // other (Continue, or Change), the new one opens without sliding and the old
  // one goes once the new one is on screen, so the page never shows between.
  const [handingOver, setHandingOver] = useState(false);
  const sheetAnimation = handingOver ? 'none' : 'slide';
  // BookingSheet calls onClose straight after onSubmit. On Continue that close
  // is the handover's, not the client's, so it's skipped: checkoutShown takes
  // the sheet away once the checkout is on screen.
  const submittedRef = useRef(false);
  // Who is booking, once signed in with an email code and their details saved.
  const [bookingAccount, setBookingAccount] = useState<WebBookingAccount | null>(null);
  // The card is being confirmed (no closing or changing), and once it's booked.
  const [checkoutLocked, setCheckoutLocked] = useState(false);
  const [doneTitle, setDoneTitle] = useState<string | null>(null);
  // ── Back steps through the sheets ─────────────────────────────────────────
  // Each sheet adds a browser history entry, so back (the swipe or the
  // button) takes Your booking to the booking sheet and the booking sheet to
  // the page, instead of leaving the page. The close and Change buttons go
  // back through history too, and the popstate handler below moves the sheets.
  const sheetDepthRef = useRef(0);
  const pushSheetEntry = useCallback((sheet: WebSheetEntry) => {
    window.history.pushState({ ...(window.history.state ?? {}), cervicedSheet: sheet }, '');
    sheetDepthRef.current = sheet === 'checkout' ? 2 : 1;
  }, []);
  /** Back through our own entries. False when there are none to go back
   *  through (the page was reloaded), so the caller moves the sheets itself. */
  const goBackSheets = useCallback((count: number): boolean => {
    const steps = Math.min(count, sheetDepthRef.current);
    if (steps <= 0) return false;
    window.history.go(-steps);
    return true;
  }, []);

  const closeCheckoutNow = useCallback(() => {
    setHandingOver(false);
    setCheckoutVisible(false);
    setDoneTitle(null);
  }, []);
  const closeCheckout = useCallback(() => {
    if (!goBackSheets(sheetDepthRef.current)) closeCheckoutNow();
  }, [goBackSheets, closeCheckoutNow]);
  const openBookingSheet = useCallback((service: ProviderProfileService) => {
    setHandingOver(false);
    setSheetInitial(undefined);
    setSheetService(service);
    setSheetVisible(true);
    pushSheetEntry('booking');
  }, [pushSheetEntry]);
  // Maison's Book this look: the photo's tagged service, as its own Book would.
  const bookLook = useCallback((serviceId: string) => {
    const match = Object.values(provider.categories).flat().find(service => service.dbId === serviceId);
    if (match) openBookingSheet(match);
  }, [provider.categories, openBookingSheet]);
  const closeBookingSheetNow = useCallback(() => {
    setHandingOver(false);
    setSheetVisible(false);
  }, []);
  const closeBookingSheet = useCallback(() => {
    if (submittedRef.current) {
      submittedRef.current = false;
      return;
    }
    if (!goBackSheets(sheetDepthRef.current)) closeBookingSheetNow();
  }, [goBackSheets, closeBookingSheetNow]);
  const submitBookingSheet = useCallback((result: BookingSheetResult) => {
    if (!sheetService) return;
    submittedRef.current = true;
    setHandingOver(true);
    setDoneTitle(null);
    setChoice({ service: sheetService, result });
    setCheckoutVisible(true);
    pushSheetEntry('checkout');
  }, [sheetService, pushSheetEntry]);
  const changeBookingNow = useCallback(() => {
    if (!choice) return;
    setHandingOver(true);
    setSheetInitial(sheetInitialFrom(choice.result));
    setSheetService(choice.service);
    setSheetVisible(true);
  }, [choice]);
  const changeBooking = useCallback(() => {
    if (!goBackSheets(1)) changeBookingNow();
  }, [goBackSheets, changeBookingNow]);

  // What back lands on, read from the entry's state. Kept in a ref so the one
  // listener always sees the current sheets.
  const onSheetHistoryRef = useRef<(target: WebSheetEntry | null) => void>(() => {});
  onSheetHistoryRef.current = (target) => {
    if (checkoutVisible && checkoutLocked) {
      // The card is being confirmed: stay put.
      pushSheetEntry('checkout');
      return;
    }
    sheetDepthRef.current = target === 'checkout' ? 2 : target === 'booking' ? 1 : 0;
    if (checkoutVisible) {
      if (target === 'booking' && doneTitle === null) {
        changeBookingNow();
      } else if (target !== 'checkout') {
        closeCheckoutNow();
        // Booked: there's nothing to change, so back leaves the booking too.
        if (target === 'booking') goBackSheets(1);
      }
    } else if (sheetVisible && target === null) {
      closeBookingSheetNow();
    }
  };
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const state = event.state as { cervicedSheet?: WebSheetEntry } | null;
      onSheetHistoryRef.current(state?.cervicedSheet ?? null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // The sheet handed over to is on screen: take the other one away.
  const checkoutShown = useCallback(() => {
    if (handingOver) setSheetVisible(false);
  }, [handingOver]);
  const bookingSheetShown = useCallback(() => {
    if (handingOver) setCheckoutVisible(false);
  }, [handingOver]);

  const renderServices = () => (
    <ProviderPageServices
      provider={provider}
      palette={palette}
      services={visibleServices}
      showAll={!showAllServices && selectedCategoryServices.length > SERVICES_COLLAPSED_LIMIT
        ? { count: selectedCategoryServices.length, onPress: () => setShowAllServices(true) }
        : null}
      selectedServiceType={selectedServiceType}
      serviceCountsByType={serviceCountsByType}
      onSelectServiceType={setSelectedServiceType}
      categoryNames={categoryNames}
      selectedCategory={selectedCategory}
      onSelectCategory={setSelectedCategory}
      listWidth={listWidth}
      onListWidth={setListWidth}
      expandedServiceIds={expanded}
      onToggleExpanded={id => setExpanded(previous => {
        const next = new Set(previous);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      })}
      onOpenImages={openImages}
      canBook={canBook}
      onlineBookingPending={WEB_BOOKING_ENABLED && !provider.takesOnlinePayment}
      takingBookings={data.takingBookings}
      serviceFullyBooked={{}}
      serviceNearTermAvailability={{}}
      onBook={openBookingSheet}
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

  return (
    <SafeAreaProvider>
      <View style={[styles.root, { backgroundColor: OP.bg }]}>
        {SHOW_TOP_BAR ? (
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => window.location.assign('/')} accessibilityRole="link">
              <Text style={styles.wordmark}>CERVICED</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openUrl(`cerviced://provider/${provider.id}`)} accessibilityRole="link">
              <Text style={styles.openApp}>Open in app</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        <View style={styles.page}>
          {/* The app's backdrop: their photo dimmed under a darker top, or the theme's gradient. */}
          {provider.backgroundImage ? (
            <>
              <Image source={{ uri: provider.backgroundImage }} style={[StyleSheet.absoluteFill, styles.backdropPhoto]} contentFit="cover" transition={0} blurRadius={backgroundPhotoBlur(provider.profileTheme)} />
              <LinearGradient
                colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0.18)', 'transparent']}
                locations={[0, 0.35, 0.62]}
                style={StyleSheet.absoluteFill}
              />
            </>
          ) : (
            <ProfileHeroBackdrop
              colors={provider.hasCustomGradient ? provider.gradient : [palette.baseTheme.hero, palette.baseTheme.bg]}
              finish={parseThemeKey(provider.profileTheme).finish}
              motion={parseThemeKey(provider.profileTheme).motion}
              frontMotionDrawnSeparately
              barePage={!!pageStyle.barePage}
              topHidesMotion={!!pageStyle.topHidesMotion}
              ground={sheetTop}
              contentArea={palette.baseTheme.bg}
              style={StyleSheet.absoluteFill}
            />
          )}
          {palette.veilTheme ? <VeilBackdrop style={StyleSheet.absoluteFill} /> : null}
          {pageStyle.hazePage ? (
            <HazeBackdrop uri={heroPhotoUris[0] ?? provider.backgroundImage} colour={palette.OP.bg} accent={adaptiveAccentColor} />
          ) : pageStyle.barePage ? (
            !provider.backgroundImage && finishDrawsOverPage(parseThemeKey(provider.profileTheme).finish, pageStyle)
              ? <BarePageFinish colors={provider.hasCustomGradient ? provider.gradient : [palette.baseTheme.hero, palette.baseTheme.bg]} finish={parseThemeKey(provider.profileTheme).finish} pageColour={palette.OP.bg} ground={sheetTop} />
              : <BarePageWash colour={palette.OP.bg} overPhoto={!!provider.backgroundImage && pageStyle.key !== 'serenade'} />
          ) : null}
          {pageStyle.curtainPage ? <VelvetCurtain heroColour={pageStyle.barePage ? palette.OP.bg : provider.hasCustomGradient ? provider.gradient[0] ?? palette.baseTheme.hero : palette.baseTheme.hero} /> : null}
          {pageStyle.satinPage ? <SpotlightSatin colour={palette.OP.bg} /> : null}
          <ScrollView
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={styles.scroll}
            onScroll={event => { scrollY.current = event.nativeEvent.contentOffset.y; }}
            scrollEventThrottle={64}
          >
            {/* A page with no content area: the moving background over its colour, as in the app. */}
            {provider.backgroundImage ? null : (
              <ProfileHeroPageMotion
                colors={provider.hasCustomGradient ? provider.gradient : [palette.baseTheme.hero, palette.baseTheme.bg]}
                contentArea={palette.baseTheme.bg}
                motion={parseThemeKey(provider.profileTheme).motion}
                ground={sheetTop}
                barePage={!!pageStyle.barePage}
                pageColour={palette.OP.bg}
              />
            )}
            <ProviderPageHero
              provider={provider}
              palette={palette}
              heroPhotoUris={heroPhotoUris}
              heroPhotoCaptions={heroPhotoCaptions}
              heroPhotoFrames={heroPhotoFrames}
              isLinkOnly={isLinkOnly}
              takingBookings={data.takingBookings}
              recommendHeart={null}
              onWebsite
              bell={{ enabled: false, loading: false, canSave: false }}
              // The website shows no stars, and following a provider for
              // their updates happens in the app (owner, 2026-12-06).
              showRating={false}
              updatesInAppOnly
              aboutCardRef={aboutCardRef}
              onOpenHeroPhoto={index => openImages(heroPhotoUris.map(uri => ({ uri })), index)}
              onOpenLogo={origin => {
                setLogoOrigin(origin);
                setShowLogo(true);
              }}
              onBookNow={() => scrollToSection(servicesSectionRef.current)}
              jumpTargets={jumpTargets}
              onScrollToSection={scrollToSection}
              onToggleBell={noop}
              onAboutCollapse={noop}
              onGetInTouch={openContact}
              onOpenLinkOnlyBooking={() => provider.externalBookingUrl && openUrl(provider.externalBookingUrl)}
              onRecordStat={noop}
            />
            {/* The butterfly and the cartoons on the edge go over the top rather than behind it, as in the app. */}
            {provider.backgroundImage ? null : (
              <ProfileHeroFrontMotion
                topHidesMotion={!!pageStyle.topHidesMotion}
                colors={provider.hasCustomGradient ? provider.gradient : [palette.baseTheme.hero, palette.baseTheme.bg]}
                contentArea={palette.baseTheme.bg}
                motion={parseThemeKey(provider.profileTheme).motion}
                ground={sheetTop}
                pageColour={pageStyle.barePage ? palette.OP.bg : undefined}
              />
            )}
            <ProviderPageSheet
              onTopMeasured={provider.backgroundImage ? undefined : onSheetTop}
              provider={provider}
              palette={palette}
              isLinkOnly={isLinkOnly}
              takingBookings={data.takingBookings}
              closureReason={data.closureReason}
              minHeight={height}
              renderServices={renderServices}
              additionalInfo={additionalInfo}
              contactDetails={contactDetails}
              reviews={data.reviews}
              reviewsLoading={data.reviewsLoading}
              openingHours={data.openingHours}
              openingHoursLoading={data.openingHoursLoading}
              workPortfolio={workPortfolio}
              venuePortfolio={venuePortfolio}
              portfolioLoading={data.portfolioLoading}
              portfolioError={data.portfolioError}
              onRetryPortfolio={() => void data.reloadPortfolio()}
              policyPages={policyPages}
              policyEdges={policyEdges}
              jumpTargets={jumpTargets}
              aboutCardRef={aboutCardRef}
              policiesSectionRef={policiesSectionRef}
              servicesSectionRef={servicesSectionRef}
              reviewsSectionRef={reviewsSectionRef}
              policyPagesRef={policyPagesRef}
              onScrollToSection={scrollToSection}
              onAboutCollapse={noop}
              onOpenPolicyStory={setPolicyStoryIndex}
              onOpenPolicyImage={() => setShowPolicyImage(true)}
              onOpenReviews={openReviews}
              onContactLink={openUrl}
              onPublicContactLink={openUrl}
              onGetInTouch={openContact}
              onOpenImage={openImages}
              onBookLook={canBook && data.takingBookings ? bookLook : undefined}
              onPickCategory={(category) => {
                const owner = Object.keys(provider.categoriesByType).find(type => provider.categoriesByType[type]?.[category]);
                if (owner) setSelectedServiceType(owner);
                setSelectedCategory(category);
              }}
            />
          </ScrollView>
        </View>
      </View>

      {canBook ? (
        <>
          <BookingSheet
            isVisible={sheetVisible && sheetService !== null}
            onClose={closeBookingSheet}
            animationType={sheetAnimation}
            onShow={bookingSheetShown}
            mode="add"
            service={sheetService}
            initial={sheetInitial}
            onSubmit={submitBookingSheet}
            adaptiveAccentColor={palette.bookingSheetAccent}
            backgroundColor={palette.bookingSheetColour}
            providerIdentifier={providerDbId}
            providerDisplayName={provider.displayName || provider.providerName}
            providerKey={provider.providerName}
            providerServiceCategory={provider.providerService}
            bookingPolicies={provider.bookingPolicies ?? null}
            showPolicyPagesCard={pageStyle.key !== 'classic'}
            submitLabel="Continue"
          />
          <WebCheckoutSheet
            visible={checkoutVisible}
            choice={choice}
            animationType={sheetAnimation}
            onShow={checkoutShown}
            providerName={provider.displayName || provider.providerName}
            accentColor={palette.bookingSheetAccent}
            backgroundColor={palette.bookingSheetColour}
            onChange={changeBooking}
            onClose={closeCheckout}
            locked={checkoutLocked}
            doneTitle={doneTitle}
          >
            {tokens => (
              <>
                {/* Not while paying: signing out would drop the payment's result. */}
                <View pointerEvents={checkoutLocked ? 'none' : 'auto'}>
                  <WebAccountStep tokens={tokens} providerId={providerDbId} accentColor={adaptiveAccentColor} onReadyChange={setBookingAccount} />
                </View>
                {bookingAccount && choice ? (
                  <WebPaymentStep
                    tokens={tokens}
                    accentColor={adaptiveAccentColor}
                    providerId={providerDbId}
                    providerName={provider.displayName || provider.providerName}
                    isMobileProvider={provider.businessType === 'mobile'}
                    choice={choice}
                    account={bookingAccount}
                    onLockChange={setCheckoutLocked}
                    onDone={setDoneTitle}
                    onPickAgain={changeBooking}
                  />
                ) : null}
              </>
            )}
          </WebCheckoutSheet>
        </>
      ) : null}
      <FullImageViewer uris={policyPages} visible={showPolicyImage} onClose={() => setShowPolicyImage(false)} label="Policy document" />
      <PolicyStoryViewer
        urls={policyPages}
        edges={policyEdges}
        startIndex={policyStoryIndex}
        title={`${provider.displayName} · Policy`}
        onClose={() => setPolicyStoryIndex(null)}
        onZoom={() => {
          setPolicyStoryIndex(null);
          setShowPolicyImage(true);
        }}
      />
      <FullImageViewer uris={photoViewer ?? []} visible={photoViewer !== null} onClose={() => setPhotoViewer(null)} label="Photo" />
      <LogoZoomViewer
        uri={provider.providerLogo?.uri}
        framing={provider.providerLogoFraming}
        visible={showLogo}
        onClose={() => setShowLogo(false)}
        origin={logoOrigin}
        accessibilityName={provider.displayName}
      />
      <ProviderContactSheet
        visible={contactSheetVisible}
        onClose={() => setContactSheetVisible(false)}
        title="Get in touch"
        subtitle={`Choose how you’d like to reach ${provider.displayName}.`}
        emptyText={`${provider.displayName} hasn’t added a way to contact them yet.`}
        options={contactOptions}
        onPick={pickContact}
        note={contactNote}
        maxWidth={PAGE_WIDTH}
        colors={{ surface: OP.surface, card: OP.card, border: OP.border, text: OP.text, sub: OP.sub }}
      />
      <ProviderReviewsModal
        isVisible={showReviews}
        onClose={() => setShowReviews(false)}
        reviews={data.reviews}
        providerName={provider.providerName}
        adaptiveAccentColor={adaptiveAccentColor}
        providerGradient={provider.gradient ?? OP.gradient}
        squareCards={squareCards}
        showAverage={false}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  topBar: { width: '100%', maxWidth: PAGE_WIDTH, height: TOP_BAR_HEIGHT, backgroundColor: '#FFFFFF', paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { color: '#5C4033', fontFamily: 'BakbakOne-Regular', fontSize: 18, letterSpacing: 1 },
  openApp: { color: '#5C4033', fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  page: { width: '100%', maxWidth: PAGE_WIDTH, flex: 1, overflow: 'hidden' },
  backdropPhoto: { opacity: 0.88 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
});
