import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tr, useTranslation } from '../../../i18n';
import { useTheme } from '../../../contexts/ThemeContext';
import type { AppTheme } from '../../../constants/theme';
import { withAlpha } from '../../../constants/providerThemes';
import { readableSheet } from '../../../constants/readableWidth';
import { ThemedBackground } from '../../../components/ThemedBackground';
import { FocusAwareStatusBar } from '../../../components/FocusAwareStatusBar';
import { ListingInitialBadge } from '../../../components/ListingInitialBadge';
import { ListingLogo } from '../../../components/ListingLogo';
import { recordProviderStat } from '../../../services/databaseService';
import type { DirectoryListingDetail } from '../../../services/directoryListingService';
import { logger } from '../../../utils/logger';
import { openExternalBookingPage } from '../externalBookingLink';
import { JoinNudgeSideToast } from '../JoinNudgeBar';
import {
  listingAsksDidYouBook,
  listingCategoryLabel,
  listingInstagramUrl,
  listingLink,
  listingNotice,
  listingServiceKind,
  listingSpecialities,
  type ListingLink,
} from '../directoryListings';
import { listingAboutText, listingHours, listingMenuSections, listingPageDesign, listingPlaceLine, listingSummaryLine } from './listingPage';
import {
  AddOns,
  Kicker,
  MenuSections,
  NoticeCard,
  ListingDetail,
  OpeningHours,
  PriceNote,
  PricesOnTheirPage,
  SpecialityRows,
} from './ListingMenuParts';
import { TicketDesign } from './TicketDesign';

// Read-only page for an imported-but-unclaimed listing (is_claimed = false):
// a business that hasn't joined CERVICED, which clients reach from Search
// (see directoryListings.ts). It has no booking UI: nobody has onboarded the
// row. Its job is to show enough to recognise the business and what it
// offers (the menu read from its own booking page, when there is one), send
// the client to the business's own page or Instagram, let them nudge it to
// join, and offer the owner a way to claim it.
//
// It's CERVICED's page, not the business's, so it follows the viewer's own
// colours and dark mode rather than a provider theme. The band behind the top
// of the tabs design is a fixed CERVICED colour, never the business's.
//
// Three designs, one per listing at random (listingPageDesign): "Not here
// yet" leads with the nudge; "tabs" is the band and badge, then Menu / About /
// Info; "ticket" (TicketDesign.tsx) is a ticket with a tear-off stub and the
// menu printed like a receipt.

const LISTING_HERO = {
  light: ['#3F1E36', '#7A4A6C'] as const,
  dark: ['#2E3A4E', '#1E1B21'] as const,
};
const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';
/** Services each section shows on the "Not here yet" design. */
const NOT_HERE_YET_PER_SECTION = 3;

interface Props {
  provider: DirectoryListingDetail;
  currentUserId: string | null | undefined;
  /** The viewer can save a "Did you book?" note (signed in, client hat). */
  canAskDidYouBook: boolean;
  /** Opens the page in the in-app browser and asks "Did you book?" once the
   *  client is back — the same flow as a link-only provider's Book. */
  onOpenPageThenAsk: (url: string) => void;
  onClaim: () => void;
}

