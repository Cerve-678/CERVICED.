import React, { useState, useCallback, useMemo } from 'react';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Modal,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { AnimatedEllipsis } from '../../components/AnimatedEllipsis';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle as SvgCircle } from 'react-native-svg';
import Icon from '../../components/IconLibrary';
import DynamicText from '../../components/DynamicText';
import { FLOATING_TAB_BAR_CLEARANCE } from '../../components/IslandPillTabBar';
import { useTranslation } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useRegistration } from '../../contexts/RegistrationContext';
import { useTheme } from '../../contexts/ThemeContext';
import {
  isBiometricAvailable,
  isBiometricEnabled,
  getBiometricLabel,
  enableBiometric,
  disableBiometric,
  authenticateWithBiometrics,
} from '../../services/biometricService';
import { getCurrentRefreshToken, getProviderDisplayNameByUserId, providerHasBookingsToDo } from '../../services/databaseService';
import { TodoMark } from '../../components/TodoMark';
import { logger } from '../../utils/logger';
import { useUnreadNotificationCount } from '../../features/notifications/useUnreadNotificationCount';
import { OFFERS_ENABLED } from '../../constants/featureFlags';
import { useIsCervicedAdmin } from '../../features/admin/useIsCervicedAdmin';
import { dobToParts } from '../../utils/dateUtils';
import { openLegalPage } from '../../utils/legalPage';
import { openAboutPage } from '../../utils/aboutPage';
import { FullCervicedLockedSheet } from '../../features/providers/FullCervicedLockedSheet';
import { readableDialog } from '../../constants/readableWidth';

// ─── Brand palette (unchanged — provider hat's real theme.ts values) ─────────
const LIGHT = {
  bg:        '#F5F1EC',
  surface:   '#EDE8E2',
  card:      '#FFFFFF',
  accent:    '#5C4033', onAccent: '#FFFFFF',
  accentText:'#5C4033',
  ice:       '#FFFFFF',
  text:      '#000000',
  sub:       '#7E6667',
  border:    'rgba(126,102,103,0.14)',
  sep:       'rgba(126,102,103,0.08)',
  iconBg:    'rgba(92,64,51,0.12)',
  shadow:    'rgba(92,64,51,0.16)',
};
const DARK = {
  bg:        '#1A1815',
  surface:   '#201D1A',
  card:      '#252220',
  accent:    '#AF9197', onAccent: '#1A1815',
  // Lighter than `accent` — that muted dusty rose reads as faint/hard to read
  // when it's the color of small TEXT (rowTitle, ring-badge initials) against
  // the near-black dark cards, even though it's fine as an icon/fill color.
  accentText:'#D9AEB6',
  ice:       '#FFFFFF',
  text:      '#F0ECE7',
  sub:       '#7E6667',
  border:    'rgba(126,102,103,0.18)',
  sep:       'rgba(126,102,103,0.10)',
  iconBg:    'rgba(175,145,151,0.10)',
  shadow:    'rgba(0,0,0,0.30)',
};

// ── Simple settings row (My Business dropped — see MyBusinessCarousel below;
//    used by Account / Accessibility & Support / App Info & Legal) ──────────

interface SettingsOptionProps {
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  P: typeof LIGHT;
  danger?: boolean;
  /** Shown, but part of the full CERVICED experience: a lock replaces the chevron. */
  locked?: boolean;
  /** Something still filling in: the subtitle gets a stepping "…". */
  inProgress?: boolean;
}

const SettingsOption = React.memo(({ icon, title, subtitle, onPress, P, danger, locked, inProgress }: SettingsOptionProps) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      style={[styles.row, locked && { opacity: 0.6 }]}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={locked ? t('providerAccount.a11y.locked', { title, subtitle }) : undefined}
    >
      <View style={styles.rowLeft}>
        <View style={styles.rowIcon}>
          <Icon name={icon} size={17} color={danger ? P.accent : P.sub} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, { color: danger ? P.accentText : P.text }]}>{title}</Text>
          <Text style={[styles.rowSub, { color: P.sub }]}>{subtitle}{inProgress ? <AnimatedEllipsis /> : null}</Text>
        </View>
      </View>
      {locked
        ? <Icon name="lock" size={14} color={P.sub} />
        : <Icon name="chevron-right" size={14} color={P.sub} style={{ opacity: 0.4 }} />}
    </TouchableOpacity>
  );
});
SettingsOption.displayName = 'SettingsOption';

