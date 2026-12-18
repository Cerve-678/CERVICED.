// App.tsx - WITH BookingProvider
// These two runtime requires are intentional: Reactotron is dev-only and the
// Stripe native module must not be evaluated in Expo Go. Both must remain
// conditional, ahead of normal app initialisation.
/* eslint-disable import/first, @typescript-eslint/no-require-imports */
if (__DEV__) {
  try {
    require('./src/utils/reactotron');
  } catch {
    console.log('Reactotron not configured');
  }
}

import React, { useEffect, useCallback } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useFonts } from 'expo-font';
import { APP_FONTS } from './src/constants/appFonts';
import * as SplashScreen from 'expo-splash-screen';
import AppNavigator from './src/navigation/AppNavigator';
import { FontProvider } from './src/contexts/FontContext';
import { CartProvider } from './src/contexts/CartContext';
import { BookingProvider } from './src/contexts/BookingContext';
import { AuthProvider } from './src/contexts/AuthContext';
import { RegistrationProvider } from './src/contexts/RegistrationContext';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';
import { DisplaySettingsProvider } from './src/contexts/DisplaySettingsContext';
import {
  StatusBarTintProvider,
  useStatusBarTint,
} from './src/contexts/StatusBarTintContext';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { WindowControlsInsetProvider } from './src/components/SafeArea';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import ErrorBoundary from './src/components/ErrorBoundary';
import AppLoadingScreen from './src/components/AppLoadingScreen';
import { storage, STORAGE_KEYS } from './src/utils/storage';
import { initSentry, navigationIntegration } from './src/lib/sentry';
import { scrubBreadcrumb, scrubSpan, scrubTransaction } from './src/utils/telemetryScrub';
import { installAuthErrorFilter } from './src/utils/logger';
import { applyFontScaleClamp } from './src/utils/fontScaleClamp';
import * as Sentry from '@sentry/react-native';
import { env } from './src/utils/env';
import { configureBeccaAI } from './src/services/becca/aiRuntime';
import { nvidiaBeccaInterpreter } from './src/services/becca/nvidiaInterpreter';
import { WidgetSync } from './src/widgets/HomeWidgetSync';

// expo-image uses an on-device disk cache by default. A bounded cache keeps
// provider and portfolio images fast without letting old images consume iOS
// storage indefinitely. Once full, the least useful cached images are evicted.
if (Platform.OS === 'ios') {
  Image.configureCache({
    maxDiskSize: 100 * 1024 * 1024, // 100 MB
    maxMemoryCost: 30 * 1024 * 1024, // 30 MB
    maxMemoryCount: 100,
  });
}

// Expo Go bundles the Expo-SDK-compatible Stripe native module, so card
// PaymentSheet testing can use the real provider there too. Apple Pay and
// Google Pay still require a development build because their native merchant
// configuration is not available in the generic Expo Go app.
const StripeProvider: React.ComponentType<{
  publishableKey: string;
  merchantIdentifier: string;
  urlScheme: string;
  children: React.ReactNode;
}> = require('@stripe/stripe-react-native').StripeProvider;

