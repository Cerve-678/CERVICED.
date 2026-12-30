import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProviderAccountScreen from '../../../screens/provider/ProviderAccountScreen';
import InfoRegScreen from '../../../screens/provider/InfoRegScreen';
import ProviderNotificationSettingsScreen from '../../../screens/provider/ProviderNotificationSettingsScreen';
import ProviderAchievementsScreen from '../../../screens/provider/ProviderAchievementsScreen';
import WrappedScreen from '../../../screens/shared/WrappedScreen';
import ProviderBookingHistoryScreen from '../../../screens/provider/ProviderBookingHistoryScreen';
import ProviderBookingDetailScreen from '../../../screens/provider/ProviderBookingDetailScreen';
import ProviderIntakeFormScreen from '../../../screens/provider/ProviderIntakeFormScreen';
import ProviderInboxScreen from '../../../screens/provider/ProviderInboxScreen';
import ProviderConversationScreen from '../../../screens/provider/ProviderConversationScreen';
import ChangePasswordScreen from '../../../screens/shared/ChangePasswordScreen';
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
import ProviderAnalyticsScreen from '../../../screens/provider/ProviderAnalyticsScreen';
import ProviderPromotionsScreen from '../../../screens/provider/ProviderPromotionsScreen';
import ProviderLoyaltyCardScreen from '../../../screens/provider/ProviderLoyaltyCardScreen';
import ProviderClienteleScreen from '../../../screens/provider/ProviderClienteleScreen';
import ProviderScheduleScreen from '../../../screens/provider/ProviderScheduleScreen';
import AddBookingScreen from '../../../screens/provider/AddBookingScreen';
import BusinessDetailsScreen from '../../../screens/provider/BusinessDetailsScreen';
import BusinessInfoScreen from '../../../screens/provider/BusinessInfoScreen';
import ServicesPricingScreen from '../../../screens/provider/ServicesPricingScreen';
import AboutYouScreen from '../../../screens/provider/AboutYouScreen';
import SchedulingScreen from '../../../screens/provider/SchedulingScreen';
import PaymentsScreen from '../../../screens/provider/PaymentsScreen';
import PoliciesScreen from '../../../screens/provider/PoliciesScreen';
import ProviderCommunicationsScreen from '../../../screens/provider/ProviderCommunicationsScreen';
import ProviderAutomationsScreen from '../../../screens/provider/ProviderAutomationsScreen';
import BusinessProfileScreen from '../../../screens/provider/BusinessProfileScreen';
import BrandingScreen from '../../../screens/provider/BrandingScreen';
import ProviderAccountInfoScreen from '../../../screens/provider/ProviderAccountInfoScreen';
import ProviderInfoPackScreen from '../../../screens/provider/ProviderInfoPackScreen';
import DevSettingsScreen from '../../../screens/shared/DevSettingsScreen';
import ProviderProfileScreen from '../../../screens/client/ProviderProfileScreen';
import FullCervicedFeaturesScreen from '../../../screens/provider/FullCervicedFeaturesScreen';
import { ProviderAccountStackParamList } from '../../types';

const ProviderAccountStack = createNativeStackNavigator<ProviderAccountStackParamList>();

const InfoRegComponent = InfoRegScreen as React.ComponentType<any>;
// The client-facing profile, opened by its owner to see it as clients do. It
// already knows when the viewer owns it (no Book for yourself, contact sheet
// instead of chat), so nothing here leads into a client-only flow.
const MyPublicProfileComponent = ProviderProfileScreen as React.ComponentType<any>;

/**
 * Also a link-only provider's Profile tab: the same Settings screen, where
 * ProviderAccountScreen swaps in their own hero buttons and Your Business rows
 * (see useAuth().myBookingMode).
 */
