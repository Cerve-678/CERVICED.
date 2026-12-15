// "How your loyalty card works", opened from the ⓘ at the top right of
// Promotions → Loyalty card (owner, 2026-12-15; wording approved the same day).
//
// One 17.5 story-second timeline (played by HowItWorksSheet), drawn with the
// artist's own card: it fills stamp by stamp. The paid visits stamp
// themselves (or, on a "By you" card, she stamps each from its booking), one
// is added by hand, the card fills, its reward comes off the
// next booking, and for an off-app visit she marks it given. The card is
// stacked once per stamp count and each copy fades in over the last, since
// LoyaltyCardView itself doesn't animate.
import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HowItWorksSheet, type HowItWorksPalette, type StoryAt, type StoryStep } from '../../components/HowItWorksSheet';
import type { LoyaltyCardLook, LoyaltyRewardType, LoyaltyStamping } from '../../types/loyalty';
import { LoyaltyCardView } from './LoyaltyCardView';
import { loyaltyRewardPhrase } from './loyaltyPresentation';

const FIRST_STEP: StoryStep = { start: 0, end: 3.5, caption: 'Pick a look, how many visits fill it, and what they get.' };
// Step 2 follows how stamps go on (owner, 2026-12-15).
const AUTO_STEP: StoryStep = { start: 3.5, end: 7, caption: 'A visit they book and pay for in the app stamps itself once the appointment’s done.' };
const MANUAL_STEP: StoryStep = { start: 3.5, end: 7, caption: 'You add each stamp yourself, from their booking or in Clientele.' };
const LATER_STEPS: readonly StoryStep[] = [
  { start: 7, end: 10, caption: 'Seen them outside the app? Open them in Clientele and tap Add a stamp for today.' },
  { start: 10, end: 14, caption: 'When the card’s full, the reward comes off their next booking with you. You pay for it, like a promo code.' },
  { start: 14, end: 17.5, caption: 'If that next visit is outside the app, give it to them in person and tap Mark reward given.' },
];
const STEPS: Record<LoyaltyStamping, readonly StoryStep[]> = {
  auto: [FIRST_STEP, AUTO_STEP, ...LATER_STEPS],
  manual: [FIRST_STEP, MANUAL_STEP, ...LATER_STEPS],
};

// When each stamp lands, for a card of `visits` stamps: the paid visits spread
// across step 2, the one before the last two is added by hand in step 3, and
// the last two fill the card in step 4.
function stampTimes(visits: number): number[] {
  const paid = Math.max(1, visits - 3);
  const times: number[] = [];
  for (let i = 0; i < paid; i++) times.push(paid === 1 ? 4 : 4 + (2.6 * i) / (paid - 1));
  times.push(8.0, 10.4, 11.0);
  return times.slice(0, visits);
}

export interface LoyaltyCardHowItWorksCard {
  look: LoyaltyCardLook;
  providerName: string;
  providerLogoUrl: string | null;
  profileTheme: string | null;
  accentColor: string | null;
  visitsRequired: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardCap: number | null;
  stamping: LoyaltyStamping;
}

