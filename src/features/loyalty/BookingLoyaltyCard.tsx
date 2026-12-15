// The artist's booking details: where this client is on her loyalty card,
// and (on a "By you" card) a button to stamp this visit once it has happened
// (owner, 2026-12-15; wording approved the same day). Nothing shows when her
// card is off, the booking isn't one of hers, or its service doesn't count.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { addLoyaltyStampForBooking, getBookingLoyalty } from '../../services/databaseService';
import type { BookingLoyalty } from '../../types/loyalty';
import { reportError } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';

interface Props {
  bookingId: string;
  /** Changes when the booking's status does, so a completed booking's own
   *  stamp shows without leaving the screen. */
  refreshKey: string;
  /** Accepted, and its day has come: a visit she can stamp. */
  visitHappened: boolean;
  colors: { card: string; text: string; sub: string; border: string; accent: string; onAccent: string };
}

export function BookingLoyaltyCard({ bookingId, refreshKey, visitHappened, colors: C }: Props) {
  const [loyalty, setLoyalty] = useState<BookingLoyalty | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // A slow answer for another booking can't land on this one.
  const forId = useRef(bookingId);

  const refresh = useCallback(() => {
    forId.current = bookingId;
    getBookingLoyalty(bookingId)
      .then(v => { if (forId.current === bookingId) setLoyalty(v); })
      .catch(e => reportError(e, 'BookingLoyaltyCard.load'));
  }, [bookingId]);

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
      <Text style={[st.title, { color: C.text }]}>{heading}</Text>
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
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 15 },
  sub: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 13, lineHeight: 18 },
  button: { borderRadius: 20, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  buttonText: { fontFamily: 'BakbakOne-Regular', fontSize: 14 },
});
