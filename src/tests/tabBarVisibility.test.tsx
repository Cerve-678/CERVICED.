import React from "react";
import { Text } from "react-native";
import { act, render } from "@testing-library/react-native";
import {
  createNavigationContainerRef,
  NavigationContainer,
} from "@react-navigation/native";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  PROVIDER_HOME_TAB,
  QUICK_ACCESS_ROUTES,
  SETTINGS_TAB,
  stackHidesTabBar,
  tabStackRouteNames,
} from "../navigation/tabBarVisibility";

const settingsStackHidesTabBar = (route: string | undefined) =>
  stackHidesTabBar(SETTINGS_TAB, route ? [route] : []);

describe("Settings tab", () => {
  it("keeps the bar on client Profile, provider Settings and Business Profile", () => {
    expect(settingsStackHidesTabBar(undefined)).toBe(false);
    expect(settingsStackHidesTabBar("ProfileMain")).toBe(false);
    expect(settingsStackHidesTabBar("ProviderAccountMain")).toBe(false);
    expect(settingsStackHidesTabBar("BusinessProfile")).toBe(false);
  });

  it("hides it on every screen pushed on top, in both hats", () => {
    for (const route of [
      "Achievements", "NotificationSettings", "BusinessDetails", "Branding", "ProviderConversation",
      "NotificationsSettings", "Points", "BeautyProfile", "Bookings", "ProviderChat", "ClientIntakeForm",
    ]) {
      expect(settingsStackHidesTabBar(route)).toBe(true);
    }
  });
});

describe("provider Home tab", () => {
  it("keeps the bar on Home and on screens not opened from Quick Access", () => {
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, [])).toBe(false);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain"])).toBe(false);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "BookingDetail"])).toBe(false);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "Notifications"])).toBe(false);
  });

  it("hides it on every Quick Access screen and anything opened from one", () => {
    for (const route of QUICK_ACCESS_ROUTES) {
      expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", route])).toBe(true);
    }
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "ProviderInbox", "ProviderConversation"])).toBe(true);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "Clientele", "BookingDetail"])).toBe(true);
  });

  it("leaves other tabs alone, even on the same screens", () => {
    expect(stackHidesTabBar("MyServices", ["MyServicesMain", "Clientele"])).toBe(false);
    expect(stackHidesTabBar("LinkOnlyMessages", ["ProviderInbox"])).toBe(false);
  });
});

describe("the provider's chat with a client", () => {
  it("hides the bar when Message on a booking's details opens it, in every tab", () => {
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "BookingDetail", "ProviderConversation"])).toBe(true);
    expect(stackHidesTabBar("Becca", ["BeccaMain", "BookingDetail", "ProviderConversation"])).toBe(true);
    expect(stackHidesTabBar(SETTINGS_TAB, ["ProviderAccountMain", "BookingDetail", "ProviderConversation"])).toBe(true);
  });

  it("hides it however else the chat opens, and on a booking opened from the chat", () => {
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "ProviderConversation"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "Clientele", "ProviderConversation"])).toBe(true);
    expect(stackHidesTabBar("Becca", ["BeccaMain", "ProviderInbox", "ProviderConversation", "BookingDetail"])).toBe(true);
    expect(stackHidesTabBar("LinkOnlyMessages", ["ProviderInbox", "ProviderConversation"])).toBe(true);
  });
});

describe("screens that never show the bar", () => {
  it("hides it on Search from both client entry tabs, then restores it on a result profile", () => {
    for (const tab of ["Home", "Explore"]) {
      expect(stackHidesTabBar(tab, [`${tab}Main`, "Search"])).toBe(true);
      expect(stackHidesTabBar(tab, [`${tab}Main`, "Search", "ProviderProfile"])).toBe(false);
      expect(stackHidesTabBar(tab, [`${tab}Main`])).toBe(false);
    }
  });

  it("hides it on the Loyalty card, from My Profile, Promotions and Settings", () => {
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "LoyaltyCard"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "Promotions", "LoyaltyCard"])).toBe(true);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "Promotions", "LoyaltyCard"])).toBe(true);
    expect(stackHidesTabBar(SETTINGS_TAB, ["ProviderAccountMain", "LoyaltyCard"])).toBe(true);
    expect(stackHidesTabBar("Becca", ["BeccaMain", "LoyaltyCard"])).toBe(true);
    // My Profile itself keeps it.
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain"])).toBe(false);
  });

  it("hides it on the Setup checklist and the screens it opens", () => {
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "SetupChecklist"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "SetupChecklist", "AboutYou"])).toBe(true);
    // My Profile itself keeps it.
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain"])).toBe(false);
  });

  it("hides it on Payments, including when My Profile's Payouts card opens it", () => {
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "Payments"])).toBe(true);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "Payments"])).toBe(true);
    expect(stackHidesTabBar(SETTINGS_TAB, ["ProviderAccountMain", "Payments"])).toBe(true);
    // My Profile itself keeps it.
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain"])).toBe(false);
  });

  it("hides it on Deposits & rules, Analytics, Schedule and Availability from every tab", () => {
    for (const route of ["Policies", "Analytics", "Scheduling", "ProviderSchedule"]) {
      expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", route])).toBe(true);
      expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", route])).toBe(true);
      expect(stackHidesTabBar(SETTINGS_TAB, ["ProviderAccountMain", route])).toBe(true);
      expect(stackHidesTabBar("Becca", ["BeccaMain", route])).toBe(true);
    }
    // Payments opened from Analytics stays hidden too.
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain", "Analytics", "Payments"])).toBe(true);
    // My Profile itself keeps it.
    expect(stackHidesTabBar("MyServices", ["ProviderServicesMain"])).toBe(false);
  });

  it("hides it on Branding from every tab that opens it, and on anything opened from it", () => {
    expect(stackHidesTabBar(SETTINGS_TAB, ["ProviderAccountMain", "Branding"])).toBe(true);
    expect(stackHidesTabBar(PROVIDER_HOME_TAB, ["ProviderHomeMain", "Branding"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["MyServicesMain", "Branding"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["MyServicesMain", "Branding", "PolicyEditor"])).toBe(true);
    expect(stackHidesTabBar("MyServices", ["MyServicesMain"])).toBe(false);
  });

  it("hides it on the client's chat that Get In Touch opens from a provider's profile, in any tab", () => {
    for (const tab of ["Home", "Explore", "Becca", "Cart"]) {
      expect(stackHidesTabBar(tab, [`${tab}Main`, "ProviderProfile", "ProviderChat"])).toBe(true);
      // The profile itself keeps it.
      expect(stackHidesTabBar(tab, [`${tab}Main`, "ProviderProfile"])).toBe(false);
    }
  });
});

