import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import UserProfileScreen from '../../../screens/client/UserProfileScreen';
import ProviderProfileScreen from '../../../screens/client/ProviderProfileScreen';
import ProviderChatScreen from '../../../screens/client/ProviderChatScreen';
import MessagesScreen from '../../../screens/client/MessagesScreen';
import ProfileInfoScreen from '../../../screens/client/ProfileInfoScreen';
import BeautyProfileScreen from '../../../screens/client/BeautyProfileScreen';
import CircleScreen from '../../../screens/client/CircleScreen';
import ChangePasswordScreen from '../../../screens/shared/ChangePasswordScreen';
import NotificationsSettingsScreen from '../../../screens/client/NotificationsSettingsScreen';
import PaymentMethodsScreen from '../../../screens/client/PaymentMethodsScreen';
import HelpCentreScreen from '../../../screens/shared/HelpCentreScreen';
import TextSizingScreen from '../../../screens/shared/TextSizingScreen';
import LanguageRegionScreen from '../../../screens/shared/LanguageRegionScreen';
import ReportProblemScreen from '../../../screens/shared/ReportProblemScreen';
import AdminDashboardScreen from '../../../screens/shared/AdminDashboardScreen';
import AdminMoneyScreen from '../../../screens/shared/AdminMoneyScreen';
import AdminLiveScreen from '../../../screens/shared/AdminLiveScreen';
import AdminCreateAccountScreen from '../../../screens/shared/AdminCreateAccountScreen';
import AdminCreatedAccountsScreen from '../../../screens/shared/AdminCreatedAccountsScreen';
import AdminListingNudgesScreen from '../../../screens/shared/AdminListingNudgesScreen';
import AdminTheWeeklyScreen from '../../../screens/shared/AdminTheWeeklyScreen';
import PointsScreen from '../../../screens/client/PointsScreen';
import WrappedScreen from '../../../screens/shared/WrappedScreen';
import BookingsScreen from '../../../screens/client/BookingsScreen';
import ActivityCentreScreen from '../../../screens/client/ActivityCentreScreen';
import BookingDetailScreen from '../../../screens/client/BookingDetailScreen';
import { BOOKING_DETAIL_OPTIONS } from '../bookingDetailOptions';
import ExternalBookingDetailScreen from '../../../screens/client/ExternalBookingDetailScreen';
import RescheduleScreen from '../../../screens/client/RescheduleScreen';
import ClientIntakeFormScreen from '../../../screens/client/ClientIntakeFormScreen';
import BookmarkedProvidersScreen from '../../../screens/client/BookmarkedProvidersScreen';
import NotificationsScreen from '../../../screens/shared/NotificationsScreen';
import CartScreen from '../../../screens/client/CartScreen';
import DevSettingsScreen from '../../../screens/shared/DevSettingsScreen';
import InfoRegScreen from '../../../screens/provider/InfoRegScreen';
import { ProfileStackParamList } from '../../types';
import { useTheme } from '../../../contexts/ThemeContext';
import { tr } from '../../../i18n';
import { useTranslation } from '../../../i18n';

const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

