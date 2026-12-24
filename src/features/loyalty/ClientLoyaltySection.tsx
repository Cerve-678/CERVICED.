// The artist's client sheet (Clientele): her card with this client, a stamp
// by hand for a visit the app never saw, and "Mark reward given" when the
// reward was given in person. Messages show inline: this sits inside a Modal,
// where a toast would be hidden behind it.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  addLoyaltyStampByHand,
  getClientLoyaltyCard,
  markLoyaltyRewardGiven,
} from '../../services/databaseService';
import type { LoyaltyCardProgress, LoyaltyCardSettings } from '../../types/loyalty';
import { reportError } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { LoyaltyCardView } from './LoyaltyCardView';
import { loyaltyRewardPhrase } from './loyaltyPresentation';

export interface LoyaltyArtist {
  card: LoyaltyCardSettings;
  providerName: string;
  logoUrl: string | null;
  profileTheme: string | null;
  accentColor: string | null;
}

interface Props {
  clientId: string;
  clientFirstName: string;
  artist: LoyaltyArtist;
  colours: { text: string; sub: string; card: string; accent: string; onAccent: string };
}

type Load = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; value: LoyaltyCardProgress | null };

function formatDay(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function ClientLoyaltySection({ clientId, clientFirstName, artist, colours: C }: Props) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [busy, setBusy] = useState<'stamp' | 'given' | null>(null);
  const [message, setMessage] = useState('');
  // A slow answer for the last client opened can't land on this one.
  const forId = useRef(clientId);

  const refresh = useCallback(() => {
    forId.current = clientId;
    setLoad({ state: 'loading' });
    getClientLoyaltyCard(clientId)
      .then(v => { if (forId.current === clientId) setLoad({ state: 'ready', value: v }); })
      .catch(e => {
        if (forId.current !== clientId) return;
        setLoad({ state: 'failed' });
        reportError(e, 'ClientLoyaltySection.load');
      });
  }, [clientId]);

  useEffect(() => { setMessage(''); refresh(); }, [refresh]);

  const addStamp = async () => {
    setBusy('stamp');
    setMessage('');
    try {
      await addLoyaltyStampByHand(clientId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMessage(`Stamp added. ${clientFirstName} has been told.`);
      refresh();
    } catch (e) {
      setMessage(toUserMessageAllowingDbGuard(e, 'The stamp didn’t save. Try again.', 'ClientLoyaltySection.addStamp'));
    } finally {
      setBusy(null);
    }
  };

  const markGiven = async (rewardId: string) => {
    setBusy('given');
    setMessage('');
    try {
      await markLoyaltyRewardGiven(rewardId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setMessage('Marked as given. Their next card has started.');
      refresh();
    } catch (e) {
      setMessage(toUserMessageAllowingDbGuard(e, 'That didn’t save. Try again.', 'ClientLoyaltySection.markGiven'));
    } finally {
      setBusy(null);
    }
  };

  if (load.state === 'loading') {
    return <View style={st.center}><ActivityIndicator color={C.accent} /></View>;
  }
  if (load.state === 'failed') {
    return (
      <TouchableOpacity onPress={refresh} activeOpacity={0.7} style={st.center}>
        <Text style={[st.small, { color: C.sub }]}>Their loyalty card couldn’t load. Tap to try again.</Text>
      </TouchableOpacity>
    );
  }

  const progress = load.value;
  const terms = progress ?? artist.card;
  const ready = progress?.readyRewardIds ?? [];
  const phrase = loyaltyRewardPhrase(terms.rewardType, terms.rewardValue, terms.rewardCap);
  const status = ready.length > 0
    ? `Their ${phrase} reward is ready. It comes off their next booking with you in the app.`
    : progress
      ? `${progress.stamps} of ${progress.visitsRequired}.${progress.lastStampedOn ? ` Last stamp ${formatDay(progress.lastStampedOn)}${progress.lastStampSource === 'manual' ? ', added by you' : ', from a booking'}.` : ''}`
      : artist.card.stamping === 'manual'
        ? 'No stamps yet.'
        : 'No stamps yet. Visits booked through CERVICED stamp themselves.';

  return (
    <View style={[st.block, { backgroundColor: C.card }]}>
      <LoyaltyCardView
        look={artist.card.look}
        providerName={artist.providerName}
        providerLogoUrl={artist.logoUrl}
        profileTheme={artist.profileTheme}
        accentColor={artist.accentColor}
        visitsRequired={terms.visitsRequired}
        stamps={progress?.stamps ?? 0}
        rewardType={terms.rewardType}
        rewardValue={terms.rewardValue}
        rewardCap={terms.rewardCap}
        rewardReady={ready.length > 0}
        compact
      />
      <Text style={[st.status, { color: C.text }]}>{status}</Text>

      {ready.length > 0 && (
        <>
          <Text style={[st.small, { color: C.sub }]}>
            Seeing them outside the app? Give it to them in person and mark it here.
          </Text>
          <TouchableOpacity
            onPress={() => void markGiven(ready[0]!)}
            disabled={busy !== null}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={[st.btn, { backgroundColor: C.accent }]}
          >
            {busy === 'given'
              ? <ActivityIndicator color={C.onAccent} />
              : <Text style={[st.btnText, { color: C.onAccent }]}>Mark reward given</Text>}
          </TouchableOpacity>
        </>
      )}

      {/* Off still lets a client finish the card they started
          (owner, 2026-12-24); the database holds the same rule. */}
      {(artist.card.isActive || (progress?.stamps ?? 0) > 0) && (
        <TouchableOpacity
          onPress={() => void addStamp()}
          disabled={busy !== null}
          activeOpacity={0.7}
          accessibilityRole="button"
          style={[st.btn, ready.length > 0
            ? { borderWidth: 1.5, borderColor: C.accent }
            : { backgroundColor: C.accent }]}
        >
          {busy === 'stamp'
            ? <ActivityIndicator color={ready.length > 0 ? C.accent : C.onAccent} />
            : <Text style={[st.btnText, { color: ready.length > 0 ? C.accent : C.onAccent }]}>Add a stamp for today</Text>}
        </TouchableOpacity>
      )}
      <Text style={[st.small, { color: C.sub }]}>
        {artist.card.stamping === 'manual'
          ? 'One stamp a day, and each one shows who added it.'
          : 'For a visit the app didn’t see. One stamp a day, and each one shows who added it.'}
      </Text>
      {!!message && <Text style={[st.status, { color: C.text }]}>{message}</Text>}
    </View>
  );
}

const st = StyleSheet.create({
  block: { borderRadius: 14, padding: 12, gap: 10 },
  center: { paddingVertical: 20, alignItems: 'center' },
  status: { fontSize: 13, lineHeight: 18 },
  small: { fontSize: 12, lineHeight: 17 },
  btn: { borderRadius: 999, paddingVertical: 11, alignItems: 'center' },
  btnText: { fontSize: 14, fontWeight: '700' },
});
