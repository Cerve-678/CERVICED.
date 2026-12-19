// src/screens/DevSettingsScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Switch,
  Platform,
  StatusBar,
  Modal,
  DevSettings,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView, WindowControlsInsetProvider } from '../../components/SafeArea';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { useBooking } from '../../contexts/BookingContext';
import { STORAGE_KEYS, TOUR_SEEN_PREFIXES } from '../../utils/storageKeys';
import { clearSeenTours } from '../../services/databaseService';
import { ThemedBackground } from '../../components/ThemedBackground';
import { TypedConfirmDialog, type TypedConfirmRequest } from '../../components/TypedConfirmDialog';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { disableBiometric } from '../../services/biometricService';
import { useCervicedAdminStatus } from '../../features/admin/useIsCervicedAdmin';
import {
  getCurrentUserStoredPushToken,
  runDevReset,
  invokeSendAccountEmail,
  AccountEmailKind,
} from '../../services/databaseService';
import {
  registerForPushNotifications,
  unregisterPushToken,
} from '../../services/pushNotificationService';
import { logger, getLogBuffer, clearLogBuffer, subscribeToLogBuffer, LogEntry } from '../../utils/logger';
import { UNPUBLISHED_SERVICES_KEY_PREFIX } from '../../features/provider-registration/unpublishedServices';

// Every kind send-account-email accepts, so this screen can't quietly fall
// behind the function. Keyed by AccountEmailKind rather than being an array of
// them: a Record must name every member of the union, so adding a kind to the
// function is a compile error here until it is listed. An array annotated
// `{ kind: AccountEmailKind }[]` would look like the same guarantee and give
// none — the annotation widens each literal back to the union and a missing
// row type-checks fine.
//
// Object key order is insertion order for non-numeric string keys, so this
// doubles as the display order.
const EMAIL_KINDS: Record<AccountEmailKind, { label: string; note: string }> = {
  general_welcome: { label: 'General welcome', note: 'the brand email' },
  client_welcome: { label: 'Client welcome', note: 'new signup' },
  provider_welcome: { label: 'Provider welcome', note: 'new signup' },
  client_hat_added: { label: 'Client hat added', note: 'second hat' },
  provider_hat_added: { label: 'Provider hat added', note: 'second hat' },
  password_changed: { label: 'Password changed', note: 'security notice' },
};

const EMAIL_KIND_ROWS = Object.entries(EMAIL_KINDS) as [
  AccountEmailKind,
  { label: string; note: string },
][];

