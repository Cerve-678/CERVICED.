// An artist's loyalty card on her page, above her price list: the card in her
// colours, the client's own stamps once they have some, and a button to keep
// it in Rewards before their first visit.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { getMyLoyaltyCardWith, getProviderLoyaltyCard, keepLoyaltyCard } from '../../services/databaseService';
import type { LoyaltyCardProgress, LoyaltyCardSettings } from '../../types/loyalty';
import { logger } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { LoyaltyCardView } from './LoyaltyCardView';
import { loyaltyOfferLine, loyaltyProgressLine, loyaltyStampHint } from './loyaltyPresentation';

/** What the page needs to draw the card. Null when there's no card to show. */
export interface ProviderPageLoyalty {
  card: LoyaltyCardSettings;
  /** The viewer's own card with her, once they have one. */
  progress: LoyaltyCardProgress | null;
  /** Shows Keep it in my Rewards. False for the artist herself and for a
   *  provider looking at someone else's page. */
  canKeep: boolean;
  keeping: boolean;
  keepError: string;
  onKeep: () => void;
}

/** Loads an artist's card and the viewer's progress on it. The returned
 *  object only changes when something on the card does, so the price list
 *  it rides along with doesn't redraw for nothing. */
export function useProviderPageLoyalty(
  providerId: string | null,
  options: { enabled: boolean; signedInClient: boolean },
): ProviderPageLoyalty | null {
  const { enabled, signedInClient } = options;
  const [card, setCard] = useState<LoyaltyCardSettings | null>(null);
  const [progress, setProgress] = useState<LoyaltyCardProgress | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [keepError, setKeepError] = useState('');

  useEffect(() => {
    if (!enabled || !providerId) { setCard(null); setProgress(null); return; }
    let cancelled = false;
    // A card that can't load is left off the page rather than shown broken.
    getProviderLoyaltyCard(providerId)
      .then(c => { if (!cancelled) setCard(c); })
      .catch(e => logger.warn('[loyalty] artist card did not load', e));
    if (signedInClient) {
      getMyLoyaltyCardWith(providerId)
        .then(p => { if (!cancelled) setProgress(p); })
        .catch(e => logger.warn('[loyalty] own card did not load', e));
    }
    return () => { cancelled = true; };
  }, [providerId, enabled, signedInClient]);

  const onKeep = useCallback(() => {
    if (!providerId || keeping) return;
    setKeeping(true);
    setKeepError('');
    keepLoyaltyCard(providerId)
      .then(() => getMyLoyaltyCardWith(providerId))
      .then(p => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setProgress(p);
      })
      .catch(e => setKeepError(toUserMessageAllowingDbGuard(e, 'It didn’t save to your Rewards. Try again.', 'ProviderPageLoyaltyCard.keep')))
      .finally(() => setKeeping(false));
  }, [providerId, keeping]);

  return useMemo(
    () => (card ? { card, progress, canKeep: signedInClient, keeping, keepError, onKeep } : null),
    [card, progress, signedInClient, keeping, keepError, onKeep],
  );
}

export interface ProviderPageLoyaltyCardProps {
  loyalty: ProviderPageLoyalty;
  providerName: string;
  providerLogoUrl: string | null;
  profileTheme: string | null;
  accentColor: string | null;
  /** The page's own ink colours, for the line under the card and the button. */
  text: string;
  sub: string;
  accent: string;
}

function ProviderPageLoyaltyCardImpl({
  loyalty,
  providerName,
  providerLogoUrl,
  profileTheme,
  accentColor,
  text,
  sub,
  accent,
}: ProviderPageLoyaltyCardProps) {
  const { card, progress } = loyalty;
  // A client mid-round sees their own deal; anyone else sees the card's.
  const terms = progress ?? card;
  const ready = progress?.readyRewardIds.length ?? 0;
  const line = progress
    ? loyaltyProgressLine(progress.stamps, progress.visitsRequired, progress.rewardType, progress.rewardValue, progress.rewardCap, ready, providerName)
    : loyaltyOfferLine(card.visitsRequired, card.rewardType, card.rewardValue, card.rewardCap);

  return (
    <View style={st.wrap}>
      <Text style={[st.label, { color: sub }]}>LOYALTY CARD</Text>
      <LoyaltyCardView
        look={card.look}
        providerName={providerName}
        providerLogoUrl={providerLogoUrl}
        profileTheme={profileTheme}
        accentColor={accentColor}
        visitsRequired={terms.visitsRequired}
        stamps={progress?.stamps ?? 0}
        rewardType={terms.rewardType}
        rewardValue={terms.rewardValue}
        rewardCap={terms.rewardCap}
        rewardReady={ready > 0}
      />
      <Text style={[st.line, { color: text }]}>{line}</Text>
      {progress ? (
        <Text style={[st.small, { color: sub }]}>{loyaltyStampHint(providerName, true)}</Text>
      ) : loyalty.canKeep ? (
        <>
          <TouchableOpacity
            onPress={loyalty.onKeep}
            disabled={loyalty.keeping}
            activeOpacity={0.7}
            accessibilityRole="button"
            style={[st.keepBtn, { borderColor: accent }]}
          >
            {loyalty.keeping
              ? <ActivityIndicator color={accent} />
              : <Text style={[st.keepText, { color: accent }]}>Keep it in my Rewards</Text>}
          </TouchableOpacity>
          {!!loyalty.keepError && <Text style={[st.small, { color: sub }]}>{loyalty.keepError}</Text>}
        </>
      ) : (
        <Text style={[st.small, { color: sub }]}>{loyaltyStampHint(providerName, false)}</Text>
      )}
    </View>
  );
}

export const ProviderPageLoyaltyCard = React.memo(ProviderPageLoyaltyCardImpl);

const st = StyleSheet.create({
  wrap: { marginBottom: 24, gap: 8 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  line: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  small: { fontSize: 12, lineHeight: 17 },
  keepBtn: { borderWidth: 1.5, borderRadius: 999, paddingVertical: 11, alignItems: 'center', marginTop: 4 },
  keepText: { fontSize: 14, fontWeight: '700' },
});
