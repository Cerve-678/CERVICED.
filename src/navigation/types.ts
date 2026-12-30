// src/navigation/types.ts
import { CompositeScreenProps, NavigatorScreenParams } from "@react-navigation/native";
import { StackScreenProps } from "@react-navigation/stack";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { ProviderReschedulePolicy } from '../services/databaseService';
import type { RescheduleSlotDay } from '../features/bookings/suggestedRescheduleSlots';

// ============================================================================
// STACK PARAM LISTS
// ============================================================================

// Root Stack
export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<TabParamList>;
  Welcome: undefined;
  Login: undefined;
  // providerId — when present, jumps straight to the preview step for that
  // specific unclaimed listing (from a profile's "Claim this business"
  // button) instead of starting at the search step. See ClaimProviderScreen.
  ClaimProvider: { providerId?: string } | undefined;
  SignUpStep1: undefined;
  SignUpStep2: undefined;
  SignUpStep3: undefined;
  SignUpStep4: undefined;
  SignUpStep5: undefined;
  EmailVerification: { email: string };
  ForgotPassword: undefined;
  ResetPasswordOTP: { email: string };
  NewPassword: undefined;
};
// Home Stack
export type HomeStackParamList = {
  HomeMain: undefined;
  ProviderProfile: { providerId: string; source?: string; openServiceId?: string; bookIntent?: boolean; openWaitlistHoldId?: string };
  ProviderChat: {
    providerId: string;
    providerDbId: string;
    providerName: string;
    promptMode?: 'enquiry' | 'conversation';
  };
  Search: { initialQuery?: string; category?: string; morph?: boolean; area?: string };
  Bookings:
    | {
        openBookingId?: string;
        openReschedule?: boolean;
        openReview?: boolean;
        highlightBookingId?: string;
        initialTab?: "all" | "past";
        /** The on-the-day reminder: open Maps once the booking is open. */
        openDirections?: boolean;
      }
    | undefined;
  BookingDetail: { bookingId: string; openDirections?: boolean | undefined };
  /** The client's Activity Centre page (Bookings' tray button, Settings → For you). */
  ActivityCentre: undefined;
  ExternalBookingDetail: { externalBookingId: string };
  // knownPolicy: the booking screen already has it, so the picker needn't wait to re-read it.
  Reschedule: { bookingId: string; knownPolicy?: ProviderReschedulePolicy | undefined; preselect?: { date: string; time: string } };
  BookmarkedProviders: undefined;
  Notifications: undefined;
  CartMain: undefined;
  ClientIntakeForm: { formId: string; bookingId: string; serviceName?: string };
  Offers: undefined;
};

// Explore Stack
export type ExploreStackParamList = {
  /** openCollectionId: open that collection in Favourites (Home's Collections). */
  ExploreMain: { category?: string; openCollectionId?: string | undefined };
  ProviderProfile: { providerId: string; source?: string; openServiceId?: string; bookIntent?: boolean; openWaitlistHoldId?: string };
  ProviderChat: {
    providerId: string;
    providerDbId: string;
    providerName: string;
    promptMode?: 'enquiry' | 'conversation';
  };
  Search: { initialQuery?: string; category?: string; morph?: boolean; area?: string };
  BookmarkedProviders: undefined;
  CartMain: undefined;
};

// Becca Stack
export type BeccaStackParamList = {
  BeccaMain: { conversationId?: string };
  ProviderProfile: { providerId: string; source?: string; openServiceId?: string; bookIntent?: boolean; openWaitlistHoldId?: string };
  ProviderChat: {
    providerId: string;
    providerDbId: string;
    providerName: string;
    promptMode?: 'enquiry' | 'conversation';
  };
  Notifications: undefined;
  Bookings:
    | {
        openBookingId?: string;
        openReschedule?: boolean;
        openReview?: boolean;
        highlightBookingId?: string;
        initialTab?: "all" | "past";
        /** The on-the-day reminder: open Maps once the booking is open. */
        openDirections?: boolean;
      }
    | undefined;
  BookingDetail: { bookingId: string; openDirections?: boolean | undefined };
  /** The client's Activity Centre page (Bookings' tray button, Settings → For you). */
  ActivityCentre: undefined;
  ExternalBookingDetail: { externalBookingId: string };
  // knownPolicy: the booking screen already has it, so the picker needn't wait to re-read it.
  Reschedule: { bookingId: string; knownPolicy?: ProviderReschedulePolicy | undefined; preselect?: { date: string; time: string } };
  ClientIntakeForm: { formId: string; bookingId: string; serviceName?: string };
  CartMain: undefined;
};

