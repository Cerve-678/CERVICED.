import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { useBooking } from "../contexts/BookingContext";
import {
  clearClientWidgets,
  clearProviderWidgets,
  syncClientWidgets,
  syncProviderWidgets,
} from "./widgetSync";

/**
 * Keeps the home-screen widgets filled while the app runs. Native widgets
 * can't query Supabase themselves, so the app writes their text on sign-in,
 * whenever it comes back to the front, and when the client's bookings change.
 *
 * Widgets follow the account, not the hat in use: the client ones fill when
 * the account has a client profile, the provider one when it has a provider
 * profile. Signing out, losing that profile, or switching to another account
 * wipes them first, so one account's bookings never sit on another's screen
 * while (or if) the new account's refresh fails.
 */
export function WidgetSync() {
  const { isLoading, isLoggedIn, user, hatState, myProviderId } = useAuth();
  const { bookings } = useBooking();
  const userId = isLoggedIn ? user?.id ?? null : null;
  const clientOn = !!userId && hatState.owned.client;
  const providerId = userId && hatState.owned.provider ? myProviderId : null;
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    // Auth still restoring on launch: leave the widgets as they were, rather
    // than blanking them on every cold start only to refill them a moment later.
    if (Platform.OS === "web" || isLoading) return;
    const accountChanged = lastUserId.current !== null && lastUserId.current !== userId;
    lastUserId.current = userId;
    if (accountChanged || !clientOn) clearClientWidgets();
    if (accountChanged || !providerId) clearProviderWidgets();
    if (!clientOn && !providerId) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      if (clientOn) void syncClientWidgets();
      if (providerId) void syncProviderWidgets(providerId);
    });
    if (providerId) void syncProviderWidgets(providerId);
    return () => sub.remove();
  }, [isLoading, clientOn, providerId, userId]);

  useEffect(() => {
    if (Platform.OS !== "web" && !isLoading && clientOn) void syncClientWidgets();
  }, [isLoading, clientOn, userId, bookings]);

  return null;
}
