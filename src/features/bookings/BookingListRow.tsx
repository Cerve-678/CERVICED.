import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { ProviderLogoCircle } from '../providers/ProviderLogoCircle';
import * as Haptics from 'expo-haptics';
import { BookingStatus } from '../../contexts/BookingContext';
import { useTheme } from '../../contexts/ThemeContext';
import { formatBookingDate } from './presentation';
import { isDeclinedRequest } from './statusPresentation';
import { useTranslation } from '../../i18n';
import type { BookingCardProps } from './presentationTypes';

/**
 * Full-width list row for a booking — used where a screen needs a real
 * vertical list (e.g. Past Bookings) rather than the horizontal-scrolling
 * carousel `BookingCard` renders. Same data contract as `BookingCard` so the
 * two are interchangeable per-section.
 */
export const BookingListRow = React.memo<BookingCardProps>(
  ({ booking, onPress, isHighlighted = false, isRecentlyAdded = false }) => {
    const { isDarkMode, palette: P } = useTheme();
    const { t, tp } = useTranslation();
    const styles = useMemo(() => createStyles(isDarkMode, P), [isDarkMode, P]);
    // The highlight runs on the UI thread: it colours the card while the
    // Bookings list is still loading around it, so a busy JS thread must not
    // make it stutter.
    const highlight = useSharedValue(isHighlighted ? 1 : 0);

    useEffect(() => {
      if (!isHighlighted) return;

      const ease = Easing.inOut(Easing.ease);
      highlight.set(withSequence(
        withTiming(1, { duration: 300, easing: ease }),
        withDelay(2200, withTiming(0, { duration: 1000, easing: ease })),
      ));
    }, [highlight, isHighlighted]);

    // Only the colours it reads go to the UI thread, not the whole palette.
    const restBorder = isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const { accent, card, accentDim } = P;
    const highlightStyle = useAnimatedStyle(() => ({
      borderColor: interpolateColor(highlight.get(), [0, 1], [restBorder, accent]),
      backgroundColor: interpolateColor(highlight.get(), [0, 1], [card, accentDim]),
    }));

    const showStatusBadge =
      booking.status === BookingStatus.CANCELLED ||
      booking.status === BookingStatus.NO_SHOW ||
      booking.status === BookingStatus.PENDING ||
      booking.isPendingReschedule;

    const rescheduleAvailable = !!booking.isPendingReschedule && !!(booking as any).rescheduleRequest?.providerAvailableDates;
    const badgeText = useMemo(() => {
      if (booking.isPendingReschedule) {
        return rescheduleAvailable ? t('clientBooking.card.badge.available').toUpperCase() : t('clientBooking.card.badge.pending').toUpperCase();
      }
      if (booking.status === BookingStatus.PENDING) return 'AWAITING CONFIRMATION';
      if (isDeclinedRequest(booking)) return 'DECLINED';
      if (booking.status === BookingStatus.CANCELLED) return 'CANCELLED';
      if (booking.status === BookingStatus.NO_SHOW) return 'NO SHOW';
      return '';
    }, [booking, rescheduleAvailable, t]);

    const badgeColor = useMemo(() => {
      if (booking.isPendingReschedule) return P.accent;
      if (booking.status === BookingStatus.PENDING) return '#FF9500';
      if (booking.status === BookingStatus.CANCELLED) return '#F44336';
      if (booking.status === BookingStatus.NO_SHOW) return '#FF9800';
      return '#9E9E9E';
    }, [P.accent, booking.isPendingReschedule, booking.status]);

    // The reschedule badge sits on P.accent, whose contrasting text color is
    // theme-defined (one palette needs dark text on a pale accent); the other
    // badge colors are fixed hex literals where white always reads.
    const statusPillTextColor = booking.isPendingReschedule ? P.onAccent : '#fff';

    const handlePress = useCallback(() => {
      onPress(booking);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }, [booking, onPress]);

    const logoUri: string | undefined = typeof booking.providerImage === 'string'
      ? booking.providerImage
      : booking.providerImage?.uri;

    return (
      <PressableScale onPress={handlePress}>
        <Animated.View style={[styles.row, highlightStyle]}>
          <View style={styles.imageWrapper}>
            {logoUri ? (
              // Square, the same 1:1 shape as the circle, so the circle's framing fits.
              <ProviderLogoCircle providerId={booking.providerId} uri={logoUri} style={styles.logo} />
            ) : booking.providerImage ? (
              <Image source={booking.providerImage} style={styles.logo} contentFit="cover" transition={0} />
            ) : (
              <View style={[styles.logo, styles.fallbackLogo, { backgroundColor: P.accent }]}>
                <Text style={[styles.fallbackLogoText, { color: P.onAccent }]}>
                  {booking.providerName?.split(' ').map((word: string) => word[0]).slice(0, 2).join('').toUpperCase() || 'P'}
                </Text>
              </View>
            )}
            {isRecentlyAdded && booking.status === BookingStatus.UPCOMING && <View style={styles.recentlyAddedDot} />}
          </View>
          <View style={styles.info}>
            <View style={styles.infoTopRow}>
              <Text style={styles.providerName} numberOfLines={1}>{booking.providerName}</Text>
              {showStatusBadge && (
                <View style={[styles.statusPill, { backgroundColor: badgeColor }]}>
                  <Text style={[styles.statusPillText, { color: statusPillTextColor }]} numberOfLines={1}>{badgeText}</Text>
                </View>
              )}
            </View>
            <Text style={styles.serviceName} numberOfLines={1}>{booking.serviceName}</Text>
            {(booking.addOns?.length ?? 0) > 0 && (
              <Text style={styles.addOnText} numberOfLines={1}>{tp('clientBooking.card.addOns', booking.addOns!.length)}</Text>
            )}
            <View style={styles.appointmentTime}>
              <Text style={styles.appointmentDate}>{formatBookingDate(booking.bookingDate)}</Text>
              <Text style={styles.appointmentTimeText}> · {booking.bookingTime}</Text>
            </View>
            {booking.isPendingReschedule && (
              <View style={[styles.rescheduleBadge, { backgroundColor: badgeColor }]}>
                <Text style={styles.rescheduleBadgeText} numberOfLines={1}>
                  {rescheduleAvailable ? t('clientBooking.card.rescheduleAvailable') : t('clientBooking.card.reschedulePending')}
                </Text>
              </View>
            )}
          </View>
        </Animated.View>
      </PressableScale>
    );
  },
);