// Provider Becca Stack — the isolated Becca tab used in PROVIDER mode. It
// deliberately registers NO client screens (no ProviderProfile / Bookings /
// Cart / client BookingDetail), so a provider can never bubble into a client
// screen. BookingDetail here is the PROVIDER booking detail.
export type ProviderBeccaStackParamList = {
  BeccaMain: { conversationId?: string };
  Notifications: undefined;
  BookingDetail: { bookingId: string; booking?: any; groupSiblings?: any[]; openReschedule?: boolean; suggestedSlots?: RescheduleSlotDay[] };
  // Becca's OWN copies of the provider screens her chips route to.
  //
  // Deliberately duplicated from ProviderHome/Profile/MyServices rather than
  // reached by a cross-tab navigate: a cross-tab jump lands the screen at its
  // tab root with an empty stack beneath it, so its close/back button fires an
  // unhandled GO_BACK. Pushing within THIS stack always leaves BeccaMain
  // underneath, so back returns to the conversation that sent you there.
  // Mirrors how the client BeccaNavigator already owns its own destinations.
  ProviderSchedule: undefined;
  Scheduling: undefined;
  AddBooking: import("../services/becca/manualBooking").ManualBookingDraft | undefined;
  Clientele: undefined;
  ProviderInbox:
    | { initialFilter?: "enquiries" | "messages" | "unread" }
    | undefined;
  ProviderConversation: {
    conversationId: string;
    clientUserId: string;
    clientName: string;
  };
  Promotions: undefined;
  LoyaltyCard: undefined;
  InfoPacks: undefined;
  ProviderIntakeForm:
    | { bookingId: string; clientUserId: string; serviceName: string; formId?: string }
    | { openTerms: true }
    | undefined;
  Analytics: undefined;
  BookingHistory: { initialTab?: 'history' | 'todo' } | undefined;
  Automations: undefined;
  Payments: undefined;
  Policies: undefined;
  Branding: undefined;
  FullCervicedFeatures: undefined;
};

// Cart Stack
export type CartStackParamList = {
  CartMain: undefined;
  ProviderProfile: { providerId: string; source?: string; openServiceId?: string; bookIntent?: boolean; openWaitlistHoldId?: string };
  ProviderChat: {
    providerId: string;
    providerDbId: string;
    providerName: string;
    promptMode?: 'enquiry' | 'conversation';
  };
  Bookings:
    | {
        openBookingId?: string;
        openReschedule?: boolean;
        openReview?: boolean;
        highlightBookingId?: string;
        initialTab?: "all" | "past";
        /** The on-the-day reminder: open Maps once the booking is open. */
        openDirections?: boolean;
      }
    | undefined;
  BookingDetail: { bookingId: string; openDirections?: boolean | undefined };
  /** The client's Activity Centre page (Bookings' tray button, Settings → For you). */
  ActivityCentre: undefined;
  ExternalBookingDetail: { externalBookingId: string };
  // knownPolicy: the booking screen already has it, so the picker needn't wait to re-read it.
  Reschedule: { bookingId: string; knownPolicy?: ProviderReschedulePolicy | undefined; preselect?: { date: string; time: string } };
  ClientIntakeForm: { formId: string; bookingId: string; serviceName?: string };
  Notifications: undefined;
};