function StripeReturnHandler() {
  const { handleURLCallback } = require('@stripe/stripe-react-native').useStripe();
  useEffect(() => {
    const { Linking } = require('react-native');
    const handle = (url: string | null) => {
      // confirmPayment's redirects (PayPal) come back on <scheme>://safepay —
      // the SDK builds that URL itself from urlScheme.
      if (url && (url.startsWith('cerviced://stripe-redirect') || /^cerviced:\/\/safepay(?:[/?#]|$)/.test(url))) {
        handleURLCallback(url).catch(() => {});
      }
    };
    Linking.getInitialURL().then(handle).catch(() => {});
    const subscription = Linking.addEventListener('url', ({ url }: { url: string }) => handle(url));
    return () => subscription.remove();
  }, [handleURLCallback]);
  return null;
}

// Before the first render: caps how far the OS font-size setting can enlarge
// text, so an enlarged system font doesn't clip fixed-height rows and tile
// grids. Text still scales, just not without bound.
applyFontScaleClamp();

Sentry.init({
  dsn: 'https://ab030af3bc295ecbc70a310530bbfb6d@o4511817937453056.ingest.de.sentry.io/4511817960325200',

  // Privacy-first for a health-adjacent app (medical notes, allergies, DOB,
  // addresses, payment). Do NOT attach IP / cookies / user PII to events.
  sendDefaultPii: false,

  // Capture from release builds only — in dev, errors already show in the
  // terminal via logger. Flip to `true` temporarily to test capture in dev.
  enabled: !__DEV__,
  environment: __DEV__ ? 'development' : 'production',

  // Performance monitoring on 1 in 5 sessions: screen load times, app start,
  // and slow requests. Enough to see problems without using up the plan.
  // App Store Connect declares this as Performance Data, NOT linked to the
  // person — which only holds because of the scrubbing below.
  tracesSampleRate: 0.2,

  // Request addresses carry ids (`bookings?client_id=eq.<uuid>`); strip them
  // from spans, transactions and the breadcrumbs on error reports before
  // anything leaves the phone. See src/utils/telemetryScrub.ts.
  beforeSendSpan: span => scrubSpan(span),
  beforeSendTransaction: event => scrubTransaction(event),
  beforeBreadcrumb: breadcrumb => scrubBreadcrumb(breadcrumb),

  // Don't add Sentry's tracing headers to requests to Supabase or Stripe:
  // nothing on the server reads them, and it keeps third parties' requests
  // exactly as they were.
  tracePropagationTargets: [],

  // Session Replay intentionally OFF: it records screen sessions, which for this
  // app would capture sensitive personal/health data. Re-enable only with full
  // masking if ever needed.
  integrations: [Sentry.feedbackIntegration(), navigationIntegration],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

// Initialise crash reporting as early as possible (no-ops without a DSN).
initSentry();
installAuthErrorFilter();

// BeccaScreen picks this up for every new message. Without a registration she
// stays fully deterministic, so this single call is the whole on/off switch —
// gated per build by EXPO_PUBLIC_BECCA_AI_ENABLED.
configureBeccaAI(env.beccaAiEnabled ? nvidiaBeccaInterpreter : undefined);

SplashScreen.preventAutoHideAsync();

function AppContent() {
  return <AppNavigator />;
}

// The frosted strip is painted for pale screens, where it keeps the dark status
// bar icons legible over content scrolling under them. In dark mode it is
// tinted dark with light icons, for the same reason the other way round.
//
// This is only the default. A screen that renders its own
// <FocusAwareStatusBar> overrides the icon colour while it's the one showing.
//
// A screen whose top edge is dark (a provider's Black profile hero) gets no
// strip at all, only light icons. Tinting the strip dark instead looks right
// at the top of the page and wrong the moment you scroll: the strip is a fixed
// 44pt band, so pale content sliding under it turns it into a visible black
// bar across the top. Letting the screen's own hero show through has no edge
// to notice.
function StatusBarBlur() {
  const isDarkTopArea = useStatusBarTint();
  const { isDarkMode } = useTheme();
  return (
    <>
      <StatusBar style={isDarkTopArea || isDarkMode ? 'light' : 'dark'} />
      {!isDarkTopArea && (
        <BlurView intensity={20} tint={isDarkMode ? 'dark' : 'light'} style={styles.statusBarBlur} />
      )}
    </>
  );
}

export default Sentry.wrap(function App() {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);

  const appIsReady = fontsLoaded || !!fontError;

  const onLayoutRootView = useCallback(async () => {
    await SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    // Local defaults are best-effort background work. Home loads bookmarks
    // after authentication; a network request must never hold the splash open.
    const initializeApp = async () => {
      try {
        const existingBookmarks = await storage.getItem<string[]>(
          STORAGE_KEYS.BOOKMARKED_VIDEOS,
        );
        if (!existingBookmarks) {
          await storage.setItem(STORAGE_KEYS.BOOKMARKED_VIDEOS, []);
          console.log('Bookmarks storage initialized');
        }

        const settings = await storage.getItem(STORAGE_KEYS.SETTINGS);
        if (!settings) {
          await storage.setItem(STORAGE_KEYS.SETTINGS, {
            notifications: true,
            theme: 'light',
          });
          console.log('Settings storage initialized');
        }
      } catch (error) {
        console.error('Error initializing app storage:', error);
      }
    };
    void initializeApp();
  }, []);

  if (!appIsReady) {
    return <View style={styles.container} onLayout={onLayoutRootView}><AppLoadingScreen /></View>;
  }

  if (fontError) {
    console.error('Font loading error:', fontError);
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.container}>
        <SafeAreaProvider>
        <WindowControlsInsetProvider>
          <AuthProvider>
            <ThemeProvider>
              <DisplaySettingsProvider>
              <RegistrationProvider>
                <FontProvider customFontsLoaded={fontsLoaded && !fontError}>
                  <StripeProvider
                    publishableKey={
                      process.env['EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY'] ?? ''
                    }
                    merchantIdentifier="merchant.com.cerviced"
                    urlScheme="cerviced"
                  >
                    <StripeReturnHandler />
                    <CartProvider>
                      <BookingProvider>
                        <WidgetSync />
                        <StatusBarTintProvider>
                          <View
                            style={styles.container}
                            onLayout={onLayoutRootView}
                          >
                            <StatusBarBlur />
                            <AppContent />
                          </View>
                        </StatusBarTintProvider>
                      </BookingProvider>
                    </CartProvider>
                  </StripeProvider>
                </FontProvider>
              </RegistrationProvider>
              </DisplaySettingsProvider>
            </ThemeProvider>
          </AuthProvider>
        </WindowControlsInsetProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  statusBarBlur: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 44,
    zIndex: 1000,
  },
});
