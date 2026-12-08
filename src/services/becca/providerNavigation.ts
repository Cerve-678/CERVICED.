// Provider settings index shared by deterministic routing and the answer.
// Keep destinations tied to controls that actually exist in the app.

export interface ProviderDestination {
  title: string;
  path: string;
  screen: string;
  detail: string;
  fullBookingOnly?: boolean;
}

const destinations: { topic: RegExp; destination: ProviderDestination }[] = [
  {
    topic: /\bwalk[ -]?ins?\b/i,
    destination: { title: "Walk-ins welcome", path: "Business Details → Scheduling & Availability → Availability", screen: "bookingRules", detail: "Switch on Walk-ins welcome, then save your changes.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:working hours|opening hours|business hours|hours|schedule|diary|calendar|blocked dates?|days? off|time off|holidays?|breaks?)\b/i,
    destination: { title: "Working hours & blocked dates", path: "Schedule", screen: "schedule", detail: "Set your weekly hours, breaks or blocked dates there." },
  },
  {
    topic: /\b(?:booking rules?|booking notice|minimum notice|buffer time|daily (?:booking )?(?:cap|limit)|appointment intervals?|accept(?:ing)? new clients|group bookings?|availability windows?)\b/i,
    destination: { title: "Scheduling & Availability", path: "Business Details → Scheduling & Availability", screen: "bookingRules", detail: "Change your booking rules and availability options, then save.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:branding|brand colou?rs?|page styles?|logo)\b/i,
    destination: { title: "Branding", path: "Business Profile → Branding", screen: "branding", detail: "Change your page style, colours and logo there." },
  },
  {
    topic: /\b(?:services?|prices?|price list|menu|portfolio|photos?|specialit(?:y|ies))\b/i,
    destination: { title: "My Services", path: "My Services", screen: "services", detail: "Edit your services, prices and portfolio there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:cancellation (?:policy|notice|window)|reschedul(?:e|ing) policy|no[ -]?show policy|address release|(?:my |booking )?polic(?:y|ies))\b/i,
    destination: { title: "Policies & Info", path: "Business Profile → Business Details → Policies & Info", screen: "policies", detail: "Set your cancellation notice, rescheduling and no-show rules there.", fullBookingOnly: true },
  },
  {
    topic: /\bdeposits?\b/i,
    destination: { title: "Payments", path: "Business Profile → Payments & payouts", screen: "payments", detail: "Choose whether you take a deposit, and how much, there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:automations?|reminders?|rebooking nudges?|review requests?|waitlist)\b/i,
    destination: { title: "Automations", path: "Business Profile → Automations & Preferences", screen: "automations", detail: "Choose the reminders and messages CERVICED sends for you there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:promotions?|offers?|discounts?|promo codes?)\b/i,
    destination: { title: "Promotions", path: "Promotions", screen: "promotions", detail: "Create or change your promotions there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:info packs?|intake forms?|message templates?)\b/i,
    destination: { title: "Info Packs", path: "Info Packs", screen: "infopacks", detail: "Manage client information and forms there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:payment settings?|payouts?|bank details?|get paid|paid out|where(?: is|'s) my money)\b/i,
    destination: { title: "Payments", path: "Business Profile → Payments & payouts", screen: "payments", detail: "Review or update your payment details there.", fullBookingOnly: true },
  },
  {
    // Before Clientele, which "client" alone would otherwise match.
    topic: /\b(?:client mode|client account|switch to (?:a )?client)\b/i,
    destination: { title: "Client Mode", path: "Profile → For Clients", screen: "account", detail: "Tap Switch to Client Mode to book for yourself." },
  },
  {
    topic: /\b(?:clients?|clientele)\b/i,
    destination: { title: "Clientele", path: "Clientele", screen: "clients", detail: "Open your client list there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:messages?|inbox|conversations?)\b/i,
    destination: { title: "Messages", path: "Inbox", screen: "messages", detail: "Open your client conversations there." },
  },
  {
    topic: /\b(?:analytics|insights|performance)\b/i,
    destination: { title: "Analytics", path: "Analytics", screen: "analytics", detail: "View your business activity there.", fullBookingOnly: true },
  },
  // The rest of the Profile tab (ProviderAccountScreen), named as its rows
  // read. Password, log out and delete account are pv.account's. A link-only pro has these rows too, but Becca can't open that tab
  // from their Becca, so they get the directions without a button (the
  // engine drops a chip LINK_ONLY_PROVIDER_NAV doesn't list).
  {
    topic: /\b(?:notification settings?|(?:turn|switch) (?:off|on) (?:my |the |all )?(?:push )?notifications|(?:stop|mute|manage|change) (?:my |the |all )?(?:push )?notifications|push notifications)\b/i,
    destination: { title: "Notifications", path: "Profile → Account → Notifications", screen: "notificationSettings", detail: "Choose what we tell you about there." },
  },
  {
    topic: /\b(?:account info|account details|personal details)\b/i,
    destination: { title: "Account Info", path: "Profile → Account → Account Info", screen: "accountInfo", detail: "Your personal details are there." },
  },
  {
    topic: /\b(?:achievements?|badges?)\b/i,
    destination: { title: "Achievements", path: "Profile → Account → Achievements", screen: "achievements", detail: "See what you've unlocked there." },
  },
  {
    topic: /\b(?:booking history|(?:past|old|previous) bookings)\b/i,
    destination: { title: "Booking History", path: "Profile → My Business → Booking History", screen: "history", detail: "Every past booking is there.", fullBookingOnly: true },
  },
  {
    topic: /\b(?:text size|font size|(?:bigger|larger|smaller) text|text (?:bigger|larger|smaller))\b/i,
    destination: { title: "Text Size & Font", path: "Profile → Accessibility & Support → Text Size & Font", screen: "textSizing", detail: "Change the size and font of the app's text there." },
  },
  {
    topic: /\b(?:languages?|region|translat\w*)\b/i,
    destination: { title: "Language & Region", path: "Profile → Accessibility & Support → Language & Region", screen: "languageRegion", detail: "Choose your language there." },
  },
  {
    topic: /\b(?:help cent(?:re|er)|faqs?|contact (?:support|you|cerviced|the team)|customer service|support)\b/i,
    destination: { title: "Help Centre", path: "Profile → Accessibility & Support → Help Centre", screen: "helpCentre", detail: "Answers to common questions, and a way to reach us, are there." },
  },
  {
    topic: /\b(?:report (?:a |an )?(?:problem|bug|issue)|bugs?)\b/i,
    destination: { title: "Report a Problem", path: "Profile → App Info & Legal → Report a Problem", screen: "reportProblem", detail: "Tell us what went wrong there." },
  },
  {
    topic: /\b(?:privacy(?: policy)?|terms(?: (?:and|&) conditions)?|t ?& ?cs?|about (?:the app|cerviced))\b/i,
    destination: { title: "App Info & Legal", path: "Profile → App Info & Legal", screen: "account", detail: "About Cerviced, the Terms & Conditions and the Privacy Policy are there." },
  },
];

export function providerDestination(message: string): ProviderDestination | undefined {
  return destinations.find(({ topic }) => topic.test(message))?.destination;
}

export function isProviderNavigationAsk(message: string): boolean {
  if (!providerDestination(message)) return false;
  // This direct command is an existing Becca action with its own confirmation.
  if (/^set\s+(?:my\s+)?daily\s+(?:booking\s+)?(?:cap|limit)\b/i.test(message)) return false;
  // The analytics capability already opens Analytics while adding a useful
  // business summary; keep that established route for this exact command.
  if (/^open\s+(?:my\s+)?analytics\b/i.test(message)) return false;
  return /\b(?:where (?:do|can|is|are)|where's|wheres|how (?:do|can)|show me where|take me to|open|find|go to|navigate|set|set up|change|edit|update|switch|turn (?:on|off)|enable|disable|manage|add|remove|block out|create)\b/i.test(message);
}