// ── My Business carousel card ───────────────────────────────────────────────

interface CarouselCardProps {
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  P: typeof LIGHT;
  /** A red "!" in the corner: something on that screen is left to do. */
  todo?: boolean;
}

const CarouselCard = React.memo(({ icon, title, subtitle, onPress, P, todo }: CarouselCardProps) => {
  const { t } = useTranslation();
  return (
    <TouchableOpacity
      style={[styles.carouselCard, { backgroundColor: P.card, borderColor: P.border }]}
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={todo ? t('providerAccount.a11y.todo', { title }) : title}
    >
      {todo && <View style={styles.ccTodo}><TodoMark size={16} /></View>}
      <View style={[styles.ccIcon, { backgroundColor: P.iconBg }]}>
        <Icon name={icon} size={16} color={P.accent} />
      </View>
      <Text style={[styles.ccTitle, { color: P.text }]} numberOfLines={1}>{title}</Text>
      <Text style={[styles.ccSub, { color: P.sub }]} numberOfLines={2}>{subtitle}</Text>
    </TouchableOpacity>
  );
});
CarouselCard.displayName = 'CarouselCard';

// ── Main screen ──────────────────────────────────────────────────────────────

export default function ProviderAccountScreen({ navigation }: any) {
  const { user, logout, switchMode, hatState, myBookingMode } = useAuth();
  const isAdmin = useIsCervicedAdmin(user?.id);
  // This screen is a link-only provider's Profile tab. The CERVICED-booking
  // shortcuts (Analytics, Offers, Clientele, Payouts, Booking history) don't
  // apply to them — their analytics are on Home — so they get Edit profile and
  // Branding in the hero, and a Your Business section of the parts of a
  // profile they have, in place of those.
  const isLinkOnly = myBookingMode === 'external';
  const { resetData, updateData } = useRegistration();
  const { isDarkMode, toggleTheme } = useTheme();
  const { t } = useTranslation();

  const [achievementsLockedOpen, setAchievementsLockedOpen] = useState(false);
  const showAchievementsLocked = useCallback(() => setAchievementsLockedOpen(true), []);

  const P = isDarkMode ? DARK : LIGHT;
  const insets = useSafeAreaInsets();
  const [showClientModal, setShowClientModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Face ID');
  const [providerDisplayName, setProviderDisplayName] = useState<string | null>(null);
  // Unread notifications waiting in the *other* (client) hat, surfaced on the
  // switch control so a dual-role user never misses them while in provider mode.
  const clientUnread = useUnreadNotificationCount('client', hatState.owned.client);

  // useFocusEffect (not a mount-only useEffect) — this is a persistent tab
  // screen that never unmounts, so a one-time check could get permanently
  // stuck reporting "unavailable" if it happened to run before Face ID was
  // enrolled/ready. Re-checking on every focus makes it self-heal.
  useFocusEffect(useCallback(() => {
    let cancelled = false;
    (async () => {
      const available = await isBiometricAvailable();
      if (cancelled) return;
      setBiometricAvailable(available);
      if (!available) return;
      const [enabled, label] = await Promise.all([isBiometricEnabled(), getBiometricLabel()]);
      if (cancelled) return;
      setBiometricEnabled(enabled);
      setBiometricLabel(label);
    })();
    return () => { cancelled = true; };
  }, []));

  // Booking History gets a "!" while its To Do tab has anything in it.
  // Re-read on focus, so answering a request there clears it on the way back.
  const [bookingsToDo, setBookingsToDo] = useState(false);
  useFocusEffect(useCallback(() => {
    if (isLinkOnly) return;
    let cancelled = false;
    providerHasBookingsToDo()
      .then(has => { if (!cancelled) setBookingsToDo(has); })
      // Leave the mark as it was; the card still opens the list.
      .catch((error: unknown) => logger.warn('[ProviderAccount] booking to-dos failed to load', error));
    return () => { cancelled = true; };
  }, [isLinkOnly]));

  // Re-fetch the live public-profile name every time Settings is focused, so
  // edits made in Edit Profile (which write providers.display_name, not
  // users.business_name) show up here instead of the stale sign-up name.
  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      let cancelled = false;
      getProviderDisplayNameByUserId(user.id).then(name => {
        if (!cancelled) setProviderDisplayName(name);
      });
      return () => { cancelled = true; };
    }, [user?.id])
  );

  const handleBiometricToggle = async (value: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    if (value) {
      const authenticated = await authenticateWithBiometrics(biometricLabel);
      if (!authenticated) return;
      const token = await getCurrentRefreshToken();
      if (!token) {
        Alert.alert(t('providerAccount.error.title'), t('providerAccount.error.biometric', { method: biometricLabel }));
        return;
      }
      await enableBiometric(token);
      setBiometricEnabled(true);
    } else {
      await disableBiometric();
      setBiometricEnabled(false);
    }
  };

  const handleSwitchToClient = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (hatState.owned.client) {
      switchMode();
    } else {
      setShowClientModal(true);
    }
  };

  const clientCardCopy = !hatState.clientHatKnown
    ? { title: t('providerAccount.forClients.checking.title'), sub: t('providerAccount.forClients.checking.sub') }
    : hatState.owned.client
      ? { title: t('providerAccount.forClients.switch.title'), sub: t('providerAccount.forClients.switch.sub') }
      : { title: t('providerAccount.forClients.create.title'), sub: t('providerAccount.forClients.create.sub') };

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    logout();
  };

  const displayName = providerDisplayName || user?.businessName || user?.name || 'My Business';
  const initials = useMemo(
    () =>
      displayName
        .split(' ')
        .map((w: string) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase(),
    [displayName]
  );

  // Ring badge geometry — mirrors the mockup's SVG exactly: 40x40 viewBox,
  // r=16, strokeWidth=5, circumference 2*pi*16 ≈ 100.5, dashoffset 30 (~70%
  // arc). Kept per explicit user confirmation ("keep it") after the D/F/G
  // dominant-ring family was otherwise rejected — this is deliberately the
  // small demoted badge, not a hero element.
  const RING_SIZE = 40;
  const RING_RADIUS = 16;
  const RING_STROKE = 5;
  const RING_CIRC = 2 * Math.PI * RING_RADIUS;

  return (
    <View style={[styles.background, { backgroundColor: P.bg }]}>
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* ── Hero card — the very FIRST thing seen (Concept E: Preview
              First). Leads with business identity rather than the client
              version's stat strip, since an invented "analysis" panel
              wouldn't correspond to anything real for a provider. A contained
              rounded card resting on the background (rounded bottom corners +
              side insets + lifted shadow) so it reads clearly as a hero, not
              a colour strip. Follows the active theme (dark card in dark mode,
              light card in light mode). Top stays square and bleeds up under
              the status bar (SafeAreaView excludes 'top'; panel adds
              insets.top) so it tucks under the notch cleanly. ───────────── */}
          <View style={[styles.previewShadow, { shadowColor: P.shadow }]}>
            <View
              style={[
                styles.previewPanel,
                {
                  paddingTop: insets.top + 22,
                  backgroundColor: isDarkMode ? '#16130F' : P.surface,
                },
              ]}
            >
            <View style={[styles.previewGlow1, { backgroundColor: P.accent, opacity: isDarkMode ? 0.16 : 0.10 }]} />
            <View style={[styles.previewGlow2, { backgroundColor: P.accent, opacity: isDarkMode ? 0.08 : 0.06 }]} />
            <View style={styles.previewTop}>
              <View style={[styles.previewBadge, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.10)' : P.iconBg }]}>
                <Text style={[styles.previewBadgeText, { color: isDarkMode ? '#FFFFFF' : P.accent }]}>{t('providerAccount.badge')}</Text>
              </View>
              <View style={[styles.previewAvatar, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.12)' : P.iconBg }]}>
                <Text style={[styles.previewAvatarText, { color: isDarkMode ? '#FFFFFF' : P.accent }]}>{initials}</Text>
              </View>
            </View>
            {/* Provider-WRITTEN business name — translated live via DynamicText
                when dynamic translation is on, not held in the UI catalog. */}
            <DynamicText
              text={displayName}
              style={[styles.previewTitle, { color: P.text }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            />
            <Text style={[styles.previewSub, { color: P.sub }]}>
              {isLinkOnly ? t('providerAccount.linkOnly.hero.sub') : t('providerAccount.hero.sub')}
            </Text>
            {isLinkOnly && (
            <View style={styles.previewStats}>
              <TouchableOpacity
                style={[styles.previewStat, { backgroundColor: P.accent }]}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('EditProfile'); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.previewStatNum, { color: P.onAccent }]}>{t('providerAccount.linkOnly.hero.edit')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.previewStat, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.07)' : P.card }]}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('Branding'); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.previewStatNum, { color: P.text }]}>{t('providerAccount.linkOnly.hero.branding')}</Text>
              </TouchableOpacity>
            </View>
            )}
            {!isLinkOnly && (
            <View style={styles.previewStats}>
              <TouchableOpacity
                style={[styles.previewStat, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.07)' : P.card }]}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('Analytics'); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.previewStatNum, { color: P.text }]}>{t('providerAccount.hero.analytics')}</Text>
                <Text style={[styles.previewStatLbl, { color: P.sub }]}>{t('providerAccount.hero.analyticsSub')}</Text>
              </TouchableOpacity>
              {OFFERS_ENABLED && (
                <TouchableOpacity
                  style={[styles.previewStat, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.07)' : P.card }]}
                  onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('Promotions'); }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.previewStatNum, { color: P.text }]}>{t('providerAccount.hero.promotions')}</Text>
                  <Text style={[styles.previewStatLbl, { color: P.sub }]}>{t('providerAccount.hero.promotionsSub')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.previewStat, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.07)' : P.card }]}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('Clientele'); }}
                activeOpacity={0.75}
              >
                <Text style={[styles.previewStatNum, { color: P.text }]}>{t('providerAccount.hero.clientele')}</Text>
                <Text style={[styles.previewStatLbl, { color: P.sub }]}>{t('providerAccount.hero.clienteleSub')}</Text>
              </TouchableOpacity>
            </View>
            )}
            </View>
          </View>

          <View style={styles.body}>

            {/* ── Small persistent ring badge — demoted, NOT a hero. Kept per
                explicit confirmation; sized/positioned to match the mockup. ── */}
            {!isLinkOnly && (<>
            <TouchableOpacity
              style={[styles.ringInline, { backgroundColor: P.card, borderColor: P.border, shadowColor: P.shadow }]}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); navigation.navigate('BusinessProfile'); }}
              activeOpacity={0.7}
            >
              <View style={styles.ringBadge}>
                <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
                  <SvgCircle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={P.iconBg}
                    strokeWidth={RING_STROKE}
                  />
                  <SvgCircle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={P.accent}
                    strokeWidth={RING_STROKE}
                    strokeDasharray={`${RING_CIRC} ${RING_CIRC}`}
                    strokeDashoffset={RING_CIRC * 0.3}
                    strokeLinecap="round"
                    rotation={-90}
                    originX={RING_SIZE / 2}
                    originY={RING_SIZE / 2}
                  />
                </Svg>
                <Text style={[styles.ringBadgeText, { color: P.accentText }]}>{initials}</Text>
              </View>
              <View style={styles.ringInlineText}>
                <Text style={[styles.ringInlineTitle, { color: P.text }]}>{t('providerAccount.businessProfile.title')}</Text>
                <Text style={[styles.ringInlineSub, { color: P.sub }]}>{t('providerAccount.businessProfile.sub')}</Text>
              </View>
              <Icon name="chevron-right" size={14} color={P.sub} style={{ opacity: 0.35 }} />
            </TouchableOpacity>

            {/* ── My Business: horizontal card carousel, replacing a vertical
                list — matches Concept E's mechanism exactly. ────────────── */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.myBusiness')}</Text>
              <View style={styles.carousel}>
                <CarouselCard key="payouts" icon="payment" title={t('providerAccount.myBusiness.payouts.title')} subtitle={t('providerAccount.myBusiness.payouts.sub')} onPress={() => navigation.navigate('Payments')} P={P} />
                <CarouselCard key="inbox" icon="email" title={t('providerAccount.myBusiness.inbox.title')} subtitle={t('providerAccount.myBusiness.inbox.sub')} onPress={() => navigation.navigate('ProviderInbox')} P={P} />
                <CarouselCard key="booking-history" icon="stack" title={t('providerAccount.myBusiness.history.title')} subtitle={t('providerAccount.myBusiness.history.sub')} onPress={() => navigation.navigate('BookingHistory')} P={P} todo={bookingsToDo} />
              </View>
            </View>
            </>)}

            {isLinkOnly && (
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.yourBusiness')}</Text>
              <SettingsOption icon="storefront" title={t('providerAccount.linkOnly.businessInfo.title')} subtitle={t('providerAccount.linkOnly.businessInfo.sub')} onPress={() => navigation.navigate('BusinessInfo')} P={P} />
              <SettingsOption icon="calendar-today" title={t('providerAccount.linkOnly.hours.title')} subtitle={t('providerAccount.linkOnly.hours.sub')} onPress={() => navigation.navigate('ProviderSchedule')} P={P} />
              <SettingsOption icon="receipt" title={t('providerAccount.linkOnly.policies.title')} subtitle={t('providerAccount.linkOnly.policies.sub')} onPress={() => navigation.navigate('Policies')} P={P} />
              <SettingsOption icon="auto-awesome" title={t('providerAccount.linkOnly.fullCerviced.title')} subtitle={t('providerAccount.linkOnly.fullCerviced.sub')} onPress={() => navigation.navigate('FullCervicedFeatures')} P={P} />
            </View>
            )}

            {/* ── Account: twin toggle cards + plain rows ────────────────── */}
            <View style={styles.twinRow}>
              <View style={[styles.twinCard, { backgroundColor: P.card, borderColor: P.border, shadowColor: P.shadow }]}>
                <View style={styles.twinLeft}>
                  <View style={[styles.twinIcon, { backgroundColor: P.iconBg }]}>
                    <Icon name="brightness-6" size={14} color={P.accent} />
                  </View>
                  <Text style={[styles.twinTitle, { color: P.text }]}>{t('providerAccount.pref.darkMode')}</Text>
                </View>
                <Switch
                  value={isDarkMode}
                  onValueChange={() => { Haptics.selectionAsync().catch(() => {}); toggleTheme(); }}
                  trackColor={{ false: '#D1D1D6', true: P.accent }}
                  thumbColor={isDarkMode ? '#fff' : '#f4f3f4'}
                />
              </View>
              <View style={[styles.twinCard, { backgroundColor: P.card, borderColor: P.border, shadowColor: P.shadow }]}>
                <View style={styles.twinLeft}>
                  <View style={[styles.twinIcon, { backgroundColor: P.iconBg }]}>
                    <Icon name="shield-check" size={14} color={P.accent} />
                  </View>
                  <Text style={[styles.twinTitle, { color: P.text }]}>{biometricLabel}</Text>
                </View>
                <Switch
                  value={biometricEnabled}
                  onValueChange={handleBiometricToggle}
                  disabled={!biometricAvailable}
                  trackColor={{ false: '#D1D1D6', true: P.accent }}
                  thumbColor={biometricEnabled ? '#fff' : '#f4f3f4'}
                />
              </View>
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.account')}</Text>
              <SettingsOption icon="lock" title={t('providerAccount.account.password.title')} subtitle={t('providerAccount.account.password.sub')} onPress={() => navigation.navigate('ChangePassword')} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption icon="badge" title={t('providerAccount.account.info.title')} subtitle={t('providerAccount.account.info.sub')} onPress={() => navigation.navigate('AccountInfo')} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption icon="notifications" title={t('providerAccount.account.notifications.title')} subtitle={t(isLinkOnly ? 'providerAccount.linkOnly.notifications.sub' : 'providerAccount.account.notifications.sub')} onPress={() => navigation.navigate('NotificationSettings')} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              {/* Achievements are earned from CERVICED bookings, so link-only
                  pros see the row locked (owner's call, 2026-11-03). */}
              <SettingsOption
                icon="star"
                title={t('providerAccount.account.achievements.title')}
                subtitle={t(isLinkOnly ? 'providerAccount.linkOnly.achievements.sub' : 'providerAccount.account.achievements.sub')}
                onPress={isLinkOnly ? showAchievementsLocked : () => navigation.navigate('Achievements')}
                locked={isLinkOnly}
                P={P}
              />
              {/* Wrapped counts CERVICED bookings, which link-only pros don't
                  take here, so they don't get the row at all. */}
              {!isLinkOnly && (<>
                <View style={[styles.sep, { backgroundColor: P.sep }]} />
                <SettingsOption icon="bar-chart" title={t('providerAccount.account.wrapped.title')} subtitle={t('providerAccount.account.wrapped.sub')} inProgress onPress={() => navigation.navigate('Wrapped', { side: 'provider' })} P={P} />
              </>)}
            </View>

            {/* ── Accessibility & Support ─────────────────────────────────── */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.accessibility')}</Text>
              <SettingsOption
                icon="format-size"
                title={t('providerAccount.access.textSizing.title')}
                subtitle={t('providerAccount.access.textSizing.sub')}
                onPress={() => navigation.navigate('TextSizing')}
                P={P}
              />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption
                icon="language"
                title={t('providerAccount.access.language.title')}
                subtitle={t('providerAccount.access.language.sub')}
                onPress={() => navigation.navigate('LanguageRegion')}
                P={P}
              />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption icon="help" title={t('providerAccount.access.help.title')} subtitle={t('providerAccount.access.help.sub')} onPress={() => navigation.navigate('HelpCentre')} P={P} />
            </View>

            {/* ── For Clients: contained accent-filled card, in its usual
                position — not merged into the opening panel. ───────────── */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.forClients')}</Text>
              <TouchableOpacity
                style={[styles.providerCard, { backgroundColor: P.accent, shadowColor: P.shadow }, !hatState.clientHatKnown && { opacity: 0.6 }]}
                onPress={handleSwitchToClient}
                // Setting up a "new" client profile rewrites the existing one,
                // so nothing can be offered until we know which this account has.
                disabled={!hatState.clientHatKnown}
                activeOpacity={0.85}
              >
                <View style={styles.providerCardIcon}>
                  <Icon name="swap-horiz" size={18} color={P.onAccent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.providerCardTitle, { color: P.onAccent }]}>
                    {clientCardCopy.title}
                  </Text>
                  <Text style={[styles.providerCardSub, { color: P.onAccent, opacity: 0.72 }]}>
                    {clientCardCopy.sub}
                  </Text>
                </View>
                {clientUnread > 0 && (
                  <View style={styles.providerCardBadge}>
                    <Text style={styles.providerCardBadgeText}>{clientUnread > 99 ? '99+' : clientUnread}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* ── App Info & Legal ────────────────────────────────────────── */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: P.sub }]}>{t('providerAccount.section.appInfo')}</Text>
              <SettingsOption icon="info" title={t('providerAccount.appInfo.about.title')} subtitle={t('providerAccount.appInfo.about.sub')} onPress={openAboutPage} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              {/* Title + subtitle held in English (legal reference) by the i18n do-not-translate guard. */}
              <SettingsOption icon="gavel" title={t('providerAccount.appInfo.terms.title')} subtitle={t('providerAccount.appInfo.terms.sub')} onPress={() => openLegalPage('provider-terms')} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption icon="lock" title={t('providerAccount.appInfo.privacy.title')} subtitle={t('providerAccount.appInfo.privacy.sub')} onPress={() => openLegalPage('privacy')} P={P} />
              <View style={[styles.sep, { backgroundColor: P.sep }]} />
              <SettingsOption icon="bug-report" title={t('providerAccount.appInfo.report.title')} subtitle={t('providerAccount.appInfo.report.sub')} onPress={() => navigation.navigate('ReportProblem')} P={P} />
              {/* Admin accounts only, so English only like the screen it opens. */}
              {isAdmin && (
                <>
                  <View style={[styles.sep, { backgroundColor: P.sep }]} />
                  <SettingsOption icon="bar-chart" title="Admin" subtitle="Growth, problems, money and developer tools" onPress={() => navigation.navigate('AdminDashboard')} P={P} />
                </>
              )}
            </View>

            <TouchableOpacity
              style={[styles.logoutBtn, { borderColor: P.border }]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); setShowLogoutModal(true); }}
              activeOpacity={0.7}
            >
              <Icon name="logout" size={14} color={P.text} />
              <Text style={[styles.logoutText, { color: P.text }]}>{t('providerAccount.logout')}</Text>
            </TouchableOpacity>

            <Text style={[styles.footerText, { color: P.sub }]}>Cerviced v1.0.0</Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* ── Create Client Account modal (unchanged) ─────────────────────── */}
      <Modal visible={showClientModal} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setShowClientModal(false)}>
        <BlurView intensity={60} tint={isDarkMode ? 'dark' : 'light'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: P.card, borderColor: P.border }]}>
            <Text style={[styles.modalTitle, { color: P.text }]}>{t('providerAccount.clientModal.title')}</Text>
            <Text style={[styles.modalBody, { color: P.sub }]}>
              {t('providerAccount.clientModal.body')}
            </Text>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: P.accent }]}
              onPress={() => {
                setShowClientModal(false);
                resetData();
                updateData({
                  accountType: 'user',
                  fromClientSwitch: true,
                  name: user?.name || '',
                  email: user?.email || '',
                  phone: user?.phone || '',
                  ...dobToParts(user?.dob),
                });
                navigation.navigate('SignUpStep3');
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.modalBtnText, { color: P.onAccent }]}>{t('providerAccount.clientModal.cta')}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowClientModal(false)} activeOpacity={0.6}>
              <Text style={[styles.modalCancelText, { color: P.sub }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>

      {/* ── Log out confirmation modal (unchanged) ──────────────────────── */}
      <Modal visible={showLogoutModal} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setShowLogoutModal(false)}>
        <BlurView intensity={60} tint={isDarkMode ? 'dark' : 'light'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: P.card, borderColor: P.border }]}>
            <Text style={[styles.modalTitle, { color: P.text }]}>{t('providerAccount.logoutModal.title')}</Text>
            <Text style={[styles.modalBody, { color: P.sub }]}>
              {t('providerAccount.logoutModal.body')}
            </Text>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: '#c0392b' }]}
              onPress={() => { setShowLogoutModal(false); handleLogout(); }}
              activeOpacity={0.8}
            >
              <Text style={styles.modalBtnText}>{t('providerAccount.logoutModal.confirm')}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowLogoutModal(false)} activeOpacity={0.6}>
              <Text style={[styles.modalCancelText, { color: P.sub }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>

      <FullCervicedLockedSheet
        visible={achievementsLockedOpen}
        title={t('providerAccount.linkOnly.achievements.lockedTitle')}
        note={t('providerAccount.linkOnly.achievements.lockedBody')}
        onClose={() => setAchievementsLockedOpen(false)}
        onSeeMore={() => navigation.navigate('FullCervicedFeatures')}
      />
    </View>
  );
}

