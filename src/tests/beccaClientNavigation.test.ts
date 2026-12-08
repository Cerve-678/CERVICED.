import { readFileSync } from "fs";
import { join } from "path";
import { normalizeAsk } from "../services/becca/askNormaliser";
import { getCapability } from "../services/becca/registry";
import { understand } from "../services/becca/matcher";
import type { BeccaHat, CapabilityContext } from "../services/becca/types";
import {
  CLIENT_BECCA_SCREENS,
  CLIENT_PROFILE_SCREENS,
  PROVIDER_TAB_NAV,
  isBeccaNavigationSuggestion,
} from "../services/becca/navigationContract";

// Becca answers "where is it?" by naming the path and opening the page, in
// both hats. The places are in clientNavigation.ts and providerNavigation.ts.

const route = (message: string, hat: BeccaHat = "client") =>
  understand(normalizeAsk(message), {}, hat).capabilityId;

const context = (rawMessage: string, hat: BeccaHat = "client", linkOnly = false): CapabilityContext => ({
  rawMessage,
  verbatimMessage: rawMessage,
  hat,
  entities: {},
  bookings: [],
  now: new Date("2026-12-07T12:00:00Z"),
  linkOnly,
});

const answer = (message: string) =>
  getCapability("meta.app_navigation", "client")!.run(context(normalizeAsk(message)));

const source = (path: string) => readFileSync(join(__dirname, "..", "..", path), "utf8");

describe("Becca finds places in the client app", () => {
  it.each([
    ["Where do I change my language?", "Language & Region", { profileScreen: "LanguageRegion" }],
    ["How do I make the text bigger?", "Text & Sizing", { profileScreen: "TextSizing" }],
    ["Where's dark mode?", "Dark Mode", { profileScreen: "ProfileMain" }],
    ["How do I turn on Face ID?", "Face ID", { profileScreen: "ProfileMain" }],
    ["Where is my beauty profile?", "Beauty Profile", { profileScreen: "BeautyProfile" }],
    ["How do I turn off notifications?", "Preferences → Notifications", { profileScreen: "NotificationsSettings" }],
    ["Where can I change my phone number?", "Account Management → Account", { profileScreen: "ProfileInfo" }],
    ["How do I delete my account?", "Delete Account", { profileScreen: "ProfileInfo" }],
    ["Where do I add a card?", "Payment Methods", { profileScreen: "PaymentMethods" }],
    ["Where's the privacy policy?", "Privacy Policy", { profileScreen: "Privacy" }],
    ["How do I log out?", "Log Out", { profileScreen: "ProfileMain" }],
    ["How do I become a provider?", "For Professionals", { profileScreen: "ProfileMain" }],
    ["Where do I contact support?", "Help Centre", { profileScreen: "HelpCentre" }],
    ["Where can I report a bug?", "Report a Problem", { profileScreen: "ReportProblem" }],
  ])("%s → names the path and opens it", async (ask, path, params) => {
    expect(route(ask)).toBe("meta.app_navigation");
    const result = await answer(ask);
    expect(result.text).toContain(path);
    expect(result.suggestions?.[0]?.data).toEqual({ screen: "Profile", params });
    expect(result.suggestions?.every((s) => isBeccaNavigationSuggestion("client", s))).toBe(true);
  });

  it.each([
    ["Where are my notifications?", "Notifications"],
    ["Where's my refund?", "ActivityCentre"],
    ["Take me to my basket", "CartMain"],
    ["Where is explore?", "Explore"],
  ])("%s → opens %s", async (ask, screen) => {
    expect(route(ask)).toBe("meta.app_navigation");
    const result = await answer(ask);
    expect(result.suggestions?.[0]?.data).toMatchObject({ screen });
    expect(result.suggestions?.every((s) => isBeccaNavigationSuggestion("client", s))).toBe(true);
  });

  it("answers a bare 'settings' with Profile rather than the Help Centre", async () => {
    const result = await answer("settings");
    expect(result.suggestions?.[0]?.data).toEqual({ screen: "Profile", params: { profileScreen: "ProfileMain" } });
  });

  it.each([
    "Do I have any messages?",
    "Where is my appointment?",
    "Show me my saved providers",
    "Rebook my last appointment",
    "How do I pay?",
    "Can I tip?",
    "Find me gel nails near me",
    "When am I due for my lashes?",
  ])("leaves a question that isn't about a page alone: %s", (ask) => {
    expect(route(ask)).not.toBe("meta.app_navigation");
  });

  it("only opens Profile pages that are registered on the Profile tab", () => {
    const navigator = source("src/navigation/client/tabs/ProfileNavigator.tsx");
    for (const screen of CLIENT_PROFILE_SCREENS) {
      expect(navigator).toContain(`name="${screen}"`);
    }
  });

  it("only pushes screens that are registered on Becca's own stack", () => {
    const navigator = source("src/navigation/client/tabs/BeccaNavigator.tsx");
    for (const screen of CLIENT_BECCA_SCREENS) {
      expect(navigator).toContain(`name="${screen}"`);
    }
  });
});