// The same reading IslandPillTabBar does, against a real tab + stack, so a
// navigation upgrade that changes what getFocusedRouteNameFromRoute returns
// shows up here.
it("follows the Settings stack as it is pushed and popped", () => {
  const Tab = createBottomTabNavigator();
  const Stack = createNativeStackNavigator();
  const ref = createNavigationContainerRef();
  const hidden = { current: false };

  const TabBar = ({ state }: BottomTabBarProps) => {
    const tab = state.routes[state.index]!;
    hidden.current = stackHidesTabBar(tab.name, tabStackRouteNames(tab));
    return null;
  };
  const Blank = () => <Text>screen</Text>;
  const Settings = () => (
    <Stack.Navigator>
      <Stack.Screen name="ProviderAccountMain" component={Blank} />
      <Stack.Screen name="BusinessProfile" component={Blank} />
      <Stack.Screen name="BusinessDetails" component={Blank} />
      <Stack.Screen name="Achievements" component={Blank} />
    </Stack.Navigator>
  );

  render(
    <NavigationContainer ref={ref}>
      <Tab.Navigator tabBar={(props) => <TabBar {...props} />}>
        <Tab.Screen name={SETTINGS_TAB} component={Settings} />
      </Tab.Navigator>
    </NavigationContainer>,
  );
  const navigate = (name: string) =>
    act(() => {
      (ref as unknown as { navigate: (n: string) => void }).navigate(name);
    });
  const back = () => act(() => ref.goBack());

  expect(hidden.current).toBe(false);
  navigate("Achievements");
  expect(hidden.current).toBe(true);
  back();
  expect(hidden.current).toBe(false);
  navigate("BusinessProfile");
  expect(hidden.current).toBe(false);
  navigate("BusinessDetails");
  expect(hidden.current).toBe(true);
  back();
  expect(hidden.current).toBe(false);
});

it("follows the provider Home stack into Quick Access and back", () => {
  const Tab = createBottomTabNavigator();
  const Stack = createNativeStackNavigator();
  const ref = createNavigationContainerRef();
  const hidden = { current: false };

  const TabBar = ({ state }: BottomTabBarProps) => {
    const tab = state.routes[state.index]!;
    hidden.current = stackHidesTabBar(tab.name, tabStackRouteNames(tab));
    return null;
  };
  const Blank = () => <Text>screen</Text>;
  const Home = () => (
    <Stack.Navigator>
      <Stack.Screen name="ProviderHomeMain" component={Blank} />
      <Stack.Screen name="BookingDetail" component={Blank} />
      <Stack.Screen name="ProviderInbox" component={Blank} />
      <Stack.Screen name="ProviderConversation" component={Blank} />
    </Stack.Navigator>
  );

  render(
    <NavigationContainer ref={ref}>
      <Tab.Navigator tabBar={(props) => <TabBar {...props} />}>
        <Tab.Screen name={PROVIDER_HOME_TAB} component={Home} />
      </Tab.Navigator>
    </NavigationContainer>,
  );
  const navigate = (name: string) =>
    act(() => {
      (ref as unknown as { navigate: (n: string) => void }).navigate(name);
    });
  const back = () => act(() => ref.goBack());

  expect(hidden.current).toBe(false);
  navigate("BookingDetail");
  expect(hidden.current).toBe(false);
  back();
  navigate("ProviderInbox");
  expect(hidden.current).toBe(true);
  navigate("ProviderConversation");
  expect(hidden.current).toBe(true);
  back();
  back();
  expect(hidden.current).toBe(false);
});
