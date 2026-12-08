import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ProviderMyProfileScreen from '../../../screens/provider/ProviderMyProfileScreen';
import AdminCreateAccountScreen from '../../../screens/shared/AdminCreateAccountScreen';
import InfoRegScreen from '../../../screens/provider/InfoRegScreen';
import ProviderIntakeFormScreen from '../../../screens/provider/ProviderIntakeFormScreen';
import ProviderPromotionsScreen from '../../../screens/provider/ProviderPromotionsScreen';
import ProviderLoyaltyCardScreen from '../../../screens/provider/ProviderLoyaltyCardScreen';
import ProviderClienteleScreen from '../../../screens/provider/ProviderClienteleScreen';
import ProviderBookingHistoryScreen from '../../../screens/provider/ProviderBookingHistoryScreen';
import ProviderInfoPackScreen from '../../../screens/provider/ProviderInfoPackScreen';
import ProviderConversationScreen from '../../../screens/provider/ProviderConversationScreen';
import ProviderScheduleScreen from '../../../screens/provider/ProviderScheduleScreen';
import BusinessInfoScreen from '../../../screens/provider/BusinessInfoScreen';
import SchedulingScreen from '../../../screens/provider/SchedulingScreen';
import PoliciesScreen from '../../../screens/provider/PoliciesScreen';
import PaymentsScreen from '../../../screens/provider/PaymentsScreen';
import BrandingScreen from '../../../screens/provider/BrandingScreen';
import ProviderAutomationsScreen from '../../../screens/provider/ProviderAutomationsScreen';
import SetupChecklistScreen from '../../../screens/provider/SetupChecklistScreen';
import ServicesPricingScreen from '../../../screens/provider/ServicesPricingScreen';
import AboutYouScreen from '../../../screens/provider/AboutYouScreen';
import ProviderCommunicationsScreen from '../../../screens/provider/ProviderCommunicationsScreen';
import ProviderAnalyticsScreen from '../../../screens/provider/ProviderAnalyticsScreen';
import AddBookingScreen from '../../../screens/provider/AddBookingScreen';
import ProviderProfileScreen from '../../../screens/client/ProviderProfileScreen';
import ProviderBookingDetailScreen from '../../../screens/provider/ProviderBookingDetailScreen';
import { ProviderServicesStackParamList } from '../../types';

const ProviderServicesStack = createNativeStackNavigator<ProviderServicesStackParamList>();

// InfoRegScreen was originally typed for ProfileStackParamList but works
// identically here — it only uses navigation.goBack() and local state
const InfoRegComponent = InfoRegScreen as React.ComponentType<any>;

export default function ProviderServicesNavigator() {

  return (
    <ProviderServicesStack.Navigator>
      <ProviderServicesStack.Screen
        name="ProviderServicesMain"
        component={ProviderMyProfileScreen}
        options={{ headerShown: false }}
      />

      {/* Tapping the logo on My Profile opens the client-facing preview with
          a brief fade, while retaining the full-screen swipe to close. */}
      <ProviderServicesStack.Screen
        name="MyPublicProfile"
        component={ProviderProfileScreen as React.ComponentType<any>}
        options={{
          headerShown: false,
          animation: 'fade',
          animationDuration: 250,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
        }}
      />

      <ProviderServicesStack.Screen
        name="AccountHolderDetails"
        component={AdminCreateAccountScreen}
        options={{ headerShown: false }}
      />

      <ProviderServicesStack.Screen
        name="EditProfile"
        component={InfoRegComponent}
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />

      {/* Reached from EditProfile's "Your Terms & Conditions" card. Registered
          HERE as well as on the Home/Account stacks so that tap PUSHES within
          this stack, leaving the profile editor underneath for back — same
          reasoning as Policies below. */}
      <ProviderServicesStack.Screen
        name="ProviderIntakeForm"
        component={ProviderIntakeFormScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderServicesStack.Screen
        name="Promotions"
        component={ProviderPromotionsScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />
      <ProviderServicesStack.Screen
        name="LoyaltyCard"
        component={ProviderLoyaltyCardScreen}
        options={{ headerShown: true, title: 'Loyalty card', headerBackTitle: 'Back', headerTransparent: true }}
      />
      <ProviderServicesStack.Screen
        name="Clientele"
        component={ProviderClienteleScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />
      {/* My Profile → Recent activity → See all opens History → All here,
          so back returns to My Profile rather than another tab's root. */}
      <ProviderServicesStack.Screen
        name="BookingHistory"
        component={ProviderBookingHistoryScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />
      <ProviderServicesStack.Screen
        name="InfoPacks"
        component={ProviderInfoPackScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from Clientele's Message button. Registered HERE (as well as
          on the Home/Becca/Account stacks) so that tap PUSHES within this
          stack, leaving Clientele underneath for back. */}
      <ProviderServicesStack.Screen
        name="ProviderConversation"
        component={ProviderConversationScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from the availability card on the provider's own profile.
          Registered HERE (as well as on the Home/Becca stacks) so that tap
          PUSHES within this stack — a cross-tab navigate would land the
          schedule at a fresh tab root and its back button would fire an
          unhandled GO_BACK, the same trap documented on the Home stack. */}
      <ProviderServicesStack.Screen
        name="ProviderSchedule"
        component={ProviderScheduleScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from the Manage section's Business info / Schedule and
          availability tiles. Registered HERE (as well as on the Account
          stack) for the same reason as ProviderSchedule above. */}
      <ProviderServicesStack.Screen
        name="BusinessInfo"
        component={BusinessInfoScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderServicesStack.Screen
        name="Scheduling"
        component={SchedulingScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from the dashboard's Booking policies and Branding cards.
          Registered HERE as well as on the Account stack for the same reason
          as ProviderSchedule above — a cross-tab navigate would land these at
          a fresh tab root and their back button would fire an unhandled
          GO_BACK. */}
      <ProviderServicesStack.Screen
        name="Policies"
        component={PoliciesScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderServicesStack.Screen
        name="Payments"
        component={PaymentsScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderServicesStack.Screen
        name="Branding"
        component={BrandingScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from Profile Health's "Set your automations" step. */}
      <ProviderServicesStack.Screen
        name="Automations"
        component={ProviderAutomationsScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* The Setup checklist page, opened from My Profile's setup card. */}
      <ProviderServicesStack.Screen
        name="SetupChecklist"
        component={SetupChecklistScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Opened from the Setup checklist's Business Details and Business
          Profile rows. Registered here (as well as on the Account stack) for
          the same reason as ProviderSchedule above. */}
      <ProviderServicesStack.Screen
        name="ServicesPricing"
        component={ServicesPricingScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />
      <ProviderServicesStack.Screen
        name="AboutYou"
        component={AboutYouScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />
      <ProviderServicesStack.Screen
        name="Communications"
        component={ProviderCommunicationsScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from the dashboard's saved-by-clients tile. Third stack to
          register it (Becca and Account have their own) for the same reason as
          Policies above. */}
      <ProviderServicesStack.Screen
        name="Analytics"
        component={ProviderAnalyticsScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      {/* Reached from the dashboard's Today cards. Registered HERE (as well as
          on the Home/Becca/Account stacks) for the same reason as
          ProviderSchedule above. */}
      <ProviderServicesStack.Screen
        name="BookingDetail"
        component={ProviderBookingDetailScreen}
        options={{ headerShown: false, presentation: 'card' }}
      />

      <ProviderServicesStack.Screen
        name="AddBooking"
        component={AddBookingScreen}
        options={{ headerShown: false, presentation: 'modal' }}
      />

    </ProviderServicesStack.Navigator>
  );
}