// Profile Stack
export type ProfileStackParamList = {
  ProfileMain: undefined;
  /** `returnToTab` is set when checkout sends the client here to set their
   *  address — saving returns to that tab (where the cart, and its in-flight
   *  Confirm Your Details state, is still mounted) instead of falling back to
   *  ProfileMain. */
  ProfileInfo: { returnToTab?: string } | undefined;
  /** `openMaintenance` lands on the Maintenance view (a maintenance push or
   *  in-app notification); `focusItemId` scrolls to that item. `returnToTab`
   *  is set when another tab opened Maintenance (Home's pills): closing it
   *  goes back to that tab, not to the Beauty Profile landing. */
  BeautyProfile: { openMaintenance?: boolean; focusItemId?: string; returnToTab?: string } | undefined;
  /** Your circle: find people, follow requests, followers/following and the
   *  sharing switches. Reached from Beauty Profile. */
  Circle: undefined;
  ChangePassword: undefined;
  NotificationsSettings: undefined;
  PaymentMethods: undefined;
  HelpCentre: undefined;
  TextSizing: undefined;
  LanguageRegion: undefined;
  ReportProblem: undefined;
  /** Admin accounts only (admin_users); reached from the hidden settings row. */
  AdminDashboard: undefined;
  /** Admin accounts only; reached from the admin dashboard. */
  AdminMoney: undefined;
  /** Admin accounts only: everything happening on CERVICED, as it happens. */
  AdminLive: undefined;
  /** Admin accounts only: open a ready-to-use account with no emails, or
   *  (addDetailsForUserId) give a blank provider account its owner's details. */
  AdminCreateAccount: { addDetailsForUserId?: string } | undefined;
  /** Admin accounts only: every account opened from Create an account. */
  AdminCreatedAccounts: undefined;
  /** Admin accounts only: "Not on CERVICED yet" listings clients nudged to join. */
  AdminListingNudges: undefined;
  /** Admin accounts only: pick what goes in The Weekly email. */
  AdminTheWeekly: undefined;
  Points: undefined;
  /** CERVICED Wrapped: the client's year of completed appointments. */
  Wrapped: { side: 'client' };
  ProviderProfile: { providerId: string; source?: string; openServiceId?: string; bookIntent?: boolean; openWaitlistHoldId?: string };
  ProviderChat: {
    providerId: string;
    providerDbId: string;
    providerName: string;
    promptMode?: 'enquiry' | 'conversation';
  };
  Messages: undefined;
  Bookings:
    | {
        openBookingId?: string;
        openReschedule?: boolean;
        openReview?: boolean;
        highlightBookingId?: string;
        initialTab?: "all" | "past";
        /** The on-the-day reminder: open Maps once the booking is open. */
        openDirections?: boolean;
      }
    | undefined;
  BookingDetail: { bookingId: string; openDirections?: boolean | undefined };
  /** The client's Activity Centre page (Bookings' tray button, Settings → For you). */
  ActivityCentre: undefined;
  ExternalBookingDetail: { externalBookingId: string };
  // knownPolicy: the booking screen already has it, so the picker needn't wait to re-read it.
  Reschedule: { bookingId: string; knownPolicy?: ProviderReschedulePolicy | undefined; preselect?: { date: string; time: string } };
  BookmarkedProviders: undefined;
  Notifications: undefined;
  CartMain: undefined;
  ClientIntakeForm: { formId: string; bookingId: string; serviceName?: string };
  DevSettings: undefined;
  InfoReg: { transferProviderId?: string } | undefined;
};

