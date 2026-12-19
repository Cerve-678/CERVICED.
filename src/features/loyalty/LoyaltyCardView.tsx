// The card itself, in the artist's colours, in either look she picked:
// Stamps (numbered circles ticked off) or Her mark (her initial, or her logo,
// pressed in like ink). Used in the client's Rewards, in her
// setup preview and on her client sheet.
import React, { memo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { LoyaltyCardLook, LoyaltyRewardType } from '../../types/loyalty';
import { withAlpha } from '../../constants/providerThemes';
import { loyaltyCardColours, loyaltyMarkInitial, loyaltyOfferLine, loyaltyRewardPhrase } from './loyaltyPresentation';

import { withScriptRoom } from '../providers/heroes/scriptRoom';
export interface LoyaltyCardViewProps {
  look: LoyaltyCardLook;
  providerName: string;
  providerLogoUrl?: string | null;
  profileTheme: string | null;
  accentColor: string | null;
  visitsRequired: number;
  stamps: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardCap?: number | null;
  /** A reward is waiting: every circle shows filled. */
  rewardReady?: boolean;
  /** Smaller, for list rows. */
  compact?: boolean;
}

// A slight tilt per stamp, so pressed-in marks look hand-stamped.
const TILTS: readonly string[] = ['-9deg', '6deg', '-3deg', '11deg', '-6deg', '4deg', '-11deg', '8deg', '-2deg', '7deg'];

function LoyaltyCardViewImpl({
  look,
  providerName,
  providerLogoUrl,
  profileTheme,
  accentColor,
  visitsRequired,
  stamps,
  rewardType,
  rewardValue,
  rewardCap = null,
  rewardReady = false,
  compact = false,
}: LoyaltyCardViewProps) {
  const colours = loyaltyCardColours(look, profileTheme, accentColor);
  const filled = rewardReady ? visitsRequired : Math.min(stamps, visitsRequired);
  const size = compact ? 18 : visitsRequired > 8 ? 22 : 28;
  const phrase = loyaltyRewardPhrase(rewardType, rewardValue, rewardCap);
  const offer = loyaltyOfferLine(visitsRequired, rewardType, rewardValue, rewardCap);
  const initial = loyaltyMarkInitial(providerName);

  const circles = Array.from({ length: visitsRequired }, (_, i) => {
    const on = i < filled;
    const last = i === visitsRequired - 1;
    if (look === 'mark') {
      return (
        <View
          key={i}
          style={[
            st.circle,
            { width: size, height: size, borderRadius: size / 2 },
            on
              ? { borderWidth: 2, borderColor: colours.stampInk, transform: [{ rotate: TILTS[i % TILTS.length] ?? '0deg' }] }
              : { borderWidth: 1, borderColor: withAlpha(colours.ink, 0.2) },
          ]}
        >
          {on && (providerLogoUrl ? (
            <Image
              source={{ uri: providerLogoUrl }}
              fadeDuration={0}
              style={{ width: size - 8, height: size - 8, borderRadius: (size - 8) / 2, opacity: 0.85 }}
            />
          ) : (
            <Text style={withScriptRoom([st.markLetter, { color: colours.stampInk, fontSize: size * 0.72, lineHeight: size * 0.95 }])}>
              {initial}
            </Text>
          ))}
          {!on && last && <Text style={[st.small, { color: withAlpha(colours.ink, 0.5), fontSize: size * 0.4 }]}>♡</Text>}
        </View>
      );
    }
    return (
      <View
        key={i}
        style={[
          st.circle,
          { width: size, height: size, borderRadius: size / 2 },
          on
            ? { backgroundColor: colours.stampFill }
            : { borderWidth: 1.5, borderStyle: 'dashed', borderColor: withAlpha(colours.ink, 0.5) },
        ]}
      >
        <Text style={[st.small, { color: on ? colours.stampInk : colours.ink, fontSize: size * 0.4 }]}>
          {on ? '✓' : last ? '♡' : String(i + 1)}
        </Text>
      </View>
    );
  });

  return (
    <LinearGradient
      colors={colours.background}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[st.card, compact && st.cardCompact]}
      accessibilityRole="image"
      accessibilityLabel={`${providerName} loyalty card, ${filled} of ${visitsRequired} stamps. ${offer}`}
    >
      <View style={st.top}>
        <Text
          style={[look === 'mark' ? st.nameMark : st.name, compact && st.nameCompact, { color: colours.ink }]}
          numberOfLines={1}
        >
          {look === 'mark' ? providerName.toLowerCase() : providerName}
        </Text>
        {!compact && (
          <Text style={[st.count, { color: colours.ink }]}>{filled} of {visitsRequired}</Text>
        )}
      </View>
      <View style={[st.row, { gap: compact ? 4 : 6 }]}>{circles}</View>
      {!compact && (
        <Text style={[st.offer, { color: colours.ink }]} numberOfLines={1}>
          {rewardReady ? `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)} is ready.` : offer}
        </Text>
      )}
    </LinearGradient>
  );
}

export const LoyaltyCardView = memo(LoyaltyCardViewImpl);

const st = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, gap: 14, minHeight: 150, justifyContent: 'space-between' },
  cardCompact: { padding: 10, gap: 6, minHeight: 0, borderRadius: 12 },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  name: { fontFamily: 'Prata-Regular', fontSize: 17, flexShrink: 1 },
  nameMark: { fontSize: 16, fontWeight: '500', letterSpacing: -0.6, flexShrink: 1 },
  nameCompact: { fontSize: 13 },
  count: { fontSize: 12, fontWeight: '600', opacity: 0.85 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  small: { fontWeight: '700' },
  markLetter: { fontFamily: 'MrsSaintDelafield-Regular', textAlign: 'center' },
  offer: { fontFamily: 'Prata-Regular', fontSize: 13 },
});
