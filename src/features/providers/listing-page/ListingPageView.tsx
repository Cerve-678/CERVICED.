import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tr, useTranslation } from '../../../i18n';
import { useTheme } from '../../../contexts/ThemeContext';
import type { AppTheme } from '../../../constants/theme';
import { ThemedBackground } from '../../../components/ThemedBackground';
import { recordProviderStat } from '../../../services/databaseService';
import type { DirectoryListingDetail } from '../../../services/directoryListingService';
import { logger } from '../../../utils/logger';
import { openExternalBookingPage } from '../externalBookingLink';
import {
  listingAsksDidYouBook,
  listingInstagramUrl,
  listingLink,
  type ListingLink,
} from '../directoryListings';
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
// colours and dark mode rather than a provider theme. Every listing uses the
// one design, the ticket (TicketDesign.tsx; owner, 2026-12-22: "all non
// cerviced users use the same design").

const BAKBAK = 'BakbakOne-Regular';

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
  const link = listingLink(provider.website);
  const instagramUrl = listingInstagramUrl(provider.instagram);

  const [nudgePending, setNudgePending] = useState(false);
  const [nudgeSent, setNudgeSent] = useState(false);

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

      <View
        style={[styles.footer, { backgroundColor: P.bg, paddingBottom: insets.bottom + 16, borderTopColor: P.sep }]}
      >
        <TouchableOpacity style={[styles.claimButton, { borderColor: P.border }]} onPress={onClaim} activeOpacity={0.85}>
          <Text style={[styles.claimButtonText, { color: P.text }]}>{tr('discover.profile.claimIt')}</Text>
        </TouchableOpacity>
      </View>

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
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  claimButton: { borderRadius: 16, borderWidth: 1, paddingVertical: 14, alignItems: 'center' },
  claimButtonText: { fontFamily: BAKBAK, fontSize: 13 },
});