// Provider Home Stack (Calendar/Scheduling)
export type ProviderHomeStackParamList = {
  // jumpToDate: set after AddBookingScreen creates a booking outside "today",
  // so the calendar opens straight to the day it was added on instead of
  // silently leaving the provider on whatever day they already had selected.
  // viewMode: lets a caller (the daily-recap notification) open the calendar
  // straight into the list view rather than whichever mode was last used.
  ProviderHomeMain: { jumpToDate?: string; viewMode?: 'list' } | undefined;
  AccountHolderDetails: { addDetailsForCurrentUser: true };
  // Link-only providers (booking_mode 'external') start this stack here
  // instead of the booking calendar — see ProviderTabNavigator.
  LinkOnlyHomeMain: undefined;
  LinkOnlyAnalytics: undefined;
  // What taking bookings through CERVICED would add (link-only providers).
  FullCervicedFeatures: undefined;
  // The provider Becca stack, pushed from the link-only Home (link-only
  // providers have no Becca tab).
  BeccaStack: NavigatorScreenParams<ProviderBeccaStackParamList> | undefined;
  ProviderSchedule: undefined;
  BookingHistory: { initialTab?: 'history' | 'todo' } | undefined;
  AddBooking: import("../services/becca/manualBooking").ManualBookingDraft | undefined;
  // Reachable from the Calendar tab's profile quick-actions. Registered here
  // (as well as on the Profile stack) so those actions PUSH instead of jumping
  // to the Profile tab root — a cross-tab jump left these at the root of a
  // fresh stack, so their back/save button fired an unhandled GO_BACK.
  EditProfile: { transferProviderId?: string; setupTarget?: 'contact' | 'terms' } | undefined;
  Branding: undefined;
  Policies: undefined;
  Payments: undefined;
  Automations: undefined;
  // Pushed from the link-only Dashboard's Profile strength rows (Instagram,
  // accessibility, payment methods), same reasoning as EditProfile above.
  BusinessInfo: undefined;
  // fromRescheduleRequest: set when opened from a reschedule-request notification,
  // so the screen can say so if that request is no longer open, instead of
  // quietly offering a fresh "propose new times" sheet for a request that's gone.
  BookingDetail: { bookingId: string; booking?: any; openReschedule?: boolean; fromRescheduleRequest?: boolean; groupSiblings?: any[]; suggestedSlots?: RescheduleSlotDay[] };
  ProviderIntakeForm:
    | {
        bookingId: string;
        clientUserId: string;
        serviceName: string;
        formId?: string;
      }
    // Straight into the Terms & Conditions builder, skipping the library —
    // the entry points for terms (Business Info, the profile-health
    // checklist) name the document, so landing on a list of every form and
    // asking the provider to find it again is a step backwards.
    | { openTerms: true }
    | undefined;
  Notifications: undefined;
  ProviderInbox:
    | { initialFilter?: "enquiries" | "messages" | "unread" }
    | undefined;
  ProviderConversation: {
    conversationId: string;
    clientUserId: string;
    clientName: string;
  };
  Promotions: undefined;
  LoyaltyCard: undefined;
  InfoPacks: undefined;
  Clientele: undefined;
};

// Provider Services Stack (profile preview + edit via InfoRegScreen)
export type ProviderServicesStackParamList = {
  ProviderServicesMain: undefined;
  // Tapping the logo on My Profile: their own profile, as clients see it.
  /** asPreview: the owner tapping their logo — no header, no buttons. */
  MyPublicProfile: { providerId: string; asPreview?: boolean };
  AccountHolderDetails: { addDetailsForCurrentUser: true };
  EditProfile: { transferProviderId?: string; setupTarget?: 'contact' | 'terms' } | undefined;
  // Pushed from EditProfile's "Your Terms & Conditions" card, so the form
  // builder opens with the profile editor beneath it instead of at a bare tab
  // root — same reasoning as Policies below. EditProfile sends the openTerms
  // shape; BookingDetail (below) sends the booking one.
  ProviderIntakeForm:
    | { bookingId: string; clientUserId: string; serviceName: string; formId?: string }
    | { openTerms: true }
    | undefined;
  // Pushed from the dashboard's Today cards, so a booking opens with the
  // profile beneath it — same reasoning as ProviderSchedule below.
  BookingDetail: { bookingId: string; booking?: any; groupSiblings?: any[] };
  Promotions: undefined;
  LoyaltyCard: undefined;
  InfoPacks: undefined;
  Clientele: undefined;
  // My Profile → Recent activity → See all opens History → All.
  BookingHistory: { initialTab?: 'history' | 'todo' } | undefined;
  // Pushed from the Clientele screen's Message button, for the same reason
  // ProviderSchedule is registered here — a cross-tab navigate would land the
  // conversation at a bare tab root and its back button would fire an
  // unhandled GO_BACK.
  ProviderConversation: {
    conversationId: string;
    clientUserId: string;
    clientName: string;
  };
  // Pushed from the availability card on the provider's own profile, so the
  // schedule opens with that profile beneath it instead of at a bare tab root.
  ProviderSchedule: undefined;
  // Pushed from the Manage section's Business info / Schedule tiles, same
  // reasoning as ProviderSchedule above.
  BusinessInfo: undefined;
  Scheduling: undefined;
  // Pushed from the dashboard's Booking policies / Branding cards, for the
  // same reason ProviderSchedule is registered here rather than jumped to on
  // the Account tab.
  Policies: undefined;
  Payments: undefined;
  Branding: undefined;
  // Pushed from the Profile Health checklist's automations step.
  Automations: undefined;
  // The Setup checklist page, opened from My Profile's setup card, and the
  // three Business Details screens its rows open. Registered here so each
  // push keeps My Profile beneath it, same reasoning as ProviderSchedule.
  SetupChecklist: undefined;
  ServicesPricing: undefined;
  AboutYou: undefined;
  Communications: undefined;
  // Pushed from the dashboard's saved-by-clients tile, same reasoning.
  Analytics: undefined;
  AddBooking: import("../services/becca/manualBooking").ManualBookingDraft | undefined;
};

