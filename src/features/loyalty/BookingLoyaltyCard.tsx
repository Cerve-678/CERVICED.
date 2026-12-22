// The artist's booking details: where this client is on her loyalty card,
// and (on a "By you" card) a button to stamp this visit once it has happened
// (owner, 2026-12-15; wording approved the same day). Nothing shows when her
// card is off, the booking isn't one of hers, or its service doesn't count.
// The card itself is drawn in her look and colours (owner, 2026-12-18), on the
// terms of the client's round when they have one, else on her card's terms.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import {
  addLoyaltyStampForBooking,
  getBookingLoyalty,
  getClientLoyaltyCard,
  getMyLoyaltyCard,
  getMyProviderProfile,
} from '../../services/databaseService';
import type { BookingLoyalty, LoyaltyCardLook, LoyaltyRewardType } from '../../types/loyalty';
import { reportError } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { LoyaltyCardView } from './LoyaltyCardView';

/** What the card looks like: her look and colours, and the round's terms. */
interface CardDesign {
  look: LoyaltyCardLook;
  providerName: string;
  logoUrl: string | null;
  profileTheme: string | null;
  accentColor: string | null;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardCap: number | null;
  rewardReady: boolean;
}

/** The design, best-effort: without it the card falls back to a text line. */
async function loadDesign(clientId: string | null): Promise<CardDesign | null> {
  const [progress, card, profile] = await Promise.all([
    clientId
      ? getClientLoyaltyCard(clientId).catch(e => { reportError(e, 'BookingLoyaltyCard.progress'); return null; })
      : Promise.resolve(null),
    getMyLoyaltyCard().catch(e => { reportError(e, 'BookingLoyaltyCard.card'); return null; }),
    getMyProviderProfile().catch(e => { reportError(e, 'BookingLoyaltyCard.profile'); return null; }),
  ]);
  if (progress) {
    return {
      look: progress.look,
      providerName: progress.providerName,
      logoUrl: progress.providerLogoUrl,
      profileTheme: progress.profileTheme,
      accentColor: progress.accentColor,
      rewardType: progress.rewardType,
      rewardValue: progress.rewardValue,
      rewardCap: progress.rewardCap,
      rewardReady: progress.readyRewardIds.length > 0,
    };
  }
  if (!card || !profile) return null;
  return {
    look: card.look,
    providerName: profile.display_name ?? '',
    logoUrl: profile.logo_url ?? null,
    profileTheme: profile.profile_theme ?? null,
    accentColor: profile.accent_color ?? null,
    rewardType: card.rewardType,
    rewardValue: card.rewardValue,
    rewardCap: card.rewardCap,
    rewardReady: false,
  };
}

interface Props {
  bookingId: string;
  /** The booking's client, for where they are on their own round. */
  clientId: string | null;
  /** Changes when the booking's status does, so a completed booking's own
   *  stamp shows without leaving the screen. */
  refreshKey: string;
  /** Accepted, and its day has come: a visit she can stamp. */
  visitHappened: boolean;
  colors: { card: string; text: string; sub: string; border: string; accent: string; onAccent: string };
  /** Tapping the card opens her own Loyalty card screen (owner, 2026-12-22). */
  onOpenCard: () => void;
}

export function BookingLoyaltyCard({ bookingId, clientId, refreshKey, visitHappened, colors: C, onOpenCard }: Props) {
  const [loyalty, setLoyalty] = useState<BookingLoyalty | null>(null);
  const [design, setDesign] = useState<CardDesign | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // A slow answer for another booking can't land on this one.
  const forId = useRef(bookingId);

  const refresh = useCallback(() => {
    forId.current = bookingId;
    getBookingLoyalty(bookingId)
      .then(v => { if (forId.current === bookingId) setLoyalty(v); })
      .catch(e => reportError(e, 'BookingLoyaltyCard.load'));
    void loadDesign(clientId).then(d => { if (forId.current === bookingId) setDesign(d); });
  }, [bookingId, clientId]);

  useEffect(() => { refresh(); }, [refresh, refreshKey]);

  const stamp = async () => {
    setBusy(true);
    setMessage('');
    try {
      await addLoyaltyStampForBooking(bookingId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      refresh();
    } catch (e) {
      setMessage(toUserMessageAllowingDbGuard(e, 'The stamp didn’t save. Try again.', 'BookingLoyaltyCard.stamp'));
    } finally {
      setBusy(false);
    }
  };

  if (!loyalty || !loyalty.serviceCounts) return null;

  const heading = loyalty.stamps > 0
    ? `Loyalty card · ${loyalty.stamps} of ${loyalty.visitsRequired}`
    : 'Loyalty card · no stamps yet';

  return (
    <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
      <TouchableOpacity
        onPress={() => { Haptics.selectionAsync().catch(() => {}); onOpenCard(); }}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`${heading}. Open your loyalty card`}
        style={st.open}
      >
        <View style={st.titleRow}>
          <Text style={[st.title, st.titleText, { color: C.text }]}>{design ? 'Loyalty card' : heading}</Text>
          <Ionicons name="chevron-forward" size={16} color={C.sub} />
        </View>
        {design && (
          <LoyaltyCardView
            look={design.look}
            providerName={design.providerName}
            providerLogoUrl={design.logoUrl}
            profileTheme={design.profileTheme}
            accentColor={design.accentColor}
            visitsRequired={loyalty.visitsRequired}
            stamps={loyalty.stamps}
            rewardType={design.rewardType}
            rewardValue={design.rewardValue}
            rewardCap={design.rewardCap}
            rewardReady={design.rewardReady}
          />
        )}
      </TouchableOpacity>
      {loyalty.stamped ? (
        <Text style={[st.sub, { color: C.sub }]}>Stamped for this visit</Text>
      ) : loyalty.stamping === 'auto' ? (
        <Text style={[st.sub, { color: C.sub }]}>Stamps itself once the appointment’s done</Text>
      ) : visitHappened ? (
        <TouchableOpacity
          onPress={() => void stamp()}
          disabled={busy}
          activeOpacity={0.7}
          accessibilityRole="button"
          style={[st.button, { backgroundColor: C.accent }]}
        >
          {busy
            ? <ActivityIndicator color={C.onAccent} />
            : <Text style={[st.buttonText, { color: C.onAccent }]}>Add a stamp for this visit</Text>}
        </TouchableOpacity>
      ) : null}
      {!!message && <Text style={[st.sub, { color: C.text }]}>{message}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, gap: 8 },
  open: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  titleText: { flex: 1 },
  sub: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 13, lineHeight: 18 },
  button: { borderRadius: 20, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  buttonText: { fontFamily: 'BakbakOne-Regular', fontSize: 14 },
});
