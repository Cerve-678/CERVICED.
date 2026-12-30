import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import Icon from '../../components/IconLibrary';
import {
  getClientPointsBalance,
  getClientPointsHistory,
  getMyLoyaltyCards,
  ClientPointsLedgerEntry,
  ClientPointsReason,
} from '../../services/databaseService';
import type { LoyaltyCardProgress } from '../../types/loyalty';
import { LoyaltyCardView } from '../../features/loyalty/LoyaltyCardView';
import { loyaltyProgressLine } from '../../features/loyalty/loyaltyPresentation';
import { timeAgo } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

const EARN_WAYS = [
  { icon: 'event-available', get label() { return tr('clientAccount.points.earn.booking'); }, points: '+2 pts', desc: 'Every completed appointment' },
  { icon: 'star', get label() { return tr('clientAccount.points.earn.review'); }, points: '+2 pts', desc: 'After each booking' },
  { icon: 'auto-awesome', get label() { return tr('clientAccount.points.earn.firstReview'); }, points: '+50 pts', desc: 'One-time bonus for your first review' },
  { icon: 'emoji-events', get label() { return tr('clientAccount.points.earn.firstBooking'); }, points: '+100 pts', desc: 'One-time welcome bonus' },
  { icon: 'cake', get label() { return tr('clientAccount.points.earn.birthday'); }, points: '+50 pts', desc: 'On your birthday' },
];

const REASON_LABEL: Record<ClientPointsReason, string> = {
  booking_completed: 'Completed a booking',
  review_left: 'Left a review',
  first_review: 'First review bonus',
  first_booking: 'First booking bonus',
  birthday_bonus: 'Birthday bonus',
  profile_completed: 'Completed your profile',
  returning_client: 'Booked with them again',
};