// Provider Account Stack (settings for provider users)
export type ProviderAccountStackParamList = {
  ProviderAccountMain: undefined;
  // What taking bookings through CERVICED would add (link-only providers).
  FullCervicedFeatures: undefined;
  // Link-only providers' Profile tab root: their public profile + edit rows.
  // Their own public profile, exactly as clients see it.
  /** asPreview: the owner tapping their logo — no header, no buttons. */
  MyPublicProfile: { providerId: string; asPreview?: boolean };
  // Another provider's public profile, opened by scanning their QR code.
  PublicProviderProfile: { providerId: string; source?: string };
  EditProfile: { transferProviderId?: string; setupTarget?: 'contact' | 'terms' } | undefined;
  NotificationSettings: undefined;
  Achievements: undefined;
  /** CERVICED Wrapped: the provider's year of completed appointments. */
  Wrapped: { side: 'provider' };
  BookingHistory: { initialTab?: 'history' | 'todo' } | undefined;
  Analytics: undefined;
  Promotions: undefined;
  LoyaltyCard: undefined;
  InfoPacks: undefined;
  Clientele: undefined;
  ProviderSchedule: undefined;
  AddBooking: import("../services/becca/manualBooking").ManualBookingDraft | undefined;
  BookingDetail: { bookingId: string; booking?: any; groupSiblings?: any[] };
  ProviderIntakeForm:
    | {
        bookingId: string;
        clientUserId: string;
        serviceName: string;
        formId?: string;
      }
    // See the ProviderAccount stack's copy of this route.
    | { openTerms: true }
    | undefined;
  ProviderInbox:
    | { initialFilter?: "enquiries" | "messages" | "unread" }
    | undefined;
  ProviderConversation: {
    conversationId: string;
    clientUserId: string;
    clientName: string;
  };
  ChangePassword: undefined;
  AccountInfo: undefined;
  // Business Details is a hub over these sub-screens.
  BusinessDetails: undefined;
  BusinessInfo: undefined;
  ServicesPricing: undefined;
  AboutYou: undefined;
  Scheduling: undefined;
  Payments: undefined;
  Policies: undefined;
  Communications: undefined;
  Automations: undefined;
  BusinessProfile: undefined;
  Branding: undefined;
  HelpCentre: undefined;
  // In-app Text & Sizing / Language & Region settings (shared screens). The
  // client ProfileStackParamList registers these too — the preference itself is
  // device-global (DisplaySettingsContext, mounted above the hat switch), so
  // both hats reach the same single setting.
  TextSizing: undefined;
  LanguageRegion: undefined;
  ReportProblem: undefined;
  /** Admin accounts only (admin_users); reached from the hidden settings row. */
  AdminDashboard: undefined;
  /** Admin accounts only; reached from the admin dashboard. */
  AdminMoney: undefined;
  /** Admin accounts only: everything happening on CERVICED, as it happens. */
  AdminLive: undefined;
  /** Admin accounts only: open a ready-to-use account with no emails, or
   *  (addDetailsForUserId) give a blank provider account its owner's details. */
  AdminCreateAccount: { addDetailsForUserId?: string } | undefined;
  /** Admin accounts only: every account opened from Create an account. */
  AdminCreatedAccounts: undefined;
  /** Admin accounts only: "Not on CERVICED yet" listings clients nudged to join. */
  AdminListingNudges: undefined;
  /** Admin accounts only: pick what goes in The Weekly email. */
  AdminTheWeekly: undefined;
  DevSettings: undefined;
};

// Provider Tab Navigator
export type ProviderTabParamList = {
  // Provider mode uses the isolated Becca stack (no client screens).
  Becca: NavigatorScreenParams<ProviderBeccaStackParamList>;
  ProviderHome: NavigatorScreenParams<ProviderHomeStackParamList>;
  MyServices: NavigatorScreenParams<ProviderServicesStackParamList>;
  Profile: NavigatorScreenParams<ProviderAccountStackParamList>;
  // Link-only providers only (see ProviderTabNavigator).
  LinkOnlyPortfolio: NavigatorScreenParams<LinkOnlyPortfolioStackParamList>;
  LinkOnlyMessages: NavigatorScreenParams<LinkOnlyMessagesStackParamList>;
};