BookingListRow.displayName = 'BookingListRow';

const createStyles = (isDarkMode: boolean, P: ReturnType<typeof useTheme>['palette']) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 15, borderWidth: 1, padding: 10 },
  imageWrapper: { position: 'relative', marginRight: 12 },
  logo: { width: 60, height: 60, borderRadius: 12, backgroundColor: P.surface },
  fallbackLogo: { alignItems: 'center', justifyContent: 'center' },
  fallbackLogoText: { fontSize: 16, fontWeight: '800' },
  info: { flex: 1, minWidth: 0 },
  infoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  providerName: { flex: 1, fontSize: 14, fontWeight: 'bold', color: P.text, marginRight: 8 },
  serviceName: { fontSize: 12, color: P.sub, marginTop: 2 },
  addOnText: { fontSize: 11, color: P.sub, marginTop: 2 },
  appointmentTime: { flexDirection: 'row', alignItems: 'baseline', marginTop: 6 },
  appointmentDate: { fontSize: 12, fontWeight: '600', color: P.text },
  appointmentTimeText: { fontSize: 11, color: P.sub },
  statusPill: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, maxWidth: 130 },
  statusPillText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  rescheduleBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, marginTop: 6 },
  rescheduleBadgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3, color: P.onAccent },
  recentlyAddedDot: { position: 'absolute', top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: '#4CAF50', borderWidth: 2, borderColor: isDarkMode ? '#2C2C2E' : '#FFFFFF', zIndex: 10 },
});