export default function ProfileNavigator() {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { theme, palette } = useTheme();

  return (
    <ProfileStack.Navigator>
      <ProfileStack.Screen
        name="ProfileMain"
        component={UserProfileScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="ProfileInfo"
        component={ProfileInfoScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="BeautyProfile"
        component={BeautyProfileScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="Circle"
        component={CircleScreen}
        options={{
          title: tr('beautyProfile.circle.title'),
          presentation: 'card',
          headerBackTitle: tr('common.back'),
          headerShadowVisible: false,
          // palette.bg is what ThemedBackground paints, so the header and
          // the screen read as one surface (theme.background differs).
          headerStyle: { backgroundColor: palette.bg },
          headerTintColor: palette.text,
          headerTitleStyle: { fontFamily: 'BakbakOne-Regular', fontSize: 20, color: palette.text },
        }}
      />
      <ProfileStack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="NotificationsSettings"
        component={NotificationsSettingsScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="PaymentMethods"
        component={PaymentMethodsScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="HelpCentre"
        component={HelpCentreScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="TextSizing"
        component={TextSizingScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="LanguageRegion"
        component={LanguageRegionScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="ReportProblem"
        component={ReportProblemScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminMoney"
        component={AdminMoneyScreen}
        options={{ headerShown: false }}
      />

      <ProfileStack.Screen
        name="AdminLive"
        component={AdminLiveScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminCreateAccount"
        component={AdminCreateAccountScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminCreatedAccounts"
        component={AdminCreatedAccountsScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminListingNudges"
        component={AdminListingNudgesScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="AdminTheWeekly"
        component={AdminTheWeeklyScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen
        name="Points"
        component={PointsScreen}
        options={{ headerShown: false }}
      />
      {/* CERVICED Wrapped is PARKED (owner, 2026-11-30): nothing navigates here
          until it's designed. Clients see a "Building…" row in Notifications. */}
      <ProfileStack.Screen
        name="Wrapped"
        component={WrappedScreen}
        options={{ headerShown: false }}
      />

      <ProfileStack.Screen
        name="ProviderChat"
        component={ProviderChatScreen}
        options={{ headerShown: true, presentation: 'card', headerBackTitle: tr('common.back') }}
      />

      <ProfileStack.Screen
        name="Messages"
        component={MessagesScreen}
        options={{ headerShown: true, title: tr('profile.forYou.messages.title'), headerBackTitle: tr('common.back') }}
      />

      <ProfileStack.Screen
        name="ProviderProfile"
        component={ProviderProfileScreen}
        options={{
          title: tr('shared.nav.providerProfile'),
          presentation: 'card',
          headerBackTitle: tr('shared.nav.profile'),
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerTitleStyle: { color: theme.text },
        }}
      />

      {/* CartScreen renders its own header, so the native stack header must
          stay hidden (matches CartNavigator's CartMain). */}
      <ProfileStack.Screen
        name="CartMain"
        component={CartScreen}
        options={{
          presentation: 'card',
          headerShown: false,
        }}
      />

      <ProfileStack.Screen
        name="Bookings"
        component={BookingsScreen}
        options={{
          title: tr('shared.nav.trackAppointment'),
          presentation: 'card',
          headerBackTitle: tr('shared.nav.profile'),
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

      <ProfileStack.Screen
        name="ActivityCentre"
        component={ActivityCentreScreen}
        options={{
          title: tr('profile.forYou.activity.title'),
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

      <ProfileStack.Screen
        name="ClientIntakeForm"
        component={ClientIntakeFormScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProfileStack.Screen
        name="BookingDetail"
        component={BookingDetailScreen}
        // Set here, not only in the screen's own setOptions, so the first
        // frame of the push has no back-button text or route-name title.
        options={BOOKING_DETAIL_OPTIONS}
      />
      <ProfileStack.Screen
        name="ExternalBookingDetail"
        component={ExternalBookingDetailScreen}
        options={{ headerShown: true, presentation: 'card' }}
      />

      <ProfileStack.Screen
        name="Reschedule"
        component={RescheduleScreen}
        options={{ headerShown: true, presentation: 'card' }}
      />

      <ProfileStack.Screen
        name="BookmarkedProviders"
        component={BookmarkedProvidersScreen}
        options={{
          title: tr('shared.nav.savedProviders'),
          presentation: 'card',
          headerShown: false,
        }}
      />

      <ProfileStack.Group screenOptions={{
        presentation: 'fullScreenModal',
        headerBackTitle: tr('common.close'),
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
      }}>
        <ProfileStack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{
            title: tr('profile.pref.notifications.title'),
            presentation: 'formSheet',
            headerShown: false,
          }}
        />
        <ProfileStack.Screen
          name="DevSettings"
          component={DevSettingsScreen}
          options={{
            title: 'Developer Settings',
            presentation: 'fullScreenModal',
            headerShown: false,
          }}
        />
        <ProfileStack.Screen
          // @ts-ignore
          name="InfoReg"
          component={InfoRegScreen}
          options={{
            title: tr('shared.nav.providerRegistration'),
            presentation: 'fullScreenModal',
            headerShown: false,
          }}
        />
      </ProfileStack.Group>
    </ProfileStack.Navigator>
  );
}