export function LoyaltyCardHowItWorks({
  visible,
  P,
  card,
  onClose,
}: {
  visible: boolean;
  P: HowItWorksPalette;
  card: LoyaltyCardHowItWorksCard;
  onClose: () => void;
}) {
  const times = stampTimes(card.visitsRequired);
  const phrase = loyaltyRewardPhrase(card.rewardType, card.rewardValue, card.rewardCap);
  const cardProps = {
    look: card.look,
    providerName: card.providerName,
    providerLogoUrl: card.providerLogoUrl,
    profileTheme: card.profileTheme,
    accentColor: card.accentColor,
    visitsRequired: card.visitsRequired,
    rewardType: card.rewardType,
    rewardValue: card.rewardValue,
    rewardCap: card.rewardCap,
  };

  const renderStage = (at: StoryAt) => {
    const pop = (t: number) => ({
      opacity: at([t, t + 0.25], [0, 1]),
      transform: [{ scale: at([t, t + 0.25, t + 0.4], [0.985, 1.01, 1]) }],
    });
    const tag = (from: number, to: number) => ({
      opacity: at([from, from + 0.3, to - 0.3, to], [0, 1, 1, 0]),
      transform: [{ translateY: at([from, from + 0.3], [8, 0]) }],
    });
    const readyAt = 11.6;
    const tapRing = { opacity: at([15.2, 15.35, 15.7], [0, 0.6, 0]), transform: [{ scale: at([15.2, 15.7], [0.6, 1.5]) }] };
    const given = { opacity: at([15.6, 15.9], [0, 1]) };

    return (
      <View style={st.wrap}>
        <Animated.View style={[st.cardWrap, { opacity: at([0, 0.3], [0, 1]) }]}>
          <LoyaltyCardView {...cardProps} stamps={0} />
          {times.map((t, i) => (
            <Animated.View key={t} style={[StyleSheet.absoluteFill, pop(t)]} pointerEvents="none">
              <LoyaltyCardView {...cardProps} stamps={i + 1} />
            </Animated.View>
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, pop(readyAt)]} pointerEvents="none">
            <LoyaltyCardView {...cardProps} stamps={card.visitsRequired} rewardReady />
          </Animated.View>
        </Animated.View>

        {/* What happened, under the card: one line per step. */}
        <View style={st.tags}>
          <Animated.View style={[st.tag, { backgroundColor: P.card, borderColor: P.border }, tag(3.8, 7)]}>
            <Ionicons name={card.stamping === 'manual' ? 'calendar-outline' : 'card-outline'} size={12} color={P.text} />
            <Text style={[st.tagText, { color: P.text }]}>{card.stamping === 'manual' ? 'Add a stamp for this visit' : 'Paid in the app'}</Text>
          </Animated.View>
          <Animated.View style={[st.tag, { backgroundColor: P.card, borderColor: P.border }, tag(7.6, 10)]}>
            <Ionicons name="hand-left-outline" size={12} color={P.text} />
            <Text style={[st.tagText, { color: P.text }]}>Add a stamp for today</Text>
          </Animated.View>
          <Animated.View style={[st.tag, { backgroundColor: P.accent, borderColor: P.accent }, tag(12, 14)]}>
            <Ionicons name="pricetag-outline" size={12} color={P.onAccent} />
            <Text style={[st.tagText, { color: P.onAccent }]} numberOfLines={1}>{`${phrase.charAt(0).toUpperCase()}${phrase.slice(1)} off their next booking`}</Text>
          </Animated.View>
          <Animated.View style={[st.tag, { backgroundColor: P.accent, borderColor: P.accent }, tag(14.4, 17.5)]}>
            <Text style={[st.tagText, { color: P.onAccent }]}>Mark reward given</Text>
            <Animated.View style={given}>
              <Ionicons name="checkmark-circle" size={14} color={P.onAccent} />
            </Animated.View>
            <Animated.View style={[st.tapRing, { borderColor: P.text }, tapRing]} pointerEvents="none" />
          </Animated.View>
        </View>
      </View>
    );
  };

  return (
    <HowItWorksSheet
      visible={visible}
      P={P}
      heading="How your loyalty card works"
      steps={STEPS[card.stamping]}
      primaryLabel="Got it"
      onPrimary={onClose}
      onClose={onClose}
      renderStage={renderStage}
    />
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, padding: 14, justifyContent: 'center' },
  cardWrap: { position: 'relative' },
  // The tags take turns in one spot under the card.
  tags: { height: 34, marginTop: 14, alignItems: 'center', justifyContent: 'center' },
  tag: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 100,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  tagText: { fontSize: 12, fontWeight: '700' },
  tapRing: { position: 'absolute', alignSelf: 'center', left: '35%', width: 30, height: 30, borderRadius: 15, borderWidth: 2 },
});