export default function ProviderAccountNavigator() {
  return (
    <ProviderAccountStack.Navigator initialRouteName="ProviderAccountMain">
      <ProviderAccountStack.Screen
        name="ProviderAccountMain"
        component={ProviderAccountScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="MyPublicProfile"
        component={MyPublicProfileComponent}
        options={{ headerShown: false }}
      />

      {/* Someone else's profile, opened by a provider-only account scanning their
          QR code. The screen knows it's in the provider hat: Book explains, and
          Message opens their public contact options, so nothing here leads into
          a client-only flow. */}
      <ProviderAccountStack.Screen
        name="PublicProviderProfile"
        component={MyPublicProfileComponent}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="FullCervicedFeatures"
        component={FullCervicedFeaturesScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="EditProfile"
        component={InfoRegComponent}
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />

      {/* The notifications list itself lives on the Home tab (bell button,
          push taps); this tab only holds which ones push. */}
      <ProviderAccountStack.Screen
        name="NotificationSettings"
        component={ProviderNotificationSettingsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Achievements"
        component={ProviderAchievementsScreen}
        options={{ headerShown: false }}
      />

      {/* CERVICED Wrapped is PARKED (owner, 2026-11-30): nothing navigates here
          until it's designed. Clients see a "Building…" row in Notifications. */}
      <ProviderAccountStack.Screen
        name="Wrapped"
        component={WrappedScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="BookingHistory"
        component={ProviderBookingHistoryScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="BookingDetail"
        component={ProviderBookingDetailScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderAccountStack.Screen
        name="ProviderIntakeForm"
        component={ProviderIntakeFormScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderAccountStack.Screen
        name="ProviderInbox"
        component={ProviderInboxScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="ProviderConversation"
        component={ProviderConversationScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderAccountStack.Screen
        name="Analytics"
        component={ProviderAnalyticsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Promotions"
        component={ProviderPromotionsScreen}
        options={{ headerShown: false }}
      />
      <ProviderAccountStack.Screen
        name="LoyaltyCard"
        component={ProviderLoyaltyCardScreen}
        options={{ headerShown: true, title: 'Loyalty card', headerBackTitle: 'Back', headerTransparent: true }}
      />

      <ProviderAccountStack.Screen
        name="Clientele"
        component={ProviderClienteleScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="ProviderSchedule"
        component={ProviderScheduleScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AddBooking"
        component={AddBookingScreen}
        options={{ headerShown: false, presentation: 'modal' }}
      />

      <ProviderAccountStack.Screen
        name="InfoPacks"
        component={ProviderInfoPackScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AccountInfo"
        component={ProviderAccountInfoScreen}
        options={{ headerShown: false }}
      />

      {/* Business Details is a hub; the sub-screens below each own a slice of
          what used to be one 671-line screen. Scheduling and Payments were
          added later, consolidating settings that had spread across
          ServicesPricing and Automations. */}
      <ProviderAccountStack.Screen
        name="BusinessDetails"
        component={BusinessDetailsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="BusinessInfo"
        component={BusinessInfoScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="ServicesPricing"
        component={ServicesPricingScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AboutYou"
        component={AboutYouScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Scheduling"
        component={SchedulingScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Payments"
        component={PaymentsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Policies"
        component={PoliciesScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Communications"
        component={ProviderCommunicationsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Automations"
        component={ProviderAutomationsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="BusinessProfile"
        component={BusinessProfileScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="Branding"
        component={BrandingScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="HelpCentre"
        component={HelpCentreScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="TextSizing"
        component={TextSizingScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="LanguageRegion"
        component={LanguageRegionScreen}
        options={{ headerShown: false }}
      />


      <ProviderAccountStack.Screen
        name="ReportProblem"
        component={ReportProblemScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AdminMoney"
        component={AdminMoneyScreen}
        options={{ headerShown: false }}
      />


      <ProviderAccountStack.Screen
        name="AdminLive"
        component={AdminLiveScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AdminCreateAccount"
        component={AdminCreateAccountScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AdminCreatedAccounts"
        component={AdminCreatedAccountsScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="AdminListingNudges"
        component={AdminListingNudgesScreen}
        options={{ headerShown: false }}
      />
      <ProviderAccountStack.Screen
        name="AdminTheWeekly"
        component={AdminTheWeeklyScreen}
        options={{ headerShown: false }}
      />

      <ProviderAccountStack.Screen
        name="DevSettings"
        component={DevSettingsScreen}
        options={{
          headerShown: false,
          presentation: 'fullScreenModal',
        }}
      />
    </ProviderAccountStack.Navigator>
  );
}