export type LinkOnlyPortfolioStackParamList = {
  LinkOnlyPortfolioMain: undefined;
  /** Their own profile, as clients see it (ProviderProfileScreen). */
  /** asPreview: the owner tapping their logo — no header, no buttons. */
  MyPublicProfile: { providerId: string; asPreview?: boolean };
};

export type LinkOnlyMessagesStackParamList = {
  ProviderInbox:
    | { initialFilter?: "enquiries" | "messages" | "unread" }
    | undefined;
  ProviderConversation: {
    conversationId: string;
    clientUserId: string;
    clientName: string;
  };
};

// Tab Navigator
export type TabParamList = {
  Becca: NavigatorScreenParams<BeccaStackParamList>;
  Explore: NavigatorScreenParams<ExploreStackParamList>;
  Home: NavigatorScreenParams<HomeStackParamList>;
  Cart: NavigatorScreenParams<CartStackParamList>;
  Profile: NavigatorScreenParams<ProfileStackParamList>;
};

// ============================================================================
// COMPOSITE SCREEN PROPS (for type-safe navigation across stacks and tabs)
// ============================================================================

export type HomeScreenProps<T extends keyof HomeStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<HomeStackParamList, T>,
    CompositeScreenProps<
      BottomTabScreenProps<TabParamList>,
      StackScreenProps<RootStackParamList>
    >
  >;

export type ExploreScreenProps<T extends keyof ExploreStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<ExploreStackParamList, T>,
    CompositeScreenProps<
      BottomTabScreenProps<TabParamList>,
      StackScreenProps<RootStackParamList>
    >
  >;

export type BeccaScreenProps<T extends keyof BeccaStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<BeccaStackParamList, T>,
    CompositeScreenProps<
      BottomTabScreenProps<TabParamList>,
      StackScreenProps<RootStackParamList>
    >
  >;

export type CartScreenProps<T extends keyof CartStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<CartStackParamList, T>,
    CompositeScreenProps<
      BottomTabScreenProps<TabParamList>,
      StackScreenProps<RootStackParamList>
    >
  >;

export type ProfileScreenProps<T extends keyof ProfileStackParamList> =
  CompositeScreenProps<
    NativeStackScreenProps<ProfileStackParamList, T>,
    CompositeScreenProps<
      BottomTabScreenProps<TabParamList>,
      StackScreenProps<RootStackParamList>
    >
  >;

export type ProviderHomeScreenProps<
  T extends keyof ProviderHomeStackParamList,
> = CompositeScreenProps<
  NativeStackScreenProps<ProviderHomeStackParamList, T>,
  CompositeScreenProps<
    BottomTabScreenProps<ProviderTabParamList>,
    StackScreenProps<RootStackParamList>
  >
>;

export type ProviderServicesScreenProps<
  T extends keyof ProviderServicesStackParamList,
> = CompositeScreenProps<
  NativeStackScreenProps<ProviderServicesStackParamList, T>,
  CompositeScreenProps<
    BottomTabScreenProps<ProviderTabParamList>,
    StackScreenProps<RootStackParamList>
  >
>;

// ============================================================================
// LEGACY SUPPORT (for backwards compatibility)
// ============================================================================

export type CartMainScreenProps = CartScreenProps<"CartMain">;

// ============================================================================
// PROVIDER ID HELPERS
// ============================================================================

export const getProviderIdFromName = (providerName: string): string =>
  providerName
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

export const getProviderDisplayName = (providerId: string): string =>
  providerId
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export const NAVIGATION_SOURCES = {
  HOME: "home",
  EXPLORE: "explore",
  BECCA: "becca",
  CART: "cart",
  PROFILE: "profile",
} as const;

export type NavigationSource =
  (typeof NAVIGATION_SOURCES)[keyof typeof NAVIGATION_SOURCES];

export const isValidProviderId = (id: string): boolean =>
  /^[a-z0-9-]+$/.test(id);
