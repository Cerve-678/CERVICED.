import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, StyleSheet, Text, View } from 'react-native';
import { CommonActions, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import * as Notifications from 'expo-notifications';
import ClientTabNavigation from './client/ClientTabNavigator';
import ProviderTabNavigation from './provider/ProviderTabNavigator';
import { RootStackParamList } from './types';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { navigationRef } from './navigationRef';
import { navigationIntegration } from '../lib/sentry';
import { useAppReviewPrompt } from './useAppReviewPrompt';
import { requestMode, resolveModeChange } from './modeController';
import { openProviderProfileLink, type ProviderProfileLinkOutcome } from './openProviderProfileLink';
import { handleNotificationTap } from '../services/notificationTapHandler';
import { lightTheme, darkTheme, clientLightTheme, clientDarkTheme } from '../constants/theme';
import { parseStripeConnectReturn, type StripeConnectReturn } from '../utils/stripeConnectReturn';
import { parseProviderProfileDeepLink } from '../utils/providerProfileLink';
import { navigateTab, openProviderBookingOnCalendar } from './rootNavigate';
import { parseWidgetLink, type WidgetLink } from '../widgets/widgetLinks';
import { useAppDialog } from '../components/AppDialog';
import ErrorBoundary from '../components/ErrorBoundary';
import AppLoadingScreen from '../components/AppLoadingScreen';

// Auth screens
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import ClaimProviderScreen from '../screens/auth/ClaimProviderScreen';
import SignUpStep1Screen from '../screens/auth/SignUpStep1Screen';
import SignUpStep2Screen from '../screens/auth/SignUpStep2Screen';
import SignUpStep3Screen from '../screens/auth/SignUpStep3Screen';
import SignUpStep4Screen from '../screens/auth/SignUpStep4Screen';
import SignUpStep5Screen from '../screens/auth/SignUpStep5Screen';
import EmailVerificationScreen from '../screens/auth/EmailVerificationScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ResetPasswordOTPScreen from '../screens/auth/ResetPasswordOTPScreen';
import NewPasswordScreen from '../screens/auth/NewPasswordScreen';
import ReactivateAccountScreen from '../screens/auth/ReactivateAccountScreen';
import { useCircleEnabledSync } from '../stores/useCircleStore';
import { tr } from '../i18n';
import { useTranslation } from '../i18n';
import { SearchGrowLayer } from '../features/search/SearchGrowOverlay';

const Stack = createStackNavigator<RootStackParamList>();

const PROVIDER_LINK_ALERTS: Record<Exclude<ProviderProfileLinkOutcome, 'opened'>, [string, string]> = {
  not_found: ['Profile not found', "This code doesn't match a profile on CERVICED any more."],
  failed: ["Couldn't open that profile", 'Check your connection and scan the code again.'],
};

export default function RootNavigation() {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { isLoggedIn, isLoading, hatState, isSwitching, switchingTo, pendingReactivation } = useAuth();
  const activeMode = hatState.active;
  // Faces of people you follow on provider cards: client hat, signed in only.
  useCircleEnabledSync(isLoggedIn && activeMode === 'client' && hatState.owned.client);
  const { isDarkMode } = useTheme();
  const { showAlert, DialogHost } = useAppDialog();

  // The switch overlay always uses the DESTINATION hat's real accent (not a
  // hardcoded placeholder color) — same "you're switching identity" signal
  // used elsewhere for this transition, now actually on-brand instead of an
  // unrelated magenta that matches neither hat's palette.
  const switchingDestinationTheme = switchingTo === 'provider'
    ? (isDarkMode ? darkTheme : lightTheme)
    : (isDarkMode ? clientDarkTheme : clientLightTheme);

  const MainTabsComponent = activeMode === 'provider' ? ProviderTabNavigation : ClientTabNavigation;

  // Resolves any requestMode() callers (e.g. the notification tap handler,
  // and switchMode()'s manual toggle — both funnel through the same
  // registerModeSetter path) once MainTabsComponent has actually re-rendered
  // for the new activeMode — not merely once AuthContext's state has been
  // set. setActiveMode and this component's re-render happen on React's own
  // schedule; resolving here (post-commit, one more tick to let the
  // freshly-mounted tab navigator initialise) is what lets callers safely
  // deep-link into the new hat's stack instead of racing a fixed timeout
  // against a device-dependent mount time. Passes the LANDED activeMode
  // through — if two requests overlapped, whichever caller didn't get the
  // mode it asked for is responsible for noticing (see modeController.ts).
  //
  // Before resolving, the MainTabs route is reset so the incoming hat opens on
  // its OWN home tab. Swapping MainTabsComponent alone doesn't do that: React
  // Navigation keeps the nested tab state on the MainTabs route and rehydrates
  // the new navigator from it, keeping any route name the two hats happen to
  // share ('Becca', 'Profile') focused. Since the manual switch control lives
  // on the Profile tab of both hats, that meant every switch landed on the
  // other hat's Profile tab instead of Home/ProviderHome — and any shared
  // screen name pushed inside it carried over too. Resetting to a bare
  // MainTabs route drops that stale state, so each tab navigator starts at its
  // own initialRouteName (Home / ProviderHome), which is the same thing the
  // in-place upgrade flows already do on completion (SignUpStep5Screen).
  //
  // Reset synchronously here, before the rAF below resolves requestMode()
  // callers: a notification tap that switches hats deep-links immediately
  // after that resolve, so its target must land on top of the fresh home
  // stack, not get wiped by a reset that happens after it.
  const previousModeRef = useRef(activeMode);
  useEffect(() => {
    const modeChanged = previousModeRef.current !== activeMode;
    previousModeRef.current = activeMode;
    // isLoggedIn gates it because MainTabs only exists on the authenticated
    // branch below — a mode change resolved while the auth stack is mounted
    // (profile restore during login) would otherwise dispatch a RESET no
    // navigator can handle.
    if (modeChanged && isLoggedIn && navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    }
    const id = requestAnimationFrame(() => resolveModeChange(activeMode));
    return () => cancelAnimationFrame(id);
  }, [activeMode, isLoggedIn]);

  // Track whether NavigationContainer has finished mounting
  const [isNavReady, setIsNavReady] = useState(false);
  const [connectReturn, setConnectReturn] = useState<StripeConnectReturn | null>(null);
  const [providerProfileLink, setProviderProfileLink] = useState<{ providerKey: string; receivedAt: number } | null>(null);
  const [widgetLink, setWidgetLink] = useState<WidgetLink | null>(null);
  const handledConnectReturn = useRef<StripeConnectReturn | null>(null);
  const handledProviderProfileLink = useRef<{ providerKey: string; receivedAt: number } | null>(null);
  useEffect(() => {
    let live = true;
    const receive = (url: string) => {
      const widget = parseWidgetLink(url);
      if (widget) { if (live) setWidgetLink(widget); return; }
      const providerKey = parseProviderProfileDeepLink(url);
      if (live && providerKey) {
        setProviderProfileLink({ providerKey, receivedAt: Date.now() });
        return;
      }
      const result = parseStripeConnectReturn(url);
      if (live && result) setConnectReturn({ result, receivedAt: Date.now() });
    };
    void Linking.getInitialURL().then(url => { if (url) receive(url); }).catch(() => {});
    const subscription = Linking.addEventListener('url', ({ url }) => receive(url));
    return () => { live = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (!widgetLink || !isNavReady || !isLoggedIn || isLoading || pendingReactivation || !navigationRef.isReady()) return;
    // The provider widget opens the provider hat, the client ones the client
    // hat. Switch first; this effect runs again once the mode has changed.
    // An account without that hat can't switch, so drop the tap.
    const hat = widgetLink.kind === 'today' ? 'provider' : 'client';
    if (activeMode !== hat) {
      void requestMode(hat).then(mode => { if (mode !== hat) setWidgetLink(null); });
      return;
    }
    if (widgetLink.kind === 'today') {
      if (widgetLink.bookingId && widgetLink.date) {
        openProviderBookingOnCalendar(widgetLink.bookingId, widgetLink.date, false);
      } else {
        navigateTab('ProviderHome');
      }
    } else if (widgetLink.kind === 'upcoming') {
      navigationRef.navigate('MainTabs', { screen: 'Home', params: { screen: 'Bookings' } });
    } else {
      navigationRef.navigate('MainTabs', { screen: 'Profile', params: { screen: 'BeautyProfile', params: { openMaintenance: true } } });
    }
    queueMicrotask(() => setWidgetLink(null));
  }, [widgetLink, isNavReady, isLoggedIn, isLoading, pendingReactivation, activeMode]);
  useEffect(() => {
    if (!isNavReady || !isLoggedIn || isLoading || pendingReactivation || !providerProfileLink ||
        handledProviderProfileLink.current === providerProfileLink) return;
    handledProviderProfileLink.current = providerProfileLink;
    void openProviderProfileLink(providerProfileLink.providerKey).then(outcome => {
      if (outcome !== 'opened') showAlert(...PROVIDER_LINK_ALERTS[outcome]);
    });
  }, [providerProfileLink, isNavReady, isLoggedIn, isLoading, pendingReactivation, showAlert]);
  useEffect(() => {
    if (!isNavReady || !isLoggedIn || isLoading || pendingReactivation || !connectReturn ||
        handledConnectReturn.current === connectReturn) return;
    handledConnectReturn.current = connectReturn;
    void requestMode('provider').then(mode => {
      if (mode !== 'provider' || !navigationRef.isReady()) return;
      // Usually the provider is still on the Payments screen they left for
      // Stripe from (My Profile, Settings or Home all have one). Hand it the
      // result there, so its X goes back to where they opened it. Moving them
      // to the Profile tab's copy put Payments alone on a fresh stack, and X
      // then fell through to the first tab, the calendar.
      const current = navigationRef.getCurrentRoute() as { name: string; key: string } | undefined;
      if (current?.name === 'Payments') {
        navigationRef.dispatch({ ...CommonActions.setParams({ stripeReturn: connectReturn }), source: current.key });
        return;
      }
      // initial: false keeps the Profile tab's root under Payments (see navigateNested).
      navigationRef.navigate('MainTabs', {
        screen: 'Profile', params: { screen: 'Payments', initial: false, params: { stripeReturn: connectReturn } },
      } as never);
    });
  }, [connectReturn, isNavReady, isLoggedIn, isLoading, pendingReactivation]);

  // Rating prompt every few weeks, signed in and on Home only.
  useAppReviewPrompt(isNavReady && isLoggedIn && !isLoading && !pendingReactivation && !isSwitching);

  // Dedup guard — prevents the same notification firing both hooks
  const handledNotifRef = useRef<string | null>(null);

  // Cold-start tap: app was killed, user tapped the notification, app launched
  const lastNotifResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!isNavReady || !lastNotifResponse) return;
    const id = lastNotifResponse.notification.request.identifier;
    if (handledNotifRef.current === id) return;
    handledNotifRef.current = id;
    const data = lastNotifResponse.notification.request.content.data;
    handleNotificationTap(data as any);
  }, [isNavReady, lastNotifResponse]);

  // Background/foreground tap: app was running or suspended
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const id = response.notification.request.identifier;
      if (handledNotifRef.current === id) return;
      handledNotifRef.current = id;
      const data = response.notification.request.content.data;
      handleNotificationTap(data as any);
    });
    return () => sub.remove();
  }, []);

  if (isLoading) {
    return <AppLoadingScreen />;
  }

  // Account is mid-30-day grace period — hold here instead of the normal
  // logged-in/logged-out branches below until they reactivate or decline.
  if (pendingReactivation) {
    return <ReactivateAccountScreen />;
  }

  return (
    <>
    <Modal visible={isSwitching} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent>
      <View style={[styles.switchOverlay, { backgroundColor: isDarkMode ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.5)' }]}>
        <View style={[styles.switchCard, { backgroundColor: switchingDestinationTheme.surfaceRaised, borderColor: switchingDestinationTheme.accent + '40' }]}>
          <ActivityIndicator size="large" color={switchingDestinationTheme.accent} />
          {/* State the hat being left as well as the one being entered — the
              two trees look alike on arrival, so direction is the only cue the
              user gets that the switch did what they expected. */}
          <Text style={[styles.switchFrom, { color: switchingDestinationTheme.sub }]}>
            {tr(switchingTo === 'provider' ? 'shared.modeSwitch.leavingClient' : 'shared.modeSwitch.leavingProvider')}
          </Text>
          <Text style={[styles.switchText, { color: switchingDestinationTheme.text }]}>
            {tr(switchingTo === 'provider' ? 'shared.modeSwitch.toProvider' : 'shared.modeSwitch.toClient')}
          </Text>
        </View>
      </View>
    </Modal>
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        navigationIntegration.registerNavigationContainer(navigationRef);
        setIsNavReady(true);
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: 'transparent' },
          cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      >
        {isLoggedIn ? (
          // ── Authenticated screens ───────────────────────────────────────────
          // SignUpStep1-5 are included here so logged-in users can navigate the
          // in-place upgrade flows (client→provider, provider→client) and the
          // "create a separate client account" path (ProviderAccountScreen's
          // "Create new account" button lands on SignUpStep1, the role picker)
          // without leaving the authenticated session.
          <>
            <Stack.Screen
              name="MainTabs"
              component={MainTabsComponent}
              // animation 'none' so the hat-switch reset above swaps the tab
              // tree instantly instead of sliding a new card in from the right
              // — the switch is an identity change behind a full-screen
              // overlay, not a push. MainTabs only ever sits at the bottom of
              // this stack, so nothing else animates on it: screens pushed
              // above it (SignUpStep*, ClaimProvider) still use their own
              // horizontal transition in both directions.
              options={{ cardStyle: { backgroundColor: '#F5E6FA' }, animation: 'none' }}
            />
            {/* MainTabs' own tabs each carry their own ErrorBoundary already;
                these upgrade-flow screens sit as MainTabs' siblings, not
                inside it, so they need the same per-screen boundary the auth
                stack below gets — otherwise a crash here still falls through
                to App.tsx's single root boundary. */}
            <Stack.Screen name="SignUpStep1">{(props) => <ErrorBoundary><SignUpStep1Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep2">{(props) => <ErrorBoundary><SignUpStep2Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep3">{(props) => <ErrorBoundary><SignUpStep3Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep4">{(props) => <ErrorBoundary><SignUpStep4Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep5">{(props) => <ErrorBoundary><SignUpStep5Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            {/* Reachable from ProviderProfileScreen's "Claim this business"
                CTA on an unclaimed listing — a logged-in client claiming a
                business ends up on the same SignUpStep1 upgrade path
                already registered above, just entered from a different
                starting point. */}
            <Stack.Screen name="ClaimProvider">{(props) => <ErrorBoundary><ClaimProviderScreen {...props} /></ErrorBoundary>}</Stack.Screen>
          </>
        ) : (
          // ── Auth screens only ───────────────────────────────────────────────
          // Every logged-in tab already gets its own ErrorBoundary (see
          // ClientTabNavigator/ProviderTabNavigator) so a crash in one tab
          // doesn't blank the others. These auth screens run before any tab
          // navigator exists, so without a boundary per screen here, a crash
          // on e.g. SignUpStep3 would fall through to App.tsx's single root
          // boundary instead — same fix, same reasoning, applied to the one
          // place that was still missing it.
          <>
            <Stack.Screen name="Welcome">{(props) => <ErrorBoundary><WelcomeScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="Login">{(props) => <ErrorBoundary><LoginScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="ClaimProvider">{(props) => <ErrorBoundary><ClaimProviderScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep1">{(props) => <ErrorBoundary><SignUpStep1Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep2">{(props) => <ErrorBoundary><SignUpStep2Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep3">{(props) => <ErrorBoundary><SignUpStep3Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep4">{(props) => <ErrorBoundary><SignUpStep4Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="SignUpStep5">{(props) => <ErrorBoundary><SignUpStep5Screen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="EmailVerification" options={{ gestureEnabled: false }}>{(props) => <ErrorBoundary><EmailVerificationScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="ForgotPassword">{(props) => <ErrorBoundary><ForgotPasswordScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="ResetPasswordOTP">{(props) => <ErrorBoundary><ResetPasswordOTPScreen {...props} /></ErrorBoundary>}</Stack.Screen>
            <Stack.Screen name="NewPassword">{(props) => <ErrorBoundary><NewPasswordScreen {...props} /></ErrorBoundary>}</Stack.Screen>
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
    {/* Above every screen, so Home's search icon can keep growing into
        Search's bar while Search fades in over Home. */}
    <SearchGrowLayer />
    <DialogHost />
    </>
  );
}

const styles = StyleSheet.create({
  switchOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  switchCard: {
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 36,
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
  },
  switchFrom: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  switchText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
