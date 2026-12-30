import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../../../screens/client/HomeScreen';
import BookingDetailScreen from '../../../screens/client/BookingDetailScreen';
import { BOOKING_DETAIL_OPTIONS } from '../bookingDetailOptions';
import ExternalBookingDetailScreen from '../../../screens/client/ExternalBookingDetailScreen';
import RescheduleScreen from '../../../screens/client/RescheduleScreen';
import ProviderProfileScreen from '../../../screens/client/ProviderProfileScreen';
import ProviderChatScreen from '../../../screens/client/ProviderChatScreen';
import SearchScreen from '../../../screens/client/SearchScreen';
import BookingsScreen from '../../../screens/client/BookingsScreen';
import ActivityCentreScreen from '../../../screens/client/ActivityCentreScreen';
import BookmarkedProvidersScreen from '../../../screens/client/BookmarkedProvidersScreen';
import NotificationsScreen from '../../../screens/shared/NotificationsScreen';
import CartScreen from '../../../screens/client/CartScreen';
import ClientIntakeFormScreen from '../../../screens/client/ClientIntakeFormScreen';
import OffersScreen from '../../../screens/client/OffersScreen';
import { HomeStackParamList } from '../../types';
import { useTranslation } from '../../../i18n';
import { useTheme } from '../../../contexts/ThemeContext';

const HomeStack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeNavigator() {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <HomeStack.Navigator>
      {/* Main home screen - no header */}
      <HomeStack.Screen
        name="HomeMain"
        component={HomeScreen}
        options={{ headerShown: false }}
      />

      <HomeStack.Screen
        name="ProviderChat"
        component={ProviderChatScreen}
        options={{ headerShown: true, presentation: 'card', headerBackTitle: t('common.back') }}
      />

      {/* PUSH NAVIGATION - Full screen as you requested */}
      <HomeStack.Screen
        name="ProviderProfile"
        component={ProviderProfileScreen}
        options={{
          title: t('shared.nav.providerProfile'),
          presentation: 'card', // Push navigation
          headerBackTitle: t('shared.nav.home'),
          headerStyle: {
            backgroundColor: theme.background,
          },
          headerTintColor: theme.text,
          headerTitleStyle: {
            color: theme.text,
          },
        }}
      />

      {/* PUSH NAVIGATION for BookmarkedProviders */}
      <HomeStack.Screen
        name="BookmarkedProviders"
        component={BookmarkedProvidersScreen}
        options={{
          title: t('shared.nav.yourProviders'),
          presentation: 'card', // Push navigation
          headerBackTitle: t('shared.nav.home'),
          headerStyle: {
            backgroundColor: theme.background,
          },
          headerTintColor: theme.text,
          headerTitleStyle: {
            color: theme.text,
          },
        }}
      />

      {/* Search fades in quickly: Home's search icon has already grown into
          Search's bar by then (SearchGrowOverlay), so the fade only brings in
          the header and results around it. */}
      <HomeStack.Screen
        name="Search"
        component={SearchScreen}
        options={{
          title: t('shared.nav.findYourCervice'),
          animation: 'fade',
          animationDuration: 180,
          headerBackTitle: t('common.back'),
          // Opaque and with no native search field from the very first
          // frame, the way SearchScreen draws its header: a see-through
          // header that Search only swapped out after mounting moved the
          // page just as the grown bar handed over, which read as a jump.
          headerTransparent: false,
        }}
      />

      {/* PUSH NAVIGATION for Bookings - MOVED FROM MODAL */}
      <HomeStack.Screen
        name="Bookings"
        component={BookingsScreen}
        options={{
          title: t('shared.nav.trackAppointment'),
          presentation: 'card',
          headerBackTitle: t('shared.nav.home'),
          headerTransparent: false,
          headerShadowVisible: false,
          headerTitleStyle: {
            fontFamily: 'BakbakOne',
            fontSize: 22,
            color: theme.text,
          },
          headerTintColor: theme.text,
        }}
      />

      <HomeStack.Screen
        name="ActivityCentre"
        component={ActivityCentreScreen}
        options={{
          title: t('profile.forYou.activity.title'),
          presentation: 'card',
          headerTransparent: false,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          headerTitleStyle: {
            fontFamily: 'BakbakOne',
            fontSize: 22,
            color: theme.text,
          },
          headerTintColor: theme.text,
        }}
      />

      {/* PUSH NAVIGATION for Cart — CartScreen renders its own header, so the
          native stack header must stay hidden (matches CartNavigator's CartMain). */}
      <HomeStack.Screen
        name="CartMain"
        component={CartScreen}
        options={{
          presentation: 'card', // Push navigation
          headerShown: false,
        }}
      />

      <HomeStack.Screen
        name="ClientIntakeForm"
        component={ClientIntakeFormScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <HomeStack.Screen
        name="Offers"
        component={OffersScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <HomeStack.Screen
        name="BookingDetail"
        component={BookingDetailScreen}
        // Set here, not only in the screen's own setOptions, so the first
        // frame of the push has no back-button text or route-name title.
        options={BOOKING_DETAIL_OPTIONS}
      />
      <HomeStack.Screen
        name="ExternalBookingDetail"
        component={ExternalBookingDetailScreen}
        options={{ headerShown: true, presentation: 'card' }}
      />

      <HomeStack.Screen
        name="Reschedule"
        component={RescheduleScreen}
        options={{ headerShown: true, presentation: 'card' }}
      />

      {/* SWIPE-DOWN MODAL - Notifications (formSheet style on iOS) */}
      <HomeStack.Group screenOptions={{
        presentation: 'modal',
        headerBackTitle: t('common.close'),
        headerStyle: {
          backgroundColor: 'transparent',
        },
        headerTintColor: theme.text,
        contentStyle: {
          backgroundColor: 'transparent',
        },
      }}>
        <HomeStack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{
            headerShown: false,
          }}
        />
      </HomeStack.Group>
    </HomeStack.Navigator>
  );
}