export function ListingPageView({ provider, currentUserId, canAskDidYouBook, onOpenPageThenAsk, onClaim }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { palette: P, isDarkMode } = useTheme();
  const design = listingPageDesign(provider.id);
  const link = listingLink(provider.website);
  const instagramUrl = listingInstagramUrl(provider.instagram);

  const [nudgePending, setNudgePending] = useState(false);
  const [nudgeSent, setNudgeSent] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);

  const openLink = () => {
    if (!link) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (listingAsksDidYouBook(link, canAskDidYouBook)) {
      onOpenPageThenAsk(link.url);
      return;
    }
    const opening = link.opensInApp ? openExternalBookingPage(link.url) : Linking.openURL(link.url);
    opening.catch((error: unknown) => {
      logger.error('[ListingPage] listing link failed to open', error);
      Alert.alert(tr('discover.profile.pageOpenFailed'), tr('discover.profile.tryAgainMoment'));
    });
  };

  const openInstagram = () => {
    if (!instagramUrl) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Linking.openURL(instagramUrl).catch((error: unknown) => {
      logger.error('[ListingPage] listing Instagram failed to open', error);
      Alert.alert(tr('discover.profile.instagramFailed'), tr('discover.profile.tryAgainMoment'));
    });
  };

  // Same record as a link-only provider's nudge: record_provider_stat
  // 'join_nudge', at most one per client per business per day. The team
  // messages the most-nudged listings (Admin → Nudged businesses).
  const nudge = async () => {
    if (nudgePending || nudgeSent) return;
    if (!currentUserId) {
      Alert.alert(tr('discover.profile.nudgeSignInTitle'), tr('discover.profile.nudgeSignIn'));
      return;
    }
    setNudgePending(true);
    try {
      await recordProviderStat([provider.id], 'join_nudge');
      setNudgeSent(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (error) {
      logger.warn('[ListingPage] could not record listing nudge', error);
      Alert.alert(tr('discover.profile.nudgeFailed'), tr('discover.profile.tryAgainMoment'));
    } finally {
      setNudgePending(false);
    }
  };

  const actions = (
    <ListingActions
      P={P}
      link={link}
      instagramUrl={instagramUrl}
      instagram={provider.instagram}
      onLink={openLink}
      onInstagram={openInstagram}
    />
  );
  const bodyBottom = 58 + 32;

  return (
    <ThemedBackground>
      {design === 'tabs' ? (
        <TabsDesign
          provider={provider}
          P={P}
          isDarkMode={isDarkMode}
          topInset={insets.top}
          bottomPadding={bodyBottom}
          hasLink={!!link}
          actions={actions}
        />
      ) : design === 'ticket' ? (
        <TicketDesign
          provider={provider}
          P={P}
          isDarkMode={isDarkMode}
          topInset={insets.top}
          bottomPadding={bodyBottom}
          hasLink={!!link}
          hasActions={!!link || !!instagramUrl}
          actions={actions}
          nudgePending={nudgePending}
          nudgeSent={nudgeSent}
          onNudge={() => { void nudge(); }}
        />
      ) : (
        <NotHereYetDesign
          provider={provider}
          P={P}
          isDarkMode={isDarkMode}
          topInset={insets.top}
          bottomPadding={bodyBottom}
          hasLink={!!link}
          actions={actions}
          nudgePending={nudgePending}
          nudgeSent={nudgeSent}
          onNudge={() => { void nudge(); }}
          onMore={link ? openLink : undefined}
        />
      )}

      <View
        style={[styles.footer, { backgroundColor: P.bg, paddingBottom: insets.bottom + 16, borderTopColor: P.sep }]}
        onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
      >
        <TouchableOpacity style={[styles.claimButton, { borderColor: P.border }]} onPress={onClaim} activeOpacity={0.85}>
          <Text style={[styles.claimButtonText, { color: P.text }]}>{tr('discover.profile.claimIt')}</Text>
        </TouchableOpacity>
      </View>

      {/* "Not here yet" and the ticket have the nudge in a card of their
          own, so only the tabs design has the side toast. */}
      {design === 'tabs' && footerHeight > 0 && (
        <JoinNudgeSideToast
          bottom={footerHeight + 12}
          businessName={provider.displayName}
          sent={nudgeSent}
          pending={nudgePending}
          sentLabel={tr('discover.profile.nudged')}
          onNudge={() => { void nudge(); }}
        />
      )}
    </ThemedBackground>
  );
}

/** "Book on their page" (or their Instagram when there's no page) and a
 *  round Instagram button beside it. */
function ListingActions({
  P, link, instagramUrl, instagram, onLink, onInstagram,
}: {
  P: AppTheme;
  link: ListingLink | null;
  instagramUrl: string | null;
  instagram: string | null;
  onLink: () => void;
  onInstagram: () => void;
}) {
  if (!link && !instagramUrl) return null;
  const instagramA11y = tr('discover.profile.openInstagramA11y', { handle: instagram ?? '' });
  return (
    <View style={styles.actions}>
      {link ? (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: P.accent }]}
          onPress={onLink}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryButtonText, { color: P.onAccent }]}>{link.label}</Text>
          <Ionicons name="open-outline" size={15} color={P.onAccent} />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: P.accent }]}
          onPress={onInstagram}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={instagramA11y}
        >
          <Ionicons name="logo-instagram" size={16} color={P.onAccent} />
          <Text style={[styles.primaryButtonText, { color: P.onAccent }]}>{tr('discover.profile.openTheirInstagram')}</Text>
        </TouchableOpacity>
      )}
      {link && instagramUrl ? (
        <TouchableOpacity
          style={[styles.roundButton, { backgroundColor: P.card, borderColor: P.border }]}
          onPress={onInstagram}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={instagramA11y}
        >
          <Ionicons name="logo-instagram" size={20} color={P.text} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

interface DesignProps {
  provider: DirectoryListingDetail;
  P: AppTheme;
  isDarkMode: boolean;
  topInset: number;
  bottomPadding: number;
  hasLink: boolean;
  actions: React.ReactNode;
}

// ── Design 4: "Not here yet" ────────────────────────────────────────────────
// No band: a card in the accent colour that names them, says they're not on
// CERVICED yet and asks the client to nudge them, then a short look at their
// menu (or what they do), their words and their hours.
function NotHereYetDesign({
  provider, P, isDarkMode, topInset, bottomPadding, hasLink, actions,
  nudgePending, nudgeSent, onNudge, onMore,
}: DesignProps & {
  nudgePending: boolean;
  nudgeSent: boolean;
  onNudge: () => void;
  onMore: (() => void) | undefined;
}) {
  const menu = provider.menu;
  const sections = useMemo(() => (menu ? listingMenuSections(menu.services) : []), [menu]);
  const specialities = useMemo(() => listingSpecialities(provider.customServiceType), [provider.customServiceType]);
  const about = listingAboutText(menu?.about, provider.aboutText);
  const kind = listingServiceKind(provider.customServiceType, provider.serviceCategory);
  const place = listingPlaceLine(provider.locationText, provider.postcodeDistrict);
  const line = listingSummaryLine([listingCategoryLabel(provider.serviceCategory), kind, place]);
  const hours = useMemo(
    () => listingHours(menu?.openingHours ?? [], provider.hoursInTheirWords),
    [menu, provider.hoursInTheirWords],
  );
  const longName = provider.displayName.length > 20;

  return (
    <>
      {/* No dark band behind the status bar on this design. */}
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: topInset + 52, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={readableSheet}>
          <View
            style={[
              styles.heroCard,
              { backgroundColor: P.accent, shadowColor: isDarkMode ? '#000000' : '#B87E92', shadowOpacity: isDarkMode ? 0.5 : 0.28 },
            ]}
          >
            <View style={styles.heroCardClip} pointerEvents="none">
              <View style={[styles.halo, { borderColor: withAlpha(P.onAccent, 0.08) }]} />
            </View>
            <Text style={[styles.heroKicker, { color: withAlpha(P.onAccent, 0.72) }]}>
              {tr('discover.notOnCerviced').toUpperCase()}
            </Text>
            <Text
              style={[styles.heroName, { color: P.onAccent, fontSize: longName ? 23 : 28, lineHeight: longName ? 26 : 31 }]}
              numberOfLines={2}
            >
              {provider.displayName}
            </Text>
            {line ? <Text style={[styles.heroLine, { color: withAlpha(P.onAccent, 0.9) }]}>{line}</Text> : null}

            <View style={[styles.nudgeStrip, { backgroundColor: isDarkMode ? 'rgba(27,39,64,0.12)' : 'rgba(255,255,255,0.12)' }]}>
              <Text style={[styles.nudgeText, { color: P.onAccent }]}>
                {nudgeSent ? tr('discover.profile.nudged') : tr('discover.listingPage.wantThemHere')}
              </Text>
              {!nudgeSent ? (
                <TouchableOpacity
                  style={[styles.nudgeButton, { backgroundColor: P.onAccent }]}
                  onPress={onNudge}
                  disabled={nudgePending}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                >
                  <Text style={[styles.nudgeButtonText, { color: P.accent }]}>
                    {nudgePending ? tr('shared.newc.sending') : tr('shared.newc.nudge')}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <View style={styles.column}>
            <View style={{ marginTop: -2 }}>{actions}</View>

            {menu && sections.length > 0 ? (
              <>
                <Kicker text={tr('discover.listingPage.theirMenu')} P={P} style={{ marginTop: 26 }} />
                <MenuSections
                  sections={sections}
                  currency={menu.currency}
                  P={P}
                  perSection={NOT_HERE_YET_PER_SECTION}
                  countOnly
                  onMore={onMore}
                />
                <PriceNote readAt={menu.readAt} P={P} />
              </>
            ) : (
              <>
                <Kicker text={tr('discover.listingPage.whatTheyDo')} P={P} style={{ marginTop: 26 }} />
                {specialities.length > 0 ? <SpecialityRows specialities={specialities} P={P} /> : null}
                <PricesOnTheirPage P={P} />
              </>
            )}

            {about ? (
              <>
                <Kicker text={tr('discover.listingPage.inTheirWords')} P={P} style={{ marginTop: 24 }} />
                <Text style={[styles.about, { color: P.sub, marginTop: 6 }]}>{about}</Text>
              </>
            ) : null}

            <OpeningHours hours={hours} P={P} style={{ marginTop: 24 }} />
            <ListingDetail title={tr('discover.listingPage.slotsOpen')} text={provider.slotRelease} P={P} style={{ marginTop: 24 }} />
            <ListingDetail title={tr('discover.page.hairTypes')} text={provider.hairTypes} P={P} style={{ marginTop: 24 }} />

            <NoticeCard text={listingNotice(hasLink)} P={P} style={{ marginTop: 20 }} />
          </View>
        </View>
      </ScrollView>
    </>
  );
}

// ── Design 6: Menu / About / Info ───────────────────────────────────────────
// The band and badge, the buttons, then three tabs. The legal line sits under
// the tabs, so it shows whichever tab is open.
type ListingTab = 'menu' | 'about' | 'info';

function TabsDesign({ provider, P, isDarkMode, topInset, bottomPadding, hasLink, actions }: DesignProps) {
  const menu = provider.menu;
  const sections = useMemo(() => (menu ? listingMenuSections(menu.services) : []), [menu]);
  const specialities = useMemo(() => listingSpecialities(provider.customServiceType), [provider.customServiceType]);
  const about = listingAboutText(menu?.about, provider.aboutText);
  const kind = listingServiceKind(provider.customServiceType, provider.serviceCategory);
  const subLine = listingSummaryLine([listingCategoryLabel(provider.serviceCategory), kind]);
  const longName = provider.displayName.length > 20;
  const place = listingPlaceLine(provider.locationText, provider.postcodeDistrict);
  const hours = useMemo(
    () => listingHours(menu?.openingHours ?? [], provider.hoursInTheirWords),
    [menu, provider.hoursInTheirWords],
  );
  const hasInfo =
    !!place ||
    hours.rows.length > 0 ||
    hours.ownWords.length > 0 ||
    !!provider.slotRelease?.trim() ||
    !!provider.hairTypes?.trim();
  const tabs: ListingTab[] = hasInfo ? ['menu', 'about', 'info'] : ['menu', 'about'];
  const [tab, setTab] = useState<ListingTab>('menu');
  const tabLabel: Record<ListingTab, string> = {
    menu: tr('discover.listingPage.tabMenu'),
    about: tr('discover.listingPage.tabAbout'),
    info: tr('discover.listingPage.tabInfo'),
  };

  return (
    <>
      <FocusAwareStatusBar barStyle="light-content" />
      <LinearGradient
        colors={isDarkMode ? LISTING_HERO.dark : LISTING_HERO.light}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={[styles.band, { height: topInset + 152 }]}
      />
      {/* Back is the screen's native header (white, set in the header
          effect), so the page draws no back button of its own. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scroll, { paddingTop: topInset + 76 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Below the header row so the back arrow never covers it. */}
        <View style={styles.pillRow}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{tr('discover.notOnCerviced')}</Text>
          </View>
        </View>
        <View style={[styles.sheet, { backgroundColor: P.bg, paddingBottom: bottomPadding }]}>
          <View style={styles.headerRow}>
            {provider.logoUrl ? (
              <ListingLogo uri={provider.logoUrl} name={provider.displayName} fill style={styles.logo} />
            ) : (
              <ListingInitialBadge name={provider.displayName} dark={isDarkMode} fontSize={24} style={styles.logo} />
            )}
            <View style={styles.headerText}>
              <Text style={[styles.tabsName, { color: P.text, fontSize: longName ? 18 : 21 }]} numberOfLines={2}>
                {provider.displayName}
              </Text>
              {subLine ? <Text style={[styles.subLine, { color: P.sub }]}>{subLine}</Text> : null}
            </View>
          </View>

          {place ? (
            <View style={styles.chips}>
              <View style={[styles.chip, { backgroundColor: P.surface }]}>
                <Text style={[styles.chipText, { color: P.sub }]}>{place}</Text>
              </View>
            </View>
          ) : null}

          {actions}

          <View style={[styles.tabBar, { backgroundColor: P.surface }]} accessibilityRole="tablist">
            {tabs.map(key => {
              const active = key === tab;
              return (
                <Pressable
                  key={key}
                  onPress={() => {
                    if (active) return;
                    Haptics.selectionAsync().catch(() => {});
                    setTab(key);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.tabButton,
                    active && [styles.tabButtonActive, { backgroundColor: P.card }],
                    pressed && { transform: [{ scale: 0.97 }] },
                  ]}
                >
                  <Text style={[styles.tabText, { color: active ? P.text : P.sub }]}>{tabLabel[key]}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.panel}>
            {tab === 'menu' ? (
              menu && sections.length > 0 ? (
                <>
                  <MenuSections sections={sections} currency={menu.currency} P={P} />
                  <AddOns addOns={menu.addOns} currency={menu.currency} P={P} />
                  <PriceNote readAt={menu.readAt} P={P} />
                </>
              ) : (
                <>
                  <Kicker text={tr('discover.listingPage.whatTheyDo')} P={P} style={{ marginTop: 16 }} />
                  {specialities.length > 0 ? <SpecialityRows specialities={specialities} P={P} /> : null}
                  <PricesOnTheirPage P={P} />
                </>
              )
            ) : null}

            {tab === 'about' ? (
              <Text style={[styles.about, { color: P.sub, marginTop: 16 }]}>
                {about ?? tr('discover.listingPage.noAbout')}
              </Text>
            ) : null}

            {tab === 'info' ? (
              <>
                {place ? (
                  <>
                    <Kicker text={tr('discover.listingPage.where')} P={P} style={{ marginTop: 18 }} />
                    <Text style={[styles.where, { color: P.text }]}>{place}</Text>
                  </>
                ) : null}
                <OpeningHours hours={hours} P={P} style={{ marginTop: 18 }} />
                <ListingDetail title={tr('discover.listingPage.slotsOpen')} text={provider.slotRelease} P={P} style={{ marginTop: 18 }} />
                <ListingDetail title={tr('discover.page.hairTypes')} text={provider.hairTypes} P={P} style={{ marginTop: 18 }} />
              </>
            ) : null}
          </View>

          <NoticeCard text={listingNotice(hasLink)} P={P} style={{ marginTop: 20 }} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  // Shared
  actions: { flexDirection: 'row', gap: 8, marginTop: 18 },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  primaryButtonText: { fontFamily: BAKBAK, fontSize: 14, flexShrink: 1 },
  roundButton: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  about: { fontFamily: JURA, fontWeight: '500', fontSize: 14, lineHeight: 20 },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  claimButton: { borderRadius: 16, borderWidth: 1, paddingVertical: 14, alignItems: 'center' },
  claimButtonText: { fontFamily: BAKBAK, fontSize: 13 },

  // Not here yet
  heroCard: {
    marginHorizontal: 16,
    paddingTop: 22,
    paddingHorizontal: 20,
    paddingBottom: 18,
    borderRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 26,
    elevation: 8,
  },
  // The halo is clipped by its own layer so the card keeps its shadow on iOS.
  heroCardClip: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 24, overflow: 'hidden' },
  halo: { position: 'absolute', top: -46, right: -46, width: 140, height: 140, borderRadius: 70, borderWidth: 18 },
  heroKicker: { fontFamily: BAKBAK, fontSize: 11, letterSpacing: 1.5 },
  heroName: { fontFamily: BAKBAK, marginTop: 8 },
  heroLine: { fontFamily: JURA, fontWeight: '600', fontSize: 13.5, lineHeight: 19, marginTop: 6 },
  nudgeStrip: {
    marginTop: 16,
    borderRadius: 16,
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nudgeText: { flex: 1, fontFamily: JURA, fontWeight: '700', fontSize: 13, lineHeight: 16 },
  nudgeButton: { borderRadius: 100, paddingVertical: 10, paddingHorizontal: 16 },
  nudgeButtonText: { fontFamily: BAKBAK, fontSize: 13 },
  column: { paddingHorizontal: 20, paddingBottom: 40 },

  // Tabs
  band: { position: 'absolute', top: 0, left: 0, right: 0 },
  scroll: { flexGrow: 1 },
  pillRow: { height: 44, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  pill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)' },
  pillText: { fontFamily: JURA, fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  sheet: {
    ...readableSheet,
    flexGrow: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 56, height: 56, borderRadius: 18 },
  headerText: { flex: 1 },
  tabsName: { fontFamily: BAKBAK },
  subLine: { fontFamily: JURA, fontWeight: '500', fontSize: 12.5, marginTop: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  chipText: { fontFamily: JURA, fontSize: 12, fontWeight: '700' },
  tabBar: { flexDirection: 'row', marginTop: 18, borderRadius: 14, padding: 4, gap: 4 },
  tabButton: { flex: 1, borderRadius: 11, paddingVertical: 9, alignItems: 'center' },
  tabButtonActive: {
    shadowColor: '#B87E92',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tabText: { fontFamily: JURA, fontWeight: '700', fontSize: 13 },
  panel: { paddingTop: 6 },
  where: { fontFamily: JURA, fontWeight: '500', fontSize: 14, marginTop: 6 },
});
