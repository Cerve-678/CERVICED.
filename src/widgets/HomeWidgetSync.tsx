import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { useBooking } from "../contexts/BookingContext";
import { clearHomeWidgets, syncHomeWidgets } from "./widgetSync";

/** Refresh on sign-in and return to the app. Native widgets cannot query Supabase themselves. */
export function WidgetSync() {
  const { isLoggedIn, user, hatState } = useAuth();
  const { bookings } = useBooking();
  const enabled = isLoggedIn && !!user && hatState.owned.client;

  useEffect(() => {
    if (Platform.OS === "web") return;
    if (!enabled) {
      clearHomeWidgets();
      return;
    }
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncHomeWidgets();
    });
    return () => sub.remove();
  }, [enabled, user?.id]);

  useEffect(() => {
    if (enabled) void syncHomeWidgets();
  }, [enabled, bookings]);

  return null;
}