export default function PointsScreen({ navigation }: any) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { theme, palette: P } = useTheme();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [balance, setBalance] = useState(0);
  const [history, setHistory] = useState<ClientPointsLedgerEntry[]>([]);
  // Artists' loyalty cards. Loaded alongside points but on their own, so one
  // failing never hides the other.
  const [cards, setCards] = useState<LoyaltyCardProgress[]>([]);
  const [cardsError, setCardsError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getMyLoyaltyCards()
        .then(c => { if (!cancelled) { setCards(c); setCardsError(false); } })
        .catch(error => {
          if (cancelled) return;
          logger.error('Failed to load loyalty cards:', error);
          setCardsError(true);
        });
      // Coming back to this screen keeps the balance on show while it
      // refreshes; only the first load shows the spinner. It isn't remembered
      // between visits (stores/lastShown) on purpose: a balance just spent at
      // checkout must never show its old figure, even for a moment.
      const load = async () => {
        try {
          const [balanceResult, historyResult] = await Promise.all([
            getClientPointsBalance(),
            getClientPointsHistory(5),
          ]);
          if (cancelled) return;
          setBalance(balanceResult);
          setHistory(historyResult);
          setLoadError(false);
        } catch (error) {
          if (cancelled) return;
          logger.error('Failed to load points balance/history:', error);
          setLoadError(true);
        } finally {
          if (!cancelled) setLoading(false);
        }
      };
      load();
      return () => { cancelled = true; };
    }, [])
  );

  return (
    <ThemedBackground style={styles.bg}>
      <FocusAwareStatusBar barStyle={theme.statusBar} />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
          activeOpacity={0.7}
        >
          <Text style={[styles.backArrow, { color: P.text }]}>{'←'}</Text>
        </TouchableOpacity>

        <Text style={[styles.title, { color: P.text }]}>{tr('clientAccount.points.title')}</Text>
        <Text style={[styles.subtitle, { color: P.sub }]}>
          {tr('clientAccount.points.subtitle')}
        </Text>

        {/* Balance card */}
        <View style={[styles.balanceCard, {
          backgroundColor: P.accentDim,
          borderColor: P.border,
        }]}>
          <Text style={[styles.balanceLabel, { color: P.accentText }]}>YOUR BALANCE</Text>
          {loading ? (
            <ActivityIndicator color={P.accentText} style={{ marginVertical: 14 }} />
          ) : (
            <Text style={[styles.balanceNum, { color: P.text }]}>{balance.toLocaleString()}</Text>
          )}
          {!loading && <Text style={[styles.balancePts, { color: P.accentText }]}>{tr('clientAccount.points.pointsUnit')}</Text>}
          <Text style={[styles.balanceHint, { color: P.sub }]}>
            {loadError
              ? tr('clientAccount.points.balanceError')
              : !loading && balance === 0
                ? 'Make your first booking to start earning'
                : ' '}
          </Text>
        </View>

        {/* Artists' loyalty cards (features/loyalty) */}
        {(cards.length > 0 || cardsError) && (
          <>
            <Text style={[styles.section, { color: P.accentText }]}>YOUR CARDS</Text>
            {cardsError && cards.length === 0 ? (
              <Text style={[styles.rowDesc, { color: P.sub, marginBottom: 16 }]}>
                Your loyalty cards couldn’t load. Come back to this page to try again.
              </Text>
            ) : (
              cards.map(card => (
                <View key={card.membershipId} style={styles.cardWrap}>
                  <LoyaltyCardView
                    look={card.look}
                    providerName={card.providerName}
                    providerLogoUrl={card.providerLogoUrl}
                    profileTheme={card.profileTheme}
                    accentColor={card.accentColor}
                    visitsRequired={card.visitsRequired}
                    stamps={card.stamps}
                    rewardType={card.rewardType}
                    rewardValue={card.rewardValue}
                    rewardCap={card.rewardCap}
                    rewardReady={card.readyRewardIds.length > 0}
                  />
                  <Text style={[styles.cardLine, { color: P.sub }]}>
                    {loyaltyProgressLine(card.stamps, card.visitsRequired, card.rewardType, card.rewardValue, card.rewardCap, card.readyRewardIds.length, card.providerName)}
                  </Text>
                </View>
              ))
            )}
          </>
        )}

        {/* How to earn */}
        <Text style={[styles.section, { color: P.accentText }]}>HOW TO EARN</Text>
        {EARN_WAYS.map(way => (
          <View
            key={way.label}
            style={[styles.row, { backgroundColor: P.card, borderColor: P.border }]}
          >
            <View style={[styles.iconWrap, { backgroundColor: P.iconBg }]}>
              <Icon name={way.icon} size={20} color={P.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: P.text }]}>{way.label}</Text>
              <Text style={[styles.rowDesc, { color: P.sub }]}>{way.desc}</Text>
            </View>
            <Text style={[styles.pts, { color: P.accentText }]}>{way.points}</Text>
          </View>
        ))}

        {/* Recent activity */}
        <Text style={[styles.section, { color: P.accentText, marginTop: 24 }]}>RECENT ACTIVITY</Text>
        {history.length === 0 ? (
          <Text style={[styles.rowDesc, { color: P.sub, marginBottom: 8 }]}>
            {loadError ? tr('clientAccount.points.activityError') : tr('clientAccount.points.noActivity')}
          </Text>
        ) : (
          history.map(entry => (
            <View key={entry.id} style={[styles.row, { backgroundColor: P.card, borderColor: P.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: P.text }]}>{REASON_LABEL[entry.reason]}</Text>
                <Text style={[styles.rowDesc, { color: P.sub }]}>{timeAgo(entry.created_at)}</Text>
              </View>
              <Text style={[styles.pts, { color: P.accentText }]}>+{entry.delta} pts</Text>
            </View>
          ))
        )}

        <Text style={[styles.note, { color: P.sub }]}>
          Points never expire while your account is active.
        </Text>
      </ScrollView>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  scroll: { paddingHorizontal: 24 },
  backBtn: { marginBottom: 24 },
  backArrow: { fontSize: 22, fontWeight: '900' },
  title: { fontFamily: 'BakbakOne-Regular', fontSize: 28, letterSpacing: 1, marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: 24, lineHeight: 20 },
  balanceCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    marginBottom: 28,
    gap: 4,
  },
  balanceLabel: { fontSize: 11, letterSpacing: 2 },
  balanceNum: { fontSize: 52, letterSpacing: 2, lineHeight: 60 },
  balancePts: { fontSize: 14, letterSpacing: 1 },
  balanceHint: { fontSize: 12, marginTop: 6 },
  section: { fontSize: 12, letterSpacing: 2, marginBottom: 12 },
  cardWrap: { marginBottom: 20 },
  cardLine: { fontSize: 12, lineHeight: 17, marginTop: 8, paddingHorizontal: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 14,
    borderWidth: 0.5,
    marginBottom: 10,
  },
  iconWrap: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowDesc: { fontSize: 11, marginTop: 2 },
  pts: { fontSize: 13, letterSpacing: 0.5 },
  note: {
    
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 24,
  },
});
