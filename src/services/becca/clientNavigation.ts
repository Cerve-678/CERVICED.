// Client "where is it?" index, shared by deterministic routing (matcher.ts)
// and the answer (meta.app_navigation in capabilities/client.ts). The client
// counterpart of providerNavigation.ts.
//
// Every path names the rows exactly as the client sees them
// (UserProfileScreen and its English catalog), and every chip is one
// navigationContract.ts can fulfil (beccaClientNavigation.test.ts checks
// both). Saved providers and looks, bookings and messages are left out on
// purpose: Becca already answers those with the client's own data and a
// link to the record, which is more useful than the page they live on.

export interface ClientDestination {
  title: string;
  path: string;
  detail: string;
  /** The navChip target: a navigation-contract screen key and its params. */
  screen: string;
  params?: Record<string, unknown>;
}

const profile = (profileScreen: string) => ({ screen: "Profile", params: { profileScreen } });

const destinations: { topic: RegExp; destination: ClientDestination }[] = [
  {
    topic: /\bpassword\b/i,
    destination: { title: "Change Password", path: "Profile → Account Management → Change Password", detail: "Set a new password there.", ...profile("ChangePassword") },
  },
  {
    topic: /\b(?:delete|close|deactivate) (?:my )?account\b/i,
    destination: { title: "Account", path: "Profile → Account Management → Account", detail: "Delete Account is at the bottom of that page.", ...profile("ProfileInfo") },
  },
  {
    // Settings before the list: "turn off notifications" is the switches,
    // "where are my notifications" is the list.
    topic: /\b(?:notification settings?|(?:turn|switch) (?:off|on) (?:my |the |all )?(?:push )?notifications|(?:stop|mute|manage|change) (?:my |the |all )?(?:push )?notifications|push notifications|marketing (?:emails?|messages))\b/i,
    destination: { title: "Notification settings", path: "Profile → Preferences → Notifications", detail: "Choose which bookings, reminders and marketing messages you get there.", ...profile("NotificationsSettings") },
  },
  {
    topic: /\bnotifications?\b/i,
    destination: { title: "Notifications", path: "the bell at the top of Home", detail: "Everything we've sent you is there.", screen: "Notifications" },
  },
  {
    topic: /\b(?:face ?id|touch ?id|biometrics?|fingerprint)\b/i,
    destination: { title: "Face ID", path: "Profile → Preferences → Face ID", detail: "Switch it on there for a quicker sign-in, on phones that have it.", ...profile("ProfileMain") },
  },
  {
    topic: /\b(?:dark mode|light mode|night mode|dark theme|appearance)\b/i,
    destination: { title: "Dark Mode", path: "Profile → Preferences → Dark Mode", detail: "Switch it on or off there.", ...profile("ProfileMain") },
  },
  {
    topic: /\b(?:text size|text sizing|font size|fonts?|(?:bigger|larger|smaller) text|text (?:bigger|larger|smaller))\b/i,
    destination: { title: "Text & Sizing", path: "Profile → Accessibility & Support → Text & Sizing", detail: "Change the text size and font there.", ...profile("TextSizing") },
  },
  {
    topic: /\b(?:languages?|region|translat\w*)\b/i,
    destination: { title: "Language & Region", path: "Profile → Accessibility & Support → Language & Region", detail: "Choose your language there.", ...profile("LanguageRegion") },
  },
  {
    topic: /\b(?:payment methods?|saved cards?|my cards?|(?:add|remove|change) (?:a |my )?(?:bank )?card)\b/i,
    destination: { title: "Payment Methods", path: "Profile → Account Management → Payment Methods", detail: "Add or remove a card there.", ...profile("PaymentMethods") },
  },
  {
    topic: /\b(?:account details|my account|my details|edit (?:my )?profile|profile details|my profile|personal details|date of birth|birthday|my (?:phone )?number|my name)\b/i,
    destination: { title: "Account", path: "Profile → Account Management → Account", detail: "Change your name, phone number and date of birth there.", ...profile("ProfileInfo") },
  },
  {
    topic: /\b(?:beauty profile|maintenance(?: reminders?)?)\b/i,
    destination: { title: "Beauty Profile", path: "Profile → For You → Beauty Profile", detail: "Your hair, skin and nails, and when you're due, are kept there.", ...profile("BeautyProfile") },
  },
  {
    topic: /\b(?:activity cent(?:re|er)|my refunds?|refund status|to-?do list)\b/i,
    destination: { title: "Activity Centre", path: "Profile → For You → Activity Centre", detail: "Refunds, reschedules and anything you need to do are there.", screen: "ActivityCentre" },
  },
  {
    topic: /\b(?:my points|points|rewards|loyalty)\b/i,
    destination: { title: "Points", path: "Profile → Points", detail: "Your points are there.", ...profile("Points") },
  },
  {
    topic: /\b(?:help cent(?:re|er)|faqs?|contact (?:support|you|cerviced|the team)|customer service|support)\b/i,
    destination: { title: "Help Centre", path: "Profile → Accessibility & Support → Help Centre", detail: "Answers to common questions, and a way to reach us, are there.", ...profile("HelpCentre") },
  },
  {
    topic: /\b(?:report (?:a |an )?(?:problem|bug|issue)|bugs?)\b/i,
    destination: { title: "Report a Problem", path: "Profile → App Info & Legal → Report a Problem", detail: "Tell us what went wrong there.", ...profile("ReportProblem") },
  },
  {
    topic: /\bprivacy(?: policy)?\b/i,
    destination: { title: "Privacy Policy", path: "Profile → App Info & Legal → Privacy Policy", detail: "It opens on our website.", ...profile("Privacy") },
  },
  {
    topic: /\b(?:terms(?: (?:and|&) conditions)?|t ?& ?cs?)\b/i,
    destination: { title: "Terms & Conditions", path: "Profile → App Info & Legal → Terms & Conditions", detail: "They open on our website.", ...profile("Terms") },
  },
  {
    topic: /\babout (?:the app|cerviced)\b/i,
    destination: { title: "About Cerviced", path: "Profile → App Info & Legal → About Cerviced", detail: "It opens on our website.", ...profile("About") },
  },
  {
    topic: /\b(?:provider mode|business mode|become a provider|switch to (?:provider|business)|list my services)\b/i,
    destination: { title: "For Professionals", path: "Profile → For Professionals", detail: "Tap Switch to Provider Mode, or Become a Provider to set up your business.", ...profile("ProfileMain") },
  },
  {
    topic: /\b(?:log ?out|sign ?out|log off)\b/i,
    destination: { title: "Log Out", path: "Profile, at the very bottom", detail: "Log Out is the last thing on the page.", ...profile("ProfileMain") },
  },
  {
    topic: /\b(?:cart|basket|checkout|check out)\b/i,
    destination: { title: "Your cart", path: "the basket on the bottom bar", detail: "Review your services and check out there.", screen: "CartMain" },
  },
  {
    topic: /\bexplore\b/i,
    destination: { title: "Explore", path: "the globe on the bottom bar", detail: "Looks from providers are there to browse and save.", screen: "Explore" },
  },
  {
    // Last: anything more specific ("notification settings") is matched above.
    topic: /\bsettings?\b/i,
    destination: { title: "Profile", path: "Profile, the last icon on the bottom bar", detail: "Your account, preferences and support are all there.", ...profile("ProfileMain") },
  },
];

export function clientDestination(message: string): ClientDestination | undefined {
  return destinations.find(({ topic }) => topic.test(message))?.destination;
}

/**
 * An ask to FIND or OPEN a place in the app, as opposed to a question about
 * what's in it. "Add" and "remove" are left out of the verbs on purpose:
 * "add my last booking to my cart" is a booking request, not a way to the cart.
 */
export function isClientNavigationAsk(message: string): boolean {
  if (!clientDestination(message)) return false;
  return /\b(?:where (?:do|can|is|are|would|will)|where's|wheres|how (?:do|can|would) i|how to|show me where|take me to|open|go to|get to|navigate|find (?:the|my)|(?:turn|switch) (?:on|off)|switch to|change|edit|update|set up|manage|enable|disable|delete|close|deactivate)\b/i.test(message);
}