// Admin accounts only. The only way in is the admin dashboard, but the screen
// checks again itself, so nothing that navigates here directly can open it
// for anyone else. The server resets are refused for non-admins as well
// (admin_dev_reset); the other tools here (test pushes and emails, local data,
// logs) have no server gate of their own, which is why this one matters.
export default function DevSettingsScreen({ navigation }: any) {
  const { user } = useAuth();
  const { palette: P } = useTheme();
  const adminStatus = useCervicedAdminStatus(user?.id);

  if (adminStatus === 'admin') return <DevTools navigation={navigation} />;
  return (
    <ThemedBackground style={{ flex: 1 }}>
      <View style={styles.gate}>
        {adminStatus === 'checking' ? (
          <ActivityIndicator color={P.accent} />
        ) : (
          <>
            <Text style={[styles.gateText, { color: P.text }]}>This screen is for admin accounts only.</Text>
            <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7} style={styles.gateBack}>
              <Text style={[styles.gateText, { color: P.accentText, fontWeight: '600' }]}>Go back</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ThemedBackground>
  );
}

function DevTools({ navigation }: { navigation: any }) {
  const [bookingCount, setBookingCount] = useState<number>(0);
  const [storageSize, setStorageSize] = useState<string>('0 KB');
  const { reloadBookings } = useBooking();
  const { isDarkMode, themePreference, setDarkMode, setThemePreference, palette: P } = useTheme();
  const { user, hatState, logout } = useAuth();
  const activeMode = hatState.active;
  const insets = useSafeAreaInsets();
  const danger = isDarkMode ? '#E05050' : '#C0392B';
  const warnColor = isDarkMode ? '#E0A030' : '#B8860B';

  // The server resets delete real rows, and this screen is reachable from the
  // admin dashboard in release builds, so each one waits for a typed word
  // rather than a single tap.
  const [typedConfirm, setTypedConfirm] = useState<TypedConfirmRequest | null>(null);
  const askTyped = ({ title, message, confirmLabel, run }: {
    title: string; message: string; confirmLabel: string; run: () => Promise<void>;
  }) => {
    setTypedConfirm({
      title,
      message,
      word: 'DELETE',
      confirmLabel,
      onConfirm: () => { setTypedConfirm(null); void run(); },
    });
  };

  // --- Debug log viewer state ---
  const [showLogs, setShowLogs] = useState(false);
  const [logEntries, setLogEntries] = useState<LogEntry[]>(getLogBuffer());

  useEffect(() => {
    const unsubscribe = subscribeToLogBuffer(() => setLogEntries(getLogBuffer()));
    return unsubscribe;
  }, []);

  // fullScreenModal presentation makes SafeAreaView under-report the top inset,
  // so the header rides up under the status bar. Pad manually with a fallback.
  const topInset =
    insets.top > 0 ? insets.top : Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 44;

  // --- Transactional email test state ---
  // The function resolves recipient and wording from the signed-in user, so a
  // test can only ever reach the tester's own address — there is no field here
  // to type someone else's in, deliberately.
  const [emailBusy, setEmailBusy] = useState<string | null>(null);

  const sendTestEmail = async (kind: AccountEmailKind, label: string) => {
    setEmailBusy(kind);
    try {
      const to = await invokeSendAccountEmail(kind);
      Alert.alert(
        'Sent',
        to
          ? `“${label}” went to ${to}.`
          : `“${label}” was sent, but this build of the function didn't report the address.`,
      );
    } catch (err) {
      logger.error(`[dev] test email ${kind} failed:`, err);
      Alert.alert('Failed', String(err));
    } finally {
      setEmailBusy(null);
    }
  };

  // --- Push diagnostics state ---
  const [pushPerm, setPushPerm] = useState<string>('unknown');
  const [projectId, setProjectId] = useState<string>('—');
  const [deviceToken, setDeviceToken] = useState<string | null>(null);
  const [dbToken, setDbToken] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState<boolean>(false);
  const tokenMismatch = !!deviceToken && !!dbToken && deviceToken !== dbToken;
  const appVersion = Constants.expoConfig?.version ?? '—';

  useEffect(() => {
    checkBookings();
    loadPushInfo();
  }, []);

  const checkBookings = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.BOOKINGS);
      if (stored) {
        const parsed = JSON.parse(stored);
        setBookingCount(parsed.length);
        const sizeInBytes = new TextEncoder().encode(stored).length;
        const sizeInKB = (sizeInBytes / 1024).toFixed(2);
        setStorageSize(`${sizeInKB} KB`);
      } else {
        setBookingCount(0);
        setStorageSize('0 KB');
      }
    } catch (error) {
      logger.error('Error checking bookings:', error);
    }
  };

  const viewBookings = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.BOOKINGS);
      if (stored) {
        const parsed = JSON.parse(stored);
        logger.log('Current Bookings:', parsed);
        Alert.alert('Bookings Data', `Found ${parsed.length} bookings. Check console for details.`);
      } else {
        Alert.alert('No Bookings', 'No booking data found in storage');
      }
    } catch (error) {
      logger.error('[DevSettings] viewBookings failed:', error);
      Alert.alert('Error', 'Failed to read bookings');
    }
  };

  const clearBookings = async () => {
    Alert.alert(
      'Clear Bookings',
      `Delete all ${bookingCount} bookings?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem(STORAGE_KEYS.BOOKINGS);
              // Also clear the legacy Zustand-backed key — BookingContext keeps
              // it in sync (setBookings/refreshBookings), so leaving it stale
              // would let it repopulate the screen with pre-clear data.
              await AsyncStorage.removeItem(STORAGE_KEYS.BOOKINGS_STORE_LEGACY);
              await reloadBookings();
              setBookingCount(0);
              setStorageSize('0 KB');
              Alert.alert('Success', 'Local booking cache cleared');
            } catch (error) {
              logger.error('[DevSettings] clearBookings failed:', error);
              Alert.alert('Error', 'Failed to clear bookings');
            }
          },
        },
      ]
    );
  };

  // Signs out (proper Supabase signOut + biometric/secure-store cleanup, via
  // AuthContext.logout — a plain AsyncStorage.clear() alone leaves the
  // in-memory session alive until the app is killed and relaunched) and then
  // wipes every remaining local key, so the very next screen the app shows
  // is the real first-launch experience — no manual "restart the app" step.
  const resetToFirstLogin = async () => {
    Alert.alert(
      'Reset App (First-Login Simulation)',
      "Signs you out and wipes ALL local data (bookings cache, drafts, biometric login, theme prefs, everything) so the app behaves exactly like a brand-new install on next launch. This does NOT touch anything in the database — only this device. Continue?",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset App',
          style: 'destructive',
          onPress: async () => {
            try {
              // Face ID's saved sign-in is in SecureStore, which
              // AsyncStorage.clear() doesn't reach; forgetting it first also
              // makes logout end the session instead of keeping it for Face ID.
              await disableBiometric().catch(() => {});
              await logout();
              await AsyncStorage.clear();
              setBookingCount(0);
              setStorageSize('0 KB');
              // logout() already flips isLoggedIn → false, so RootNavigation
              // has already swapped to the auth/welcome stack by this point.
            } catch (error) {
              logger.error('[DevSettings] resetToFirstLogin failed:', error);
              Alert.alert('Error', 'Failed to fully reset app data — check Debug Logs for details.');
            }
          },
        },
      ]
    );
  };

  // Re-arms every coach-mark walkthrough (client home, Explore, provider
  // home) by dropping the per-user "already seen" flags — the non-destructive
  // way to look at a tour again, as opposed to Reset App below, which signs
  // you out and wipes the device to get the same effect.
  //
  // Clearing the flags alone isn't enough to make a tour reappear: each
  // screen checks its flag once per mount behind a ref, and the tab screens
  // stay mounted for the life of the session. So this offers a reload, which
  // is what actually re-runs those checks.
  const replayWalkthroughs = async () => {
    try {
      const prefixes = Object.values(TOUR_SEEN_PREFIXES);
      const keys = await AsyncStorage.getAllKeys();
      const tourKeys = keys.filter((k) => prefixes.some((prefix) => k.startsWith(prefix)));
      if (tourKeys.length > 0) {
        await AsyncStorage.multiRemove(tourKeys);
      }
      // The device cache is no longer the source of truth — users.seen_tours
      // is. Clearing only the cache leaves the account record still saying
      // "seen", and the replay does nothing at all.
      if (user?.id) await clearSeenTours(user.id);
      Alert.alert(
        'Walkthroughs Re-armed',
        `Cleared ${tourKeys.length} device flag(s) and this account's walkthrough record. Reload now to see them — the client tour runs on Home, and the Explore tour runs the first time you open Explore once its feed has loaded.`,
        [
          { text: 'Later', style: 'cancel' },
          { text: 'Reload', onPress: () => DevSettings.reload() },
        ]
      );
    } catch (error) {
      logger.error('[DevSettings] replayWalkthroughs failed:', error);
      Alert.alert('Error', 'Failed to clear the walkthrough flags — check Debug Logs for details.');
    }
  };

  const viewAllStorageKeys = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      logger.log('Storage Keys:', keys);
      Alert.alert('Storage Keys', `Found ${keys.length} keys:\n${keys.join('\n')}\n\nCheck console for details.`);
    } catch (error) {
      logger.error('[DevSettings] viewAllStorageKeys failed:', error);
      Alert.alert('Error', 'Failed to read storage keys');
    }
  };

  const exportBookings = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.BOOKINGS);
      if (stored) {
        logger.log('EXPORT BOOKINGS:', stored);
        Alert.alert('Export Complete', 'Booking data logged to console. Copy from there.');
      } else {
        Alert.alert('No Data', 'No bookings to export');
      }
    } catch (error) {
      logger.error('[DevSettings] exportBookings failed:', error);
      Alert.alert('Error', 'Failed to export bookings');
    }
  };

  // ------------------------------------------------------------------
  // Push diagnostics
  // ------------------------------------------------------------------

  const loadPushInfo = async () => {
    try {
      const pid =
        Constants.expoConfig?.extra?.['eas']?.projectId ??
        (Constants as any).easConfig?.projectId ??
        '—';
      setProjectId(pid);

      const perm = await Notifications.getPermissionsAsync();
      setPushPerm(perm.status);

      // Live token straight from the device — what the OS would register right now.
      if (Device.isDevice && perm.status === 'granted' && pid !== '—') {
        try {
          const t = await Notifications.getExpoPushTokenAsync({ projectId: pid });
          setDeviceToken(t.data);
        } catch {
          setDeviceToken(null);
        }
      }

      // Token stored in the DB — what the Edge Function actually sends to.
      setDbToken(await getCurrentUserStoredPushToken());
    } catch (err) {
      if (__DEV__) console.warn('[Dev] loadPushInfo failed:', err);
    }
  };

  const reRegister = async () => {
    setPushBusy(true);
    try {
      const t = await registerForPushNotifications();
      await loadPushInfo();
      Alert.alert(
        'Re-register',
        t
          ? `Fresh token saved to DB:\n${t.slice(0, 42)}…`
          : 'No token — permission denied or running on a simulator.'
      );
    } catch (error) {
      logger.error('[DevSettings] reRegister failed:', error);
      Alert.alert('Error', String(error));
    } finally {
      setPushBusy(false);
    }
  };

  // Sends a push straight to Expo (bypasses the Edge Function) and then polls the
  // RECEIPT — the step the Edge Function skips, and the one that reveals the real
  // APNs error (DeviceNotRegistered / MismatchSenderId / BadDeviceToken / etc).
  const sendTestPush = async () => {
    const token = deviceToken ?? dbToken;
    if (!token) {
      Alert.alert('No token', 'No push token available. Tap “Re-register Token” first.');
      return;
    }
    setPushBusy(true);
    try {
      const sendRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: token,
          title: 'CERVICED dev test',
          body: 'If you can read this banner, push delivery works ✅',
          sound: 'default',
        }),
      });
      const sendJson = await sendRes.json();
      const ticket = sendJson?.data;
      if (!ticket || ticket.status === 'error') {
        Alert.alert('Send rejected', JSON.stringify(ticket ?? sendJson, null, 2));
        return;
      }

      // Give Expo/APNs a moment, then read the receipt.
      await new Promise((r) => setTimeout(r, 3000));
      const recRes = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [ticket.id] }),
      });
      const recJson = await recRes.json();
      const receipt = recJson?.data?.[ticket.id];

      if (!receipt) {
        Alert.alert(
          'Sent — receipt pending',
          `Ticket ${ticket.id} accepted. Receipt not ready yet; watch for the banner.`
        );
      } else if (receipt.status === 'ok') {
        Alert.alert(
          '✅ Delivered',
          'Expo + APNs accepted it. If no banner appeared, it is a foreground-handler issue, not delivery.'
        );
      } else {
        Alert.alert(
          `❌ ${receipt.status}`,
          `${receipt.message ?? ''}\n\n${JSON.stringify(receipt.details ?? {}, null, 2)}`
        );
      }
    } catch (err) {
      logger.error('[DevSettings] sendTestPush failed:', err);
      Alert.alert('Error', String(err));
    } finally {
      setPushBusy(false);
    }
  };

  const logTokens = () => {
    if (__DEV__) {
      console.log('[Dev] projectId:', projectId);
      console.log('[Dev] device token:', deviceToken);
      console.log('[Dev] DB token:', dbToken);
    }
    Alert.alert('Logged', 'Project ID and both tokens logged to console.');
  };

  const clearDbToken = async () => {
    await unregisterPushToken();
    await loadPushInfo();
    Alert.alert('Cleared', 'push_token cleared in the DB for this user.');
  };

  // Clears client-side data that lives on THIS device (bookings cache, bookmarks,
  // cart, registration draft, learning data). Does not sign out or touch the
  // provider hat's local data, and does not touch the database — that's a
  // separate, guarded action (fullClientReset below).
  const clearClientData = async () => {
    Alert.alert(
      'Clear Client Data',
      'Remove local client-side data on this device (bookings cache, bookmarks, cart, registration draft, learning data)? This does NOT touch the database or sign you out.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.multiRemove([
                STORAGE_KEYS.BOOKINGS,
                STORAGE_KEYS.BOOKINGS_STORE_LEGACY,
                STORAGE_KEYS.BOOKMARK_IDS,
                STORAGE_KEYS.CART_ITEMS,
                STORAGE_KEYS.REGISTRATION_DRAFT,
                STORAGE_KEYS.USER_LEARNING,
              ]);
              await reloadBookings();
              setBookingCount(0);
              setStorageSize('0 KB');
              Alert.alert('Cleared', 'Local client-side data removed from this device.');
            } catch (error) {
              logger.error('[DevSettings] clearClientData failed:', error);
              Alert.alert('Error', 'Failed to clear client data');
            }
          },
        },
      ]
    );
  };

  // Clears provider-side data that lives on THIS device (extras cache + registration
  // drafts). Does not touch the database — that's a separate, guarded action.
  const clearProviderData = async () => {
    Alert.alert(
      'Clear Provider Data',
      'Remove local provider-side data on this device (provider extras + registration drafts)? This does NOT touch the database.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              const keys = await AsyncStorage.getAllKeys();
              // '@provider_extras' is no longer written by anything — the
              // Business Details fields it used to hold got real `providers`
              // columns (supabase/provider_practice_details_columns.sql). It
              // stays in this filter only to purge stale copies left on
              // devices from before that migration.
              const providerKeys = keys.filter(
                (k) => k === '@provider_extras' || k.startsWith('@provider_reg_data_')
                  || k.startsWith(UNPUBLISHED_SERVICES_KEY_PREFIX)
              );
              if (providerKeys.length > 0) {
                await AsyncStorage.multiRemove(providerKeys);
              }
              Alert.alert('Cleared', `Removed ${providerKeys.length} provider key(s) from local storage.`);
            } catch (error) {
              logger.error('[DevSettings] clearProviderData failed:', error);
              Alert.alert('Error', 'Failed to clear provider data');
            }
          },
        },
      ]
    );
  };

  // Full server-side reset for bookings made BY this user as a client (not
  // their provider hat, if any). RLS forbids client deletes, so this calls a
  // self-scoped SECURITY DEFINER RPC (supabase/dev_reset_client.sql).
  const fullClientReset = async () => {
    askTyped({
      title: 'Full Client Reset',
      message: "DELETE all bookings you've made as a client (with any provider), your reviews, and your notifications. Transactions are kept (see transactions_survive_account_deletion.sql). This cannot be undone. Continue?",
      confirmLabel: 'Reset everything',
      run: async () => {
        setPushBusy(true);
        try {
          const res = await runDevReset('client');
          if (res?.ok === false) {
            Alert.alert('Nothing reset', res?.error ?? 'Unknown reason.');
            return;
          }
          const d = res?.deleted ?? {};
          await reloadBookings();
          setBookingCount(0);
          Alert.alert(
            'Client reset ✓',
            `Bookings: ${d.bookings ?? 0}\nReviews: ${d.reviews ?? 0}\nNotifications: ${d.notifications ?? 0}`
          );
        } catch (err) {
          logger.error('[DevSettings] fullClientReset failed:', err);
          Alert.alert('Error', String(err));
        } finally {
          setPushBusy(false);
        }
      },
    });
  };

  // Bookings-only reset for the logged-in provider — clears bookings other
  // users made against this provider (+ reviews, which can't outlive the
  // booking they reference) WITHOUT touching transactions, schedule, services,
  // or has_gone_live. Narrower sibling of fullProviderReset below, for when
  // you just want a clean booking list. RLS forbids client deletes, so this
  // calls a self-scoped SECURITY DEFINER RPC
  // (supabase/dev_reset_provider_bookings_only.sql).
  const providerBookingsOnlyReset = async () => {
    askTyped({
      title: 'Clear Provider Bookings Only',
      message: "DELETE bookings other users made against your provider profile, and their reviews. Does NOT touch transactions, schedule, services, or has_gone_live. This cannot be undone. Continue?",
      confirmLabel: 'Clear bookings',
      run: async () => {
        setPushBusy(true);
        try {
          const res = await runDevReset('provider_bookings');
          if (res?.ok === false) {
            Alert.alert('Nothing reset', res?.error ?? 'Unknown reason.');
            return;
          }
          const d = res?.deleted ?? {};
          await reloadBookings();
          Alert.alert(
            'Provider bookings cleared ✓',
            `Bookings: ${d.bookings ?? 0}\nReviews: ${d.reviews ?? 0}`
          );
        } catch (err) {
          logger.error('[DevSettings] providerBookingsOnlyReset failed:', err);
          Alert.alert('Error', String(err));
        } finally {
          setPushBusy(false);
        }
      },
    });
  };

  // Full server-side reset for the logged-in provider. RLS forbids client deletes,
  // so this calls a self-scoped SECURITY DEFINER RPC (supabase/dev_reset_provider.sql).
  const fullProviderReset = async () => {
    askTyped({
      title: 'Full Provider Reset',
      message: "DELETE all of this provider's bookings (and the clients' linked copies), reviews, transactions, and your notifications, and clear your schedule — then reset has_gone_live so you go back through the go-live flow. Your services are kept. This cannot be undone. Continue?",
      confirmLabel: 'Reset everything',
      run: async () => {
        setPushBusy(true);
        try {
          const res = await runDevReset('provider');
          if (res?.ok === false) {
            Alert.alert('Nothing reset', res?.error ?? 'Unknown reason.');
            return;
          }
          const d = res?.deleted ?? {};
          await loadPushInfo();
          Alert.alert(
            'Provider reset ✓',
            `Bookings: ${d.bookings ?? 0}\nReviews: ${d.reviews ?? 0}\nTransactions: ${d.transactions ?? 0}\nNotifications: ${d.notifications ?? 0}\nSchedule cleared: ${d.schedule_windows ?? 0} windows, ${d.availability_days ?? 0} days\nhas_gone_live → false (back through go-live)`
          );
        } catch (err) {
          logger.error('[DevSettings] fullProviderReset failed:', err);
          Alert.alert('Error', String(err));
        } finally {
          setPushBusy(false);
        }
      },
    });
  };

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: 'transparent' }]}>
        <View style={[styles.container, { backgroundColor: 'transparent' }]}>
          {/* Header — pad past the status bar manually (SafeAreaView top inset is unreliable in a modal) */}
          <View style={[styles.header, { borderBottomColor: P.sep, paddingTop: topInset + 12 }]}>
            <Text style={[styles.title, { color: P.text, fontFamily: 'BakbakOne-Regular' }]}>
              Developer Settings
            </Text>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: P.surface, borderColor: P.border }]}
              onPress={() => navigation.goBack()}
            >
              <Text style={[styles.closeButtonText, { color: P.text }]}>×</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Appearance */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>APPEARANCE</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Dark Mode</Text>
                  <Switch
                    value={isDarkMode}
                    onValueChange={(value) => setDarkMode(value)}
                    trackColor={{ false: P.border, true: P.accent }}
                    thumbColor={isDarkMode ? '#fff' : '#f4f3f4'}
                  />
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.sub }]}>Current Mode</Text>
                  <Text style={[styles.statValue, { color: P.accent }]}>{isDarkMode ? 'Dark' : 'Light'}</Text>
                </View>
              </View>

              <View style={styles.themeButtonRow}>
                {(['light', 'dark', 'auto'] as const).map((mode) => (
                  <TouchableOpacity
                    key={mode}
                    style={[
                      styles.themeButton,
                      { backgroundColor: P.surface, borderColor: P.border },
                      themePreference === mode && { backgroundColor: P.iconBg, borderColor: P.accent },
                    ]}
                    onPress={() => setThemePreference(mode)}
                  >
                    <Text style={[
                      styles.themeButtonText,
                      { color: P.sub },
                      themePreference === mode && { color: P.accent },
                    ]}>
                      {mode === 'auto' ? 'Auto' : mode === 'dark' ? 'Dark' : 'Light'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Push Notifications */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>PUSH NOTIFICATIONS</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Permission</Text>
                  <Text style={[styles.statValue, { color: pushPerm === 'granted' ? P.accent : danger }]}>
                    {pushPerm}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Project ID</Text>
                  <Text
                    style={[styles.statValue, { color: P.sub, maxWidth: '55%' }]}
                    numberOfLines={1}
                    selectable
                  >
                    {projectId}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Device token</Text>
                  <Text style={[styles.statValue, { color: deviceToken ? P.accent : danger }]}>
                    {deviceToken ? 'present' : 'none'}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>DB token</Text>
                  <Text style={[styles.statValue, { color: dbToken ? P.accent : danger }]}>
                    {dbToken ? 'present' : 'none'}
                  </Text>
                </View>
                {tokenMismatch && (
                  <>
                    <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                    <View style={styles.statRow}>
                      <Text style={[styles.statLabel, { color: danger }]}>⚠︎ Stale</Text>
                      <Text style={[styles.statValue, { color: danger }]}>DB ≠ device</Text>
                    </View>
                  </>
                )}
              </View>

              {(deviceToken || dbToken) ? (
                <View style={[styles.tokenBox, { backgroundColor: P.surface, borderColor: P.border }]}>
                  <Text selectable style={[styles.tokenText, { color: P.sub }]}>
                    {deviceToken ?? dbToken}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border, opacity: pushBusy ? 0.5 : 1 }]}
                disabled={pushBusy}
                onPress={sendTestPush}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>
                  {pushBusy ? 'Working…' : 'Send Test Push (+ receipt)'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border, opacity: pushBusy ? 0.5 : 1 }]}
                disabled={pushBusy}
                onPress={reRegister}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>Re-register Token</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.secondaryButton, { backgroundColor: P.surface, borderColor: P.border }]}
                onPress={logTokens}
              >
                <Text style={[styles.secondaryButtonText, { color: P.text }]}>Log Tokens to Console</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40`, marginTop: 10 }]}
                onPress={clearDbToken}
              >
                <Text style={[styles.dangerButtonText, { color: danger }]}>Clear DB Token</Text>
              </TouchableOpacity>
            </View>

            {/* Session & Build */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>TRANSACTIONAL EMAIL</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Sends to</Text>
                  <Text
                    style={[styles.statValue, { color: P.sub, maxWidth: '60%' }]}
                    numberOfLines={1}
                    selectable
                  >
                    {user?.email ?? '—'}
                  </Text>
                </View>
              </View>

              {EMAIL_KIND_ROWS.map(([kind, { label, note }]) => (
                <TouchableOpacity
                  key={kind}
                  style={[
                    styles.secondaryButton,
                    {
                      backgroundColor: P.surface,
                      borderColor: P.border,
                      opacity: emailBusy && emailBusy !== kind ? 0.4 : 1,
                    },
                  ]}
                  disabled={emailBusy !== null}
                  activeOpacity={0.7}
                  onPress={() => sendTestEmail(kind, label)}
                >
                  <Text style={[styles.secondaryButtonText, { color: P.text }]}>
                    {emailBusy === kind ? 'Sending…' : label}
                    <Text style={{ color: P.sub }}>{`  ·  ${note}`}</Text>
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>SESSION & BUILD</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>User ID</Text>
                  <Text
                    style={[styles.statValue, { color: P.sub, maxWidth: '55%' }]}
                    numberOfLines={1}
                    selectable
                  >
                    {user?.id ?? '—'}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Email</Text>
                  <Text style={[styles.statValue, { color: P.sub, maxWidth: '55%' }]} numberOfLines={1}>
                    {user?.email ?? '—'}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Hats / Active</Text>
                  <Text style={[styles.statValue, { color: P.accent }]}>
                    {[
                      hatState.owned.client ? 'client' : null,
                      hatState.owned.provider ? 'provider' : null,
                    ].filter(Boolean).join(' + ') || '—'} / {activeMode}
                  </Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>App version</Text>
                  <Text style={[styles.statValue, { color: P.sub }]}>{appVersion}</Text>
                </View>
              </View>
            </View>

            {/* Storage Stats */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>STORAGE STATS</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Total Bookings</Text>
                  <Text style={[styles.statValue, { color: P.accent }]}>{bookingCount}</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Storage Used</Text>
                  <Text style={[styles.statValue, { color: P.accent }]}>{storageSize}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.secondaryButton, { backgroundColor: P.surface, borderColor: P.border }]}
                onPress={checkBookings}
              >
                <Text style={[styles.secondaryButtonText, { color: P.text }]}>Refresh Stats</Text>
              </TouchableOpacity>
            </View>

            {/* Client (dev) */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>CLIENT (bookings YOU made)</Text>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={viewBookings}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>View Bookings Data</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={exportBookings}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>Export to Console</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={clearBookings}
                disabled={bookingCount === 0}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>
                  Clear Bookings Cache Only ({bookingCount})
                </Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes the on-device bookings cache only. Bookings live in the
                DB and will reload right back — this does not delete anything.
              </Text>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border, marginTop: 8 }]}
                onPress={clearClientData}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>
                  Clear Client Data (device)
                </Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes bookings cache + bookmarks, cart, registration draft and
                learning data on this device. Stays logged in — does not touch
                the provider hat or the database. For that, use the real DB
                reset below.
              </Text>

              <View style={{ height: 1, backgroundColor: P.border, marginVertical: 16 }} />

              <Text style={[styles.infoText, { color: P.sub, marginBottom: 8 }]}>
                Actually deletes from the database — cannot be undone:
              </Text>
              <TouchableOpacity
                style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40`, opacity: pushBusy ? 0.5 : 1 }]}
                disabled={pushBusy}
                onPress={fullClientReset}
              >
                <Text style={[styles.dangerButtonText, { color: danger }]}>
                  {pushBusy ? 'Working…' : '⚠ DELETE Bookings From DB'}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes bookings you made as a client (any provider), your
                reviews + notifications. Transactions are kept. Requires
                supabase/dev_reset_client.sql.
              </Text>
            </View>

            {/* Storage Actions */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>STORAGE ACTIONS</Text>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={viewAllStorageKeys}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>View All Keys</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={replayWalkthroughs}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>Replay Walkthroughs</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40` }]}
                onPress={resetToFirstLogin}
              >
                <Text style={[styles.dangerButtonText, { color: danger }]}>Reset App (Simulate First Login)</Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Signs out + wipes every local key (bookings cache, drafts,
                biometric login, theme). Device only — no DB changes. Drops you
                straight back to the auth/welcome screen, no restart needed.
              </Text>
            </View>

            {/* Provider (dev) */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>PROVIDER (bookings made AGAINST you)</Text>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={clearProviderData}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>Clear Local Cache Only</Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes on-device provider cache only — does not touch the
                database. For that, use the real DB reset below.
              </Text>

              <View style={{ height: 1, backgroundColor: P.border, marginVertical: 16 }} />

              <Text style={[styles.infoText, { color: P.sub, marginBottom: 8 }]}>
                Actually deletes from the database — cannot be undone:
              </Text>

              <TouchableOpacity
                style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40`, opacity: pushBusy ? 0.5 : 1 }]}
                disabled={pushBusy}
                onPress={providerBookingsOnlyReset}
              >
                <Text style={[styles.dangerButtonText, { color: danger }]}>
                  {pushBusy ? 'Working…' : '⚠ DELETE Provider Bookings Only'}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes bookings other users made against this provider (+ their
                reviews). Does NOT touch transactions, schedule, services, or
                has_gone_live. Requires supabase/dev_reset_provider_bookings_only.sql.
              </Text>

              <TouchableOpacity
                style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40`, opacity: pushBusy ? 0.5 : 1, marginTop: 12 }]}
                disabled={pushBusy}
                onPress={fullProviderReset}
              >
                <Text style={[styles.dangerButtonText, { color: danger }]}>
                  {pushBusy ? 'Working…' : '⚠ DELETE Provider Data From DB (everything)'}
                </Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Wipes this provider's bookings, reviews, transactions + your
                notifications and resets go-live. Requires supabase/dev_reset_provider.sql
                — and supabase/fix_notifications_type_check.sql if it fails mentioning
                "notifications_type_check".
              </Text>
            </View>

            {/* Debug Logs */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: P.sub }]}>DEBUG LOGS</Text>
              <View style={[styles.statCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Buffered entries</Text>
                  <Text style={[styles.statValue, { color: P.accent }]}>{logEntries.length}</Text>
                </View>
                <View style={[styles.statDivider, { backgroundColor: P.sep }]} />
                <View style={styles.statRow}>
                  <Text style={[styles.statLabel, { color: P.text }]}>Errors / Warnings</Text>
                  <Text style={[styles.statValue, { color: logEntries.some(e => e.level !== 'log') ? danger : P.accent }]}>
                    {logEntries.filter(e => e.level === 'error').length} / {logEntries.filter(e => e.level === 'warn').length}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: P.iconBg, borderColor: P.border }]}
                onPress={() => setShowLogs(true)}
              >
                <Text style={[styles.primaryButtonText, { color: P.text }]}>View Debug Logs</Text>
              </TouchableOpacity>
              <Text style={[styles.infoText, { color: P.sub, marginTop: 8 }]}>
                Every logger.warn/error (and, in dev builds, logger.log) call
                anywhere in the app is captured here — including the real error
                behind any "Something went wrong" alert — so it's visible on-device
                without a tethered Metro console.
              </Text>
            </View>

            {/* About */}
            <View style={[styles.infoSection, { backgroundColor: P.iconBg, borderColor: P.border }]}>
              <Text style={[styles.infoTitle, { color: P.text, fontFamily: 'BakbakOne-Regular' }]}>About</Text>
              <Text style={[styles.infoText, { color: P.sub }]}>
                This screen provides developer tools for testing and debugging.
                {'\n\n'}
                • Push: send a test push + read the APNs receipt on-device{'\n'}
                • Push: compare the live device token vs the token in the DB{'\n'}
                • Inspect session, build + storage{'\n'}
                • Clear test data{'\n'}
                • View buffered app logs, including swallowed error details{'\n\n'}
                Access: Admin (in account settings) → Developer tools. Admin accounts only.
              </Text>
            </View>
          </ScrollView>

          {/* Back Button */}
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: P.surface, borderColor: P.border }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={[styles.backButtonText, { color: P.text }]}>← Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
      <TypedConfirmDialog request={typedConfirm} onCancel={() => setTypedConfirm(null)} />

      {/* Debug Log Viewer */}
      <Modal
        visible={showLogs}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowLogs(false)}
      >
        {/* Own provider: a Modal is its own native surface, so the app root's provider can't measure it and SafeAreaView in here would get zero insets. */}
        <SafeAreaProvider>
        <WindowControlsInsetProvider>
        <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: P.bg }}>
          <View style={[styles.header, { borderBottomColor: P.sep, paddingTop: 12 }]}>
            <Text style={[styles.title, { color: P.text, fontFamily: 'BakbakOne-Regular' }]}>
              Debug Logs ({logEntries.length})
            </Text>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: P.surface, borderColor: P.border }]}
              onPress={() => setShowLogs(false)}
            >
              <Text style={[styles.closeButtonText, { color: P.text }]}>×</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
            {logEntries.length === 0 ? (
              <Text style={[styles.infoText, { color: P.sub }]}>
                Nothing logged yet this session. logger.warn/error calls (and
                logger.log in dev builds) will appear here as they happen —
                leave this open while you reproduce the issue.
              </Text>
            ) : (
              [...logEntries].reverse().map((entry, idx) => {
                const color = entry.level === 'error' ? danger : entry.level === 'warn' ? warnColor : P.sub;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.logEntry,
                      { backgroundColor: P.surface, borderColor: P.border, borderLeftColor: color },
                    ]}
                  >
                    <View style={styles.logEntryHeader}>
                      <Text style={[styles.logLevel, { color }]}>{entry.level.toUpperCase()}</Text>
                      <Text style={[styles.logTime, { color: P.sub }]}>
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </Text>
                    </View>
                    <Text selectable style={[styles.logMessage, { color: P.text }]}>
                      {entry.message}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.dangerButton, { backgroundColor: `${danger}18`, borderColor: `${danger}40`, margin: 16 }]}
            onPress={clearLogBuffer}
            disabled={logEntries.length === 0}
          >
            <Text style={[styles.dangerButtonText, { color: danger }]}>Clear Logs</Text>
          </TouchableOpacity>
        </SafeAreaView>
        </WindowControlsInsetProvider>
        </SafeAreaProvider>
      </Modal>
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  gate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  gateText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 15, textAlign: 'center' },
  gateBack: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  safeArea: { flex: 1 },
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
    letterSpacing: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: 28,
    marginTop: -4,
  },
  scrollView: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 8 },
  section: { marginBottom: 24 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    marginBottom: 12,
    fontFamily: 'BakbakOne-Regular',
  },
  statCard: {
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  statDivider: {
    height: StyleSheet.hairlineWidth,
  },
  statLabel: { fontSize: 14 },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'BakbakOne-Regular',
  },
  primaryButton: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '600' },
  secondaryButton: {
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryButtonText: { fontSize: 13, fontWeight: '500' },
  dangerButton: {
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  dangerButtonText: { fontSize: 14, fontWeight: '600' },
  infoSection: {
    borderRadius: 14,
    padding: 16,
    marginTop: 4,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  infoTitle: { fontSize: 14, marginBottom: 8 },
  infoText: { fontSize: 13, lineHeight: 20 },
  backButton: {
    padding: 14,
    margin: 20,
    marginTop: 0,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  backButtonText: { fontSize: 14, fontWeight: '600' },
  themeButtonRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  themeButton: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  themeButtonText: { fontSize: 12, fontWeight: '600', fontFamily: 'BakbakOne-Regular' },
  tokenBox: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tokenText: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  logEntry: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3,
    padding: 12,
    marginBottom: 10,
  },
  logEntryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  logLevel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  logTime: {
    fontSize: 11,
  },
  logMessage: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