describe("Becca finds the rest of the provider Profile tab", () => {
  const providerAnswer = (message: string, linkOnly = false) =>
    getCapability("pv.app_navigation", "provider")!.run(context(normalizeAsk(message), "provider", linkOnly));

  it.each([
    ["How do I turn off notifications?", "notificationSettings", "Account → Notifications"],
    ["Where do I change my language?", "languageRegion", "Language & Region"],
    ["Where can I make the text bigger?", "textSizing", "Text Size & Font"],
    ["Where's the help centre?", "helpCentre", "Help Centre"],
    ["How do I report a problem?", "reportProblem", "Report a Problem"],
    ["Where are my achievements?", "achievements", "Achievements"],
    ["Where can I see my past bookings?", "history", "Booking History"],
    ["How do I switch to client mode?", "account", "For Clients"],
    ["Where are the terms and conditions?", "account", "App Info & Legal"],
  ])("%s → %s", async (ask, screen, path) => {
    expect(route(ask, "provider")).toBe("pv.app_navigation");
    const result = await providerAnswer(ask);
    expect(result.text).toContain(path);
    expect(result.suggestions?.[0]?.data).toMatchObject({ screen });
    expect(result.suggestions?.every((s) => isBeccaNavigationSuggestion("provider", s))).toBe(true);
  });

  it("gives a link-only pro the directions, with no button their Becca can't open", async () => {
    const result = await providerAnswer("Where do I change my language?", true);
    expect(result.text).toContain("Language & Region");
    expect(result.suggestions?.filter((s) => isBeccaNavigationSuggestion("provider", s, true))).toHaveLength(0);
  });

  it("leaves password, log out and delete account to pv.account, now opening the exact page", async () => {
    expect(route("How do I change my password?", "provider")).toBe("pv.account");
    expect(route("How do I log out?", "provider")).toBe("pv.account");
    expect(route("How do I delete my account?", "provider")).toBe("pv.account");
    const account = getCapability("pv.account", "provider")!;
    const password = await account.run(context("change my password", "provider"));
    expect(password.suggestions?.[0]?.data).toMatchObject({ screen: "changePassword" });
    const remove = await account.run(context("delete my account", "provider"));
    expect(remove.suggestions?.[0]?.data).toMatchObject({ screen: "accountInfo" });
  });

  it("still answers 'any notifications?' with the notifications themselves", () => {
    expect(route("Any notifications?", "provider")).toBe("pv.notifications");
  });

  it("only opens Profile pages that are registered on the provider Profile tab", () => {
    const navigator = source("src/navigation/provider/tabs/ProviderAccountNavigator.tsx");
    for (const { tab, screen } of Object.values(PROVIDER_TAB_NAV)) {
      if (tab === "Profile") expect(navigator).toContain(`name="${screen}"`);
    }
  });
});
