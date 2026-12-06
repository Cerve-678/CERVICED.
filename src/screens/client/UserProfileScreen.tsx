import React, { useState, useCallback } from 'react';
import {
  Alert,
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { SafeAreaView } from '../../components/SafeArea';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import Icon from '../../components/IconLibrary';
import { FLOATING_TAB_BAR_CLEARANCE } from '../../components/IslandPillTabBar';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/theme';
import { useRegistration } from '../../contexts/RegistrationContext';
import { useTranslation } from '../../i18n';
import { ThemedBackground } from '../../components/ThemedBackground';
import {
  isBiometricAvailable,
  isBiometricEnabledFor,
  getBiometricLabel,
  turnOnBiometric,
  disableBiometric,
} from '../../services/biometricService';
import { getCurrentRefreshToken } from '../../services/databaseService';
import { useFocusEffect } from '@react-navigation/native';
import { dobToParts } from '../../utils/dateUtils';
import { openLegalPage } from '../../utils/legalPage';
import { openAboutPage } from '../../utils/aboutPage';
import { useMaintenanceDueCount } from '../../features/maintenance/useMaintenanceDueCount';
import { useUnreadNotificationCount } from '../../features/notifications/useUnreadNotificationCount';
import { useBeautyProfileTodo } from '../../features/beauty-profile/useBeautyProfileTodo';
import { TodoMark } from '../../components/TodoMark';
import { useClientActivity } from '../../features/bookings/useClientActivity';
import { useIsCervicedAdmin } from '../../features/admin/useIsCervicedAdmin';
import { readableDialog } from '../../constants/readableWidth';

// ── Settings row ────────────────────────────────────────────────────────────

interface SettingsOptionProps {
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  palette: AppTheme;
  danger?: boolean;
  /** Small count pill before the chevron, e.g. "2 due". */
  badge?: string | undefined;
  /** Red "!" after the title, with what it means for screen readers. */
  todoLabel?: string | undefined;
}

const SettingsOption = React.memo(({ icon, title, subtitle, onPress, palette: P, danger, badge, todoLabel }: SettingsOptionProps) => (
  <TouchableOpacity
    style={[styles.option, { backgroundColor: P.card, borderColor: P.border }]}
    onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
    activeOpacity={0.7}
    accessibilityRole="button"
    accessibilityLabel={[title, todoLabel, badge].filter(Boolean).join(', ')}
  >
    <View style={styles.optionLeft}>
      <Icon name={icon} size={20} color={danger ? P.accentText : P.sub} style={{ marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <View style={styles.optionTitleRow}>
          <Text style={[styles.optionText, styles.optionTitleText, { color: danger ? P.accentText : P.text }]}>{title}</Text>
          {todoLabel ? <TodoMark /> : null}
        </View>
        <Text style={[styles.optionSubText, { color: P.sub }]}>{subtitle}</Text>
      </View>
    </View>
    {badge ? (
      <View style={[styles.rowBadge, { backgroundColor: P.accent }]}>
        <Text style={[styles.rowBadgeText, { color: P.onAccent }]}>{badge}</Text>
      </View>
    ) : null}
    <Icon name="chevron-right" size={18} color={P.sub} style={{ opacity: 0.4 }} />
  </TouchableOpacity>
));
SettingsOption.displayName = 'SettingsOption';

// ── Main screen ─────────────────────────────────────────────────────────────

export default function UserProfileScreen({ navigation }: any) {
  const { isLoggedIn, logout, user, switchMode, hatState } = useAuth();
  const userId = user?.id;
  const isAdmin = useIsCervicedAdmin(user?.id);
  const { isDarkMode, toggleTheme, theme: appTheme, palette: P } = useTheme();
  const { resetData, updateData } = useRegistration();
  const { t } = useTranslation();
  const [showProviderModal, setShowProviderModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Face ID');
  // Unread notifications waiting in the *other* (provider) hat, so a dual-role
  // user sees a signal on the switch control instead of missing them silently.
  const providerUnread = useUnreadNotificationCount('provider', hatState.owned.provider);
  const maintenanceDue = useMaintenanceDueCount(isLoggedIn);
  const beautyTodo = useBeautyProfileTodo(isLoggedIn);
  // Same list as the Activity Centre on Bookings, so the two never disagree.
  const activityNeedsYou = useClientActivity().activity.needsYou.length;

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
      // Shown on only for the account Face ID belongs to.
      const [enabled, label] = await Promise.all([
        userId ? isBiometricEnabledFor(userId) : Promise.resolve(false),
        getBiometricLabel(),
      ]);
      if (cancelled) return;
      setBiometricEnabled(enabled);
      setBiometricLabel(label);
    })();
    return () => { cancelled = true; };
  }, [userId]));

  const handleBiometricToggle = async (value: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    if (value) {
      const token = await getCurrentRefreshToken();
      if (!token || !user) {
        Alert.alert(t('profile.error.title'), t('profile.error.biometric', { method: biometricLabel }));
        return;
      }
      let on: boolean;
      try {
        on = await turnOnBiometric(biometricLabel, token, user.id);
      } catch {
        Alert.alert(t('profile.error.title'), t('profile.error.biometric', { method: biometricLabel }));
        return;
      }
      if (!on) return;
      setBiometricEnabled(true);
    } else {
      await disableBiometric();
      setBiometricEnabled(false);
    }
  };

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    logout();
  };

  const firstName = user?.name?.split(' ')[0] ?? '';
  const initials = user?.name
    ? user.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  return (
    <ThemedBackground style={styles.background}>
      <SafeAreaView style={styles.container}>
        <FocusAwareStatusBar barStyle={appTheme.statusBar} />

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

          {/* Hero */}
          <View style={styles.heroSection}>
            <View style={styles.heroLeft}>
              <View style={styles.heroTextBlock}>
                <Text style={[styles.heroSub, { color: P.sub }]}>{t('profile.greeting')}</Text>
                <Text style={[styles.heroName, { color: P.text }]}>{firstName || t('profile.youFallback')}.</Text>
              </View>
              <View style={[styles.avatar, { backgroundColor: P.iconBg, borderColor: P.border }]}>
                <Text style={[styles.avatarText, { color: P.accentText }]}>{initials}</Text>
              </View>
            </View>
          </View>

          {/* Quick cards */}
          <View style={[styles.quickRow, { backgroundColor: P.surface, borderColor: P.border }]}>
            {[
              { icon: 'bookmark', key: 'saved', label: t('profile.card.saved.label'), sub: t('profile.card.saved.sub'), onPress: () => navigation.navigate('BookmarkedProviders') },
              { icon: 'calendar-today', key: 'bookings', label: t('profile.card.bookings.label'), sub: t('profile.card.bookings.sub'), onPress: () => navigation.navigate('Bookings') },
              { icon: 'star', key: 'points', label: t('profile.card.points.label'), sub: t('profile.card.points.sub'), onPress: () => navigation.navigate('Points') },
            ].map(({ icon, key, label, sub, onPress }) => (
              <TouchableOpacity
                key={key}
                style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}
                onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
                activeOpacity={0.7}
              >
                <Icon name={icon} size={24} color={P.accentText} />
                <Text style={[styles.cardTitle, { color: P.text }]}>{label}</Text>
                <Text style={[styles.cardSub, { color: P.sub }]}>{sub}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* For You */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.forYou')}</Text>
            <SettingsOption
              icon="heart"
              title={t('profile.forYou.beauty.title')}
              subtitle={t('profile.forYou.beauty.sub')}
              onPress={() => navigation.navigate('BeautyProfile')}
              palette={P}
              badge={maintenanceDue.due > 0
                ? t('profile.forYou.beauty.due', { count: maintenanceDue.due > 99 ? '99+' : maintenanceDue.due })
                : maintenanceDue.asks > 0
                  ? t('profile.forYou.beauty.asks', { count: maintenanceDue.asks > 99 ? '99+' : maintenanceDue.asks })
                  : undefined}
              todoLabel={beautyTodo.length > 0 ? t('profile.forYou.beauty.todo') : undefined}
            />
            <SettingsOption
              icon="calendar-today"
              title={t('profile.forYou.activity.title')}
              subtitle={t('profile.forYou.activity.sub')}
              onPress={() => navigation.navigate('ActivityCentre')}
              palette={P}
              badge={activityNeedsYou > 0 ? t('profile.forYou.activity.count', { count: activityNeedsYou > 99 ? '99+' : activityNeedsYou }) : undefined}
              todoLabel={activityNeedsYou > 0 ? t('profile.forYou.activity.todo') : undefined}
            />
            <SettingsOption icon="chat-dots" title={t('profile.forYou.messages.title')} subtitle={t('profile.forYou.messages.sub')} onPress={() => navigation.navigate('Messages')} palette={P} />
          </View>

          {/* Account Management */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.account')}</Text>
            <SettingsOption icon="user" title={t('profile.account.account.title')} subtitle={t('profile.account.account.sub')} onPress={() => navigation.navigate('ProfileInfo')} palette={P} />
            <SettingsOption icon="lock" title={t('profile.account.password.title')} subtitle={t('profile.account.password.sub')} onPress={() => navigation.navigate('ChangePassword')} palette={P} />
            <SettingsOption icon="payment" title={t('profile.account.payment.title')} subtitle={t('profile.account.payment.sub')} onPress={() => navigation.navigate('PaymentMethods')} palette={P} />
          </View>

          {/* Notifications & Preferences */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.preferences')}</Text>
            <SettingsOption icon="notifications" title={t('profile.pref.notifications.title')} subtitle={t('profile.pref.notifications.sub')} onPress={() => navigation.navigate('NotificationsSettings')} palette={P} />
            <View style={[styles.option, { backgroundColor: P.card, borderColor: P.border }]}>
              <View style={styles.optionLeft}>
                <Icon name="brightness-6" size={20} color={P.sub} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionText, { color: P.text }]}>{t('profile.pref.darkMode.title')}</Text>
                  <Text style={[styles.optionSubText, { color: P.sub }]}>{t('profile.pref.darkMode.sub')}</Text>
                </View>
              </View>
              <Switch
                value={isDarkMode}
                onValueChange={() => { Haptics.selectionAsync().catch(() => {}); toggleTheme(); }}
                trackColor={{ false: '#D1D1D6', true: P.accent }}
                thumbColor={isDarkMode ? '#fff' : '#f4f3f4'}
              />
            </View>
            <View style={[styles.option, { backgroundColor: P.card, borderColor: P.border }]}>
              <View style={styles.optionLeft}>
                <Icon name="shield-check" size={20} color={P.sub} style={{ marginRight: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionText, { color: P.text }]}>{biometricLabel}</Text>
                  <Text style={[styles.optionSubText, { color: P.sub }]}>
                    {biometricAvailable ? t('profile.pref.biometric.sub.available') : t('profile.pref.biometric.sub.unavailable')}
                  </Text>
                </View>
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

          {/* Accessibility & Support */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.accessibility')}</Text>
            <SettingsOption
              icon="format-size"
              title={t('profile.access.textSizing.title')}
              subtitle={t('profile.access.textSizing.sub')}
              onPress={() => navigation.navigate('TextSizing')}
              palette={P}
            />
            <SettingsOption
              icon="language"
              title={t('profile.access.language.title')}
              subtitle={t('profile.access.language.sub')}
              onPress={() => navigation.navigate('LanguageRegion')}
              palette={P}
            />
            <SettingsOption icon="help" title={t('profile.access.help.title')} subtitle={t('profile.access.help.sub')} onPress={() => navigation.navigate('HelpCentre')} palette={P} />
          </View>

          {/* For Professionals */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.professionals')}</Text>
            {hatState.owned.provider ? (
              <TouchableOpacity
                style={[styles.providerBtn, {
                  backgroundColor: P.iconBg,
                  borderColor: P.border,
                }]}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); switchMode(); }}
                activeOpacity={0.8}
              >
                <Icon name="swap-horiz" size={22} color={P.text} />
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[styles.providerBtnTitle, { color: P.text }]}>{t('profile.pro.switch.title')}</Text>
                  <Text style={[styles.providerBtnSub, { color: P.sub }]}>{t('profile.pro.switch.sub')}</Text>
                </View>
                {providerUnread > 0 && (
                  <View style={styles.switchBadge}>
                    <Text style={styles.switchBadgeText}>{providerUnread > 99 ? '99+' : providerUnread}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.providerBtn, {
                  backgroundColor: P.iconBg,
                  borderColor: P.border,
                }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  // A client with no provider profile must NOT be flipped into provider
                  // mode (that lands them in an empty provider dashboard — the "different
                  // account" bug). Open the in-place upgrade flow instead.
                  setShowProviderModal(true);
                }}
                activeOpacity={0.8}
              >
                <Icon name="storefront" size={22} color={P.text} />
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[styles.providerBtnTitle, { color: P.text }]}>{t('profile.pro.become.title')}</Text>
                  <Text style={[styles.providerBtnSub, { color: P.sub }]}>{t('profile.pro.become.sub')}</Text>
                </View>
              </TouchableOpacity>
            )}
          </View>

          {/* App Info & Legal */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: P.sub }]}>{t('profile.section.appInfo')}</Text>
            <SettingsOption icon="info" title={t('profile.appInfo.about.title')} subtitle={t('profile.appInfo.about.sub')} onPress={openAboutPage} palette={P} />
            {/* Title + subtitle held in English (legal reference) by the i18n do-not-translate guard. */}
            <SettingsOption icon="gavel" title={t('profile.appInfo.terms.title')} subtitle={t('profile.appInfo.terms.sub')} onPress={() => openLegalPage('terms')} palette={P} />
            <SettingsOption icon="lock" title={t('profile.appInfo.privacy.title')} subtitle={t('profile.appInfo.privacy.sub')} onPress={() => openLegalPage('privacy')} palette={P} />
            <SettingsOption icon="bug-report" title={t('profile.appInfo.report.title')} subtitle={t('profile.appInfo.report.sub')} onPress={() => navigation.navigate('ReportProblem')} palette={P} />
            {/* Admin accounts only, so English only like the screen it opens. */}
            {isAdmin && (
              <SettingsOption icon="bar-chart" title="Admin" subtitle="Growth, problems, money and developer tools" onPress={() => navigation.navigate('AdminDashboard')} palette={P} />
            )}
          </View>

          {isLoggedIn && (
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); setShowLogoutModal(true); }}
              activeOpacity={0.7}
            >
              <Icon name="logout" size={16} color="#fff" />
              <Text style={styles.logoutText}>{t('profile.logout')}</Text>
            </TouchableOpacity>
          )}

          <Text style={[styles.footerText, { color: P.sub }]}>Cerviced v1.0.0</Text>
        </ScrollView>
      </SafeAreaView>

      {/* ── Become a Provider modal ─────────────────────────────────────── */}
      <Modal visible={showProviderModal} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setShowProviderModal(false)}>
        <BlurView intensity={60} tint={isDarkMode ? 'dark' : 'light'} style={styles.modalOverlayCenter}>
          <View style={[styles.modalCard, { backgroundColor: P.surfaceRaised, borderColor: P.border }]}>
            <Text style={[styles.modalTitle, { color: P.text }]}>{t('profile.becomeModal.title')}</Text>
            <Text style={[styles.modalBody, { color: P.sub }]}>
              {t('profile.becomeModal.body')}
            </Text>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: P.accent }]}
              onPress={() => {
                setShowProviderModal(false);
                resetData();
                updateData({ accountType: 'provider', fromProviderSwitch: true, name: user?.name || '', email: user?.email || '', phone: user?.phone || '', ...dobToParts(user?.dob) });
                navigation.navigate('SignUpStep3');
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.modalBtnText, { color: P.onAccent }]}>{t('profile.becomeModal.cta')}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowProviderModal(false)} activeOpacity={0.6}>
              <Text style={[styles.modalCancelText, { color: P.sub }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>

      {/* ── Log out confirmation modal ──────────────────────────────────── */}
      <Modal visible={showLogoutModal} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setShowLogoutModal(false)}>
        <BlurView intensity={60} tint={isDarkMode ? 'dark' : 'light'} style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: P.surfaceRaised, borderColor: P.border }]}>
            <Text style={[styles.modalTitle, { color: P.text }]}>{t('profile.logoutModal.title')}</Text>
            <Text style={[styles.modalBody, { color: P.sub }]}>
              {t('profile.logoutModal.body')}
            </Text>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: '#c0392b' }]}
              onPress={() => { setShowLogoutModal(false); handleLogout(); }}
              activeOpacity={0.8}
            >
              <Text style={styles.modalBtnText}>{t('profile.logoutModal.confirm')}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowLogoutModal(false)} activeOpacity={0.6}>
              <Text style={[styles.modalCancelText, { color: P.sub }]}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1 },
  // 40 of base padding + clearance for the floating IslandPillTabBar pill,
  // which overlays screen content rather than docking/reserving space for
  // itself — without this, the footer text sits behind it at the bottom of
  // the scroll. Mirrors the same fix in ProviderAccountScreen.tsx.
  scrollContent: { paddingBottom: 40 + FLOATING_TAB_BAR_CLEARANCE },

  // Hero
  heroSection: {
    marginBottom: 20,
    marginTop: 12,
    paddingHorizontal: 4,
  },
  heroLeft: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '700' },
  heroTextBlock: { flex: 1 },
  heroSub: { fontSize: 14, fontWeight: '500', letterSpacing: 0.2, marginBottom: 2 },
  heroName: { fontSize: 40, fontFamily: 'BakbakOne-Regular', letterSpacing: -0.5 },

  // Quick cards
  quickRow: {
    flexDirection: 'row',
    borderRadius: 20,
    padding: 10,
    marginBottom: 20,
    borderWidth: 0.5,
    gap: 8,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 0.5,
    gap: 4,
  },
  cardTitle: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  cardSub: { fontSize: 10, fontWeight: '400', textAlign: 'center' },

  // Section
  section: {
    // Keep the groups distinct, but don't leave a large dead band between
    // consecutive settings sections.
    marginBottom: 8,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'BakbakOne-Regular',
    letterSpacing: 1.5,
    marginBottom: 10,
    marginLeft: 2,
    textTransform: 'uppercase',
    opacity: 0.55,
  },

  // Option row
  option: {
    padding: 13,
    borderRadius: 12,
    marginBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 0.5,
  },
  optionLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  optionTitleText: { flexShrink: 1 },
  optionText: { fontSize: 15, fontWeight: '600' },
  optionSubText: { fontSize: 12, fontWeight: '400', marginTop: 1 },

  // Provider button
  providerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  providerBtnTitle: { fontSize: 15, fontWeight: '700' },
  providerBtnSub: { fontSize: 12, fontWeight: '400' },
  rowBadge: { borderRadius: 100, paddingHorizontal: 9, paddingVertical: 3, marginRight: 8 },
  rowBadgeText: { fontFamily: 'BakbakOne-Regular', fontSize: 10.5, letterSpacing: 1 },
  switchBadge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: '#FF1744', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, marginLeft: 8 },
  switchBadgeText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },

  // Logout
  logoutBtn: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 100,
    backgroundColor: '#3A3A3C',
    gap: 8,
  },
  logoutText: { fontSize: 14, fontWeight: '600', color: '#fff' },
  footerText: { fontSize: 11, fontWeight: '400', textAlign: 'center', marginTop: 24 },

  // Modals
  modalOverlayCenter: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', padding: 16, paddingBottom: 32 },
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
  modalBtn: {
    borderRadius: 100,
    paddingVertical: 15,
    alignItems: 'center',
  },
  modalBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  modalBtnOutline: {
    borderRadius: 100,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
  },
  modalBtnOutlineText: { fontSize: 15, fontWeight: '600' },
  modalCancel: { paddingVertical: 10, alignItems: 'center' },
  modalCancelText: { fontSize: 14, fontWeight: '500' },
});