// ── Styles — translated directly from Concept E-Provider's mockup CSS ───────
// (see settings_redesign_v2.html, .ep-* classes). Values below are the
// mockup's px/opacity/radius numbers as-is, with CSS box-shadow converted to
// RN shadowColor/shadowOffset/shadowOpacity/shadowRadius+elevation.

const styles = StyleSheet.create({
  background: { flex: 1 },
  container: { flex: 1 },
  content: { flex: 1 },
  // 40 of base padding + clearance for the floating IslandPillTabBar pill,
  // which overlays screen content rather than docking/reserving space for
  // itself — without this, the logout button/footer text sit behind it at
  // the bottom of the scroll.
  scrollContent: { paddingBottom: 40 + FLOATING_TAB_BAR_CLEARANCE },

  // ---- Hero card (.ep-preview-panel) ----
  // Full-width hero with rounded bottom corners + a heavy lifted shadow so it
  // reads as a distinct hero, not a colour strip. The top bleeds up under the
  // status bar (square top corners + inline paddingTop of insets.top) so it
  // tucks under the notch cleanly rather than floating a rounded top edge into
  // the safe area.
  //
  // Two layers on purpose: previewShadow carries the shadow (can't be clipped
  // or it wouldn't render), previewPanel carries overflow:hidden so the
  // accent glows are clipped to the rounded corners.
  previewShadow: {
    marginBottom: 16,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 32,
    elevation: 12,
  },
  previewPanel: {
    position: 'relative',
    minHeight: 250,
    overflow: 'hidden',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 18,
    paddingBottom: 24,
    display: 'flex',
    flexDirection: 'column',
  },
  // .ep-preview-glow1: top -60px left -40px, 220x220, radius 110, accent radial @ 0.4 opacity.
  // RN has no radial-gradient primitive without an extra dependency (expo-linear-gradient
  // only does linear) — approximated as a large soft-edged translucent circle instead of a
  // true radial falloff. Flagged explicitly below in the report as the one place the mockup's
  // CSS didn't translate 1:1. Color/opacity now supplied inline per-theme.
  previewGlow1: {
    position: 'absolute',
    top: -60,
    left: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  previewGlow2: {
    position: 'absolute',
    bottom: -80,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // .ep-preview-badge: padding 5px 12px, radius 100, bg rgba(255,255,255,0.10).
  previewBadge: {
    alignSelf: 'flex-start',
    borderRadius: 100,
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  previewBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    opacity: 0.85,
  },
  // .ep-preview-avatar: 32x32, radius 12, bg rgba(255,255,255,0.12).
  previewAvatar: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAvatarText: { fontSize: 10, fontWeight: '800' },
  // .ep-preview-title: font-size 26, line-height 1.08*26≈28, margin 20px 0 6px.
  previewTitle: {
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 28,
    marginTop: 20,
    marginBottom: 6,
  },
  // .ep-preview-sub: font-size 12.5, max-width 260, line-height 1.4*12.5≈18.
  previewSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginBottom: 18,
    maxWidth: 260,
  },
  previewStats: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 'auto',
  },
  // .ep-preview-stat: flex 1, bg rgba(255,255,255,0.07), radius 14, padding 10px 8px, center.
  previewStat: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  previewStatNum: { fontSize: 15, fontWeight: '800', lineHeight: 17 },
  previewStatLbl: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    marginTop: 3,
    textAlign: 'center',
  },

  // ---- Body (.ep-body: padding 20px 16px 0) ----
  body: { paddingTop: 20, paddingHorizontal: 16 },

  section: { marginBottom: 20 },
  // .ep-section-label: font-size 11, letter-spacing 1.2, opacity 0.75.
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    opacity: 0.75,
    marginBottom: 10,
    marginLeft: 2,
  },

  // ---- Horizontal card carousel (.ep-carousel / .ep-carousel-card) ----
  // CSS carousel: gap 10px, margin 0 -16px, padding-left/right 16px (bleeds to
  // the screen edge). card: width 130, radius 18, border 0.5px, padding 14,
  // shadow 0 8px 20px var(--pv-shadow).
  carousel: {
    flexDirection: 'row',
    gap: 10,
  },
  carouselCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 0.5,
    padding: 14,
    gap: 8,
  },
  // .ep-cc-icon: 32x32, radius 11.
  ccTodo: { position: 'absolute', top: 10, right: 10, zIndex: 1 },
  ccIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ccTitle: { fontSize: 12.5, fontWeight: '700', lineHeight: 16 },
  ccSub: { fontSize: 10, lineHeight: 13 },

  // ---- Small persistent ring badge (.ep-ring-inline / .ep-ring-badge) ----
  // CSS: padding 10px 14px, radius 16, border 0.5px, shadow 0 6px 16px, margin-bottom 20.
  ringInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 0.5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  // .ep-ring-badge: 40x40, initials text centered on top of the SVG ring.
  ringBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringBadgeText: {
    position: 'absolute',
    fontSize: 10,
    fontWeight: '800',
  },
  ringInlineText: { flex: 1, minWidth: 0 },
  ringInlineTitle: { fontSize: 12.5, fontWeight: '700' },
  ringInlineSub: { fontSize: 10.5, marginTop: 1 },

  // ---- Twin toggle cards (.ep-twinrow / .ep-twincard) ----
  // CSS: gap 10, margin-bottom 20; card: flex 1, radius 16, padding 12, border 0.5px, shadow 0 6px 16px.
  twinRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  twinCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 0.5,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  twinLeft: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1, minWidth: 0 },
  // .ep-twin-icon: 28x28, radius 10.
  twinIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twinTitle: { fontSize: 11.5, fontWeight: '700' },

  // ---- Plain quiet rows (.ep-row) ----
  // CSS: padding 11px 4px.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 4,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  rowIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 13.5, fontWeight: '600' },
  rowSub: { fontSize: 10.5, marginTop: 1 },
  sep: { height: 1 },

  // ---- For Clients contained accent card (.ep-provider-card) ----
  // CSS: radius 20, padding 16, shadow 0 10px 24px.
  providerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    padding: 16,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 6,
  },
  // .ep-provider-card .ep-row-icon: bg rgba(255,255,255,0.16), 34x34, radius 12.
  providerCardIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerCardTitle: { fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' },
  providerCardSub: { fontSize: 10.5, marginTop: 1, color: 'rgba(255,255,255,0.72)' },
  // .ep-provider-badge: 22x22 min, radius 11, bg #FF1744.
  providerCardBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FF1744',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  providerCardBadgeText: { color: '#fff', fontSize: 10.5, fontWeight: '700' },

  // ---- Logout (.ep-logout) ----
  // CSS: padding 10px 22px, radius 100, border 1.5px.
  logoutBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 100,
    borderWidth: 1.5,
  },
  logoutText: { fontSize: 12.5, fontWeight: '600' },
  footerText: { fontSize: 10, fontWeight: '400', textAlign: 'center', marginTop: 14, opacity: 0.6 },

  // ---- Modal (unchanged) ----
  modalOverlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  modalCard: { ...readableDialog,
    borderRadius: 24,
    borderWidth: 0.5,
    padding: 24,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, marginBottom: 2 },
  modalBody: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
  modalBtn: { borderRadius: 100, paddingVertical: 15, alignItems: 'center' },
  modalBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  modalCancel: { paddingVertical: 10, alignItems: 'center' },
  modalCancelText: { fontSize: 14, fontWeight: '500' },
});
