// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo, ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotifications, unregisterPushToken, startExpoGoNotificationBridge } from '../services/pushNotificationService';
import { disableBiometric, isBiometricEnabledFor, saveBiometricSignIn } from '../services/biometricService';
import { registerModeSetter, resolveModeChange } from '../navigation/modeController';
import {
  getUserProfileById,
  upgradeUserToProvider,
  updateUserContactDetails,
  createSocialProfileIfMissing,
  updateClientProfileFields,
  cancelAccountDeletionRequest,
  deleteClientAccountProfile,
  deleteProviderAccountProfile,
  clearUserStorageFolder,
  setAuthAutoRefresh,
  signOutCurrentSession,
  signOutOnThisDeviceOnly,
  refreshAuthSession,
  subscribeToAuthStateChanges,
  getProviderOwnershipForUserId,
  becomeFullMember as becomeFullMemberRpc,
} from '../services/databaseService';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { resetExploreSeen } from '../utils/exploreSeen';
import { STORAGE_KEYS as LOCATION_STORAGE_KEYS } from '../utils/storage';
import { logger } from '../utils/logger';
import { momentsMemoryStorageKey } from '../features/social/momentsMemory';
import { homeSnapshotKey } from '../features/home/homeSnapshot';
import { forgetLastShown } from '../stores/lastShown';
import { useSocialSettingsStore } from '../stores/useSocialSettingsStore';
import { withTimeout } from '../utils/withTimeout';
import { toPickColumn } from '../features/beauty-profile/pickList';
import { clearAuthProfileSnapshot, readAuthProfileSnapshot, saveAuthProfileSnapshot } from '../services/authProfileSnapshot';
import { getAccountHatState, ownsHat, resolveActiveHat, type AccountHatState } from '../utils/accountHats';
import type { ProviderBookingMode } from '../types/database';
import { accountDeletionError } from '../utils/accountDeletionError';
import { revokeAppleSignInForDeletion, shouldRevokeAppleSignIn } from '../services/appleSignInRevocation';

export type AccountType = 'user' | 'provider';

/** Gaps between background retries of a profile load that failed. */
const PROFILE_RETRY_DELAYS_MS = [2_000, 10_000, 30_000];
// How long a sign-up code check may hold back the normal sign-in. If the
// screen never finishes (a stalled request, the person backing out), the next
// sign-in after this is handled as usual rather than ignored.
export const SIGNUP_VERIFICATION_HOLD_MS = 20_000;

/** Whether the once-per-session "which provider profile do I own?" lookup has
 *  produced an answer. 'failed' is deliberately distinct from a 'resolved'
 *  null: both leave myProviderId null, but only one of them means the account
 *  genuinely owns no provider profile. Collapsing the two would tell a provider
 *  they are not the owner of their own profile. */
export type OwnedProviderLookupStatus = 'pending' | 'resolved' | 'failed';

export interface UserData {
  id: string;
  name: string;
  email: string;
  phone: string;
  dob: string;
  accountType: AccountType;
  loginMethod: string;
  businessName?: string;
  businessEmail?: string;
  // Saved default address for mobile bookings, prefilled at checkout. Client
  // side only — a provider's own address lives on their provider record.
  clientAddress?: string | null;
  // The coarse half of the same answer: the area the client says they're in
  // ("Camden, London"), shown to a mobile provider before they accept while
  // clientAddress stays gated. Chosen, not derived — see migration
  // 20260827162000.
  clientArea?: string | null;
  needsEmailVerification?: boolean;
  hasClientProfile?: boolean;
  gender?: 'female' | 'male' | 'non-binary' | 'prefer-not-to-say' | null;
  has_kids?: boolean | null;
  birth_year?: number | null;
  service_interests?: string[] | null;
}

export interface ClientProfileData {
  dobDay: string;
  dobMonth: string;
  dobYear: string;
  hairType: string;
  skinType: string[];
  skinConcerns: string[];
  styleVibe: string[];
  allergies: string[];
  treatmentHistory: string[];
  medicalNotes: string;
  photographyConsent: boolean;
  serviceInterests: string[];
  serviceLocations: string[];
  /** "Where are you based?" from sign-up — users.client_area, the same column
   *  Account > Your area edits. Omitted or blank leaves the column alone. */
  clientArea?: string;
  maintenanceFrequency: string;
  referralSource: string;
  gender?: 'female' | 'male' | 'non-binary' | 'prefer-not-to-say' | null;
  has_kids?: boolean | null;
}

interface AuthContextType {
  isLoggedIn: boolean;
  isLoading: boolean;
  isSwitching: boolean;
  switchingTo: 'provider' | 'client';
  user: UserData | null;
  session: Session | null;
  /** The only account/hat shape UI code should interpret. */
  hatState: AccountHatState;
  /** The provider profile this account owns, or null if it owns none.
   *  Resolved once per session so a screen can answer "is this mine?"
   *  synchronously on first paint. Only meaningful when the status below is
   *  'resolved' — on 'failed' it is null because the answer is unknown, which
   *  is NOT the same as "owns none". */
  myProviderId: string | null;
  /** Whether the lookup above actually produced an answer. Anything other than
   *  'resolved' means ownership is unknown, and callers must withhold whatever
   *  an owner is never allowed to see rather than assume non-ownership. */
  myProviderIdStatus: OwnedProviderLookupStatus;
  /** Who takes this account's bookings as a provider: 'external' for a
   *  link-only professional (their own booking page), 'cerviced' otherwise,
   *  null for an account with no provider hat. Resolved with myProviderId,
   *  and from the sign-up answer before the providers row exists. */
  myBookingMode: ProviderBookingMode | null;
  /** Link-only → full member, one way, on the server only. Does NOT flip
   *  myBookingMode: the conversion screen lives inside the link-only tabs and
   *  would unmount mid-animation, so it calls enterFullMemberMode() when the
   *  provider taps through. Throws on failure; the caller shows the error. */
  becomeFullMember: () => Promise<void>;
  /** Swaps the provider tabs for the full set once becomeFullMember() has
   *  succeeded. Unmounts every link-only screen, including its caller. */
  enterFullMemberMode: () => void;
  switchMode: () => Promise<void>;
  upgradeToProvider: (businessName: string, businessEmail: string | null, extras?: {
    businessPhone?: string; instagram?: string; tiktok?: string; website?: string; businessType?: string;
    dobDay?: string; dobMonth?: string; dobYear?: string;
    serviceInterests?: string[]; serviceLocations?: string[];
    yearsExperience?: string;
    priceRange?: string; priceBands?: string[]; externalBookingUrl?: string; preferredContactMethods?: string[];
    accessibilityNotes?: string; languagesSpoken?: string[]; specialties?: string[];
    preferredPaymentMethods?: string[];
    referralSource?: string;
  }) => Promise<void>;
  addClientProfile: (profileData: ClientProfileData) => Promise<void>;
  login: (userData?: UserData) => void;
  beginSignupVerification: () => void;
  completeVerifiedSignup: (userData: UserData, verifiedSession: Session) => void;
  cancelSignupVerification: () => void;
  logout: () => Promise<void>;
  /** Face ID sign-in: swaps the token saved behind Face ID for a session.
   *  Throws if the token no longer works. */
  signInWithFaceIdToken: (refreshToken: string) => Promise<void>;
  deleteClientProfile: () => Promise<void>;
  deleteProviderProfile: () => Promise<void>;
  updateUser: (partial: Partial<UserData>) => Promise<void>;
  /** Set (to the ISO deletion_requested_at) when this login belongs to an
   *  account mid-30-day grace period — RootNavigation shows ReactivateAccountScreen
   *  instead of the normal app while this is non-null. */
  pendingReactivation: string | null;
  isReactivating: boolean;
  reactivateAccount: () => Promise<void>;
  declineReactivation: () => Promise<void>;
}

/** Best-effort cleanup of a user's own <uid>/ folder in a storage bucket —
 *  deleting the DB rows that referenced these files doesn't remove the
 *  actual objects, which would otherwise stay publicly reachable forever.
 *  Failures must never block account deletion, but they also must never
 *  vanish silently — log them so an orphaned file is at least debuggable. */
async function clearStorageFolder(bucket: string, uid: string): Promise<void> {
  try {
    await clearUserStorageFolder(bucket, uid);
  } catch (err: any) {
    logger.warn(`[AuthContext] storage cleanup threw (${bucket}/${uid}):`, err?.message ?? err);
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Invalidates profile responses when a newer session or sign-out arrives.
  const profileLoadVersion = useRef(0);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<UserData | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [activeMode, setActiveMode] = useState<'provider' | 'client'>('client');
  const hatState = useMemo(
    () => getAccountHatState(user?.accountType ?? null, user?.hasClientProfile, activeMode),
    [user?.accountType, user?.hasClientProfile, activeMode],
  );
  // Ownership of a provider profile, resolved once per session rather than
  // once per provider profile viewed. ProviderProfileScreen renders no
  // booking controls at all until it knows the viewer isn't the owner, so
  // asking per visit meant the Book button could only appear a round trip
  // after the profile had already painted.
  const [myProviderId, setMyProviderId] = useState<string | null>(null);
  const [myProviderIdStatus, setMyProviderIdStatus] =
    useState<OwnedProviderLookupStatus>('pending');
  const [myBookingMode, setMyBookingMode] = useState<ProviderBookingMode | null>(null);
  useEffect(() => {
    // Logged out: nobody owns anything, and there's nothing to look up.
    // Settled immediately so a signed-out browser isn't made to wait.
    if (!user?.id) {
      setMyProviderId(null);
      setMyBookingMode(null);
      setMyProviderIdStatus('resolved');
      return;
    }
    let cancelled = false;
    setMyProviderIdStatus('pending');
    void getProviderOwnershipForUserId(user.id)
      .then(({ providerId, bookingMode }) => {
        if (cancelled) return;
        setMyProviderId(providerId);
        setMyBookingMode(bookingMode);
        setMyProviderIdStatus('resolved');
      })
      .catch((error: unknown) => {
        // 'failed', not a resolved null. This lookup is one of the two things
        // deciding whether an account is offered a Book button on a profile,
        // and a null meaning "the query broke" must never be read as a null
        // meaning "owns no provider profile" — that hands the owner the one
        // control this gate exists to keep from them. Callers fall back to the
        // slower per-profile check on this path.
        logger.warn('[AuthContext] Could not resolve owned provider id:', error);
        if (cancelled) return;
        setMyProviderId(null);
        setMyBookingMode(null);
        setMyProviderIdStatus('failed');
      });
    return () => {
      cancelled = true;
    };
    // accountType is a dep, not just id: upgradeToProvider creates the row
    // mid-session and flips this same field, so without it a brand-new
    // provider would keep the null they were resolved to at login.
  }, [user?.id, user?.accountType]);

  const becomeFullMember = useCallback(async () => {
    try {
      await becomeFullMemberRpc();
    } catch (error) {
      // The RPC refuses when the account already takes bookings through
      // CERVICED — which is what a second call sees after a first one landed
      // server-side but never reached the app (a dropped response, a retry).
      // That's the outcome they asked for, not a failure: ask the DB what's
      // true and only rethrow if they really are still link-only.
      if (!user?.id) throw error;
      const { bookingMode } = await getProviderOwnershipForUserId(user.id);
      if (bookingMode !== 'cerviced') throw error;
    }
  }, [user?.id]);

  const enterFullMemberMode = useCallback(() => {
    setMyBookingMode('cerviced');
  }, []);

  // Mirrors activeMode for applyMode's noop check without pulling activeMode
  // into that callback's deps (which would otherwise force it to be
  // re-created — and re-registered via registerModeSetter — on every switch).
  const activeModeRef = useRef(activeMode);
  useEffect(() => { activeModeRef.current = activeMode; }, [activeMode]);

  // Restore the persisted hat, but never into a hat this account doesn't hold.
  // The saved mode is a device-local preference; `role` plus
  // `has_client_profile` state which hats exist. The server always wins.
  // deleting the provider hat on one device leaves another device booted into
  // an empty provider tree with no obvious way back (the switch control only
  // renders for accounts that actually have the other hat).
  const resolveRestoredMode = useCallback(
    (savedMode: string | null, role: AccountType, hasClientProfile?: boolean | null): 'provider' | 'client' =>
      resolveActiveHat(savedMode, role, hasClientProfile),
    []
  );
  const [isSwitching, setIsSwitching] = useState(false);
  const [switchingTo, setSwitchingTo] = useState<'provider' | 'client'>('client');
  const [pendingReactivation, setPendingReactivation] = useState<string | null>(null);
  const [isReactivating, setIsReactivating] = useState(false);
  // Tracks user-initiated logouts so SIGNED_OUT doesn't show a spurious alert
  const intentionalLogoutRef = useRef(false);
  // The auth subscription is intentionally installed once. Keep the latest
  // profile loader in a ref so it does not close over stale role-resolution
  // logic without repeatedly tearing down the Supabase subscription.
  const loadUserProfileRef = useRef<(activeSession: Session, options?: { isRetry?: boolean }) => Promise<void>>(async () => {});
  const userRef = useRef(user);
  userRef.current = user;
  // Launch only: the first profile load may open the app from the saved
  // profile copy instead of waiting on the server (authProfileSnapshot.ts).
  const startupRestorePendingRef = useRef(true);
  // True while `user` came from a users-row read this session, so only a
  // confirmed profile is ever saved. A metadata fallback never is, and nor is
  // the restored copy itself: re-saving it would renew its date on every
  // launch and its 30-day limit would never apply.
  const profileConfirmedRef = useRef(false);
  // When the sign-up code check started, or null when none is in progress.
  const signupVerificationRef = useRef<number | null>(null);
  const authSessionRef = useRef<Session | null>(null);
  // True while the login screen's Face ID sign-in is running. That sign-in
  // arrives as TOKEN_REFRESHED, not SIGNED_IN, so this is how the event tells
  // it from an ordinary refresh (which must never sign anyone in).
  const faceIdSignInRef = useRef(false);

  // Keep the saved copy current with every confirmed change to `user`,
  // including edits made in the app after launch.
  useEffect(() => {
    if (isLoggedIn && user && profileConfirmedRef.current) {
      void saveAuthProfileSnapshot(user);
    }
  }, [isLoggedIn, user]);

  // Signed in, but the users row couldn't be read, so the app is running on
  // session metadata with hats unknown. Nothing else would read it again until
  // the next launch, leaving a provider who has a client account being offered
  // a new one. Keep trying in the background, and again on every resume.
  const profileUnconfirmed = isLoggedIn && !!user && user.hasClientProfile === undefined;
  useEffect(() => {
    if (!profileUnconfirmed || !session) return;
    let stopped = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tryAgain = async () => {
      if (stopped || inFlight) return;
      inFlight = true;
      await loadUserProfileRef.current(session, { isRetry: true }).catch(() => {});
      inFlight = false;
    };
    const schedule = (attempt: number) => {
      const delay = PROFILE_RETRY_DELAYS_MS[attempt];
      if (delay === undefined) return;
      timer = setTimeout(() => {
        void tryAgain().then(() => {
          if (!stopped) schedule(attempt + 1);
        });
      }, delay);
    };
    schedule(0);
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') void tryAgain();
    });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      appStateSub.remove();
    };
  }, [profileUnconfirmed, session]);

  // Expo Go can't receive remote push (dropped in SDK 53) — mirror notification
  // rows as local notifications instead so content is still visible while
  // testing there. No-op on real builds. Re-subscribes whenever the logged-in
  // user changes, tears down on logout.
  useEffect(() => {
    if (!user?.id) return;
    const stopBridge = startExpoGoNotificationBridge(user.id);
    return stopBridge;
  }, [user?.id]);

  useEffect(() => {
    // Stop auto-refresh while backgrounded; restart when foregrounded.
    // Without this, the access token can expire while the app is in the background
    // and the first API call on foreground will get a 401 before the refresh completes.
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        setAuthAutoRefresh(true);
        // Keep the push token fresh on every resume, not just on cold launch / login.
        // This self-heals tokens after an APNs-key rotation or EAS project migration
        // without requiring the user to sign out and back in. Safe no-op when logged out.
        registerForPushNotifications().catch((err) => console.warn('[Push] foreground refresh failed:', err));
      } else {
        setAuthAutoRefresh(false);
      }
    });

    // onAuthStateChange fires INITIAL_SESSION immediately on subscribe,
    // so we only use it as the single source of truth — no separate getSession() call.
    const unsubscribeAuth = subscribeToAuthStateChanges(async (event, session) => {
      logger.log('[AuthContext] onAuthStateChange event:', event, '| user:', session?.user?.id ?? 'none');
      authSessionRef.current = session;
      // Don't auto-login during password recovery — let ResetPasswordOTP navigate to NewPassword
      if (event === 'PASSWORD_RECOVERY') {
        profileLoadVersion.current += 1;
        setSession(session);
        setIsLoading(false);
        return;
      }
      // TOKEN_REFRESHED: session is already updated. Don't re-run loadUserProfile —
      // a concurrent second call races with INITIAL_SESSION and whichever finishes
      // last would overwrite activeMode non-deterministically.
      // Exception: the refresh signInWithFaceIdToken asked for is a sign-in,
      // so it falls through below and loads the profile like any other.
      const isFaceIdSignIn = event === 'TOKEN_REFRESHED' && !!session && faceIdSignInRef.current;
      if (event === 'TOKEN_REFRESHED' && !isFaceIdSignIn) {
        if (!session) {
          profileLoadVersion.current += 1;
          intentionalLogoutRef.current = true;
          await signOutCurrentSession().catch(() => {});
          forgetLastShown();
          setUser(null);
          setIsLoggedIn(false);
          setSession(null);
          setIsLoading(false);
        }
        // The Face ID sign-in isn't saved on every refresh: log out saves the
        // latest one, which is the only time it's needed.
        return;
      }
      // USER_UPDATED fires when auth metadata changes (e.g. beauty profile save).
      // Session already has updated metadata — no need to reload from DB.
      if (event === 'USER_UPDATED') {
        setSession(session);
        return;
      }
      // SIGNED_OUT can be user-initiated (via logout()) or server-side (password changed
      // on another device, admin revocation, refresh token expired). Show an alert only
      // for the latter so the user isn't confused why they're on the login screen.
      if (event === 'SIGNED_OUT') {
        profileLoadVersion.current += 1;
        signupVerificationRef.current = null;
        if (!intentionalLogoutRef.current) {
          Alert.alert('Signed out', "You've been signed out. Please sign in again.");
        }
        intentionalLogoutRef.current = false;
        // Signed out here or by the server (password changed elsewhere, token
        // revoked): the saved profile copy goes with the session.
        profileConfirmedRef.current = false;
        void clearAuthProfileSnapshot();
        // And the lists screens remembered for this account (stores/lastShown).
        forgetLastShown();
        setUser(null);
        setIsLoggedIn(false);
        setSession(null);
        setPendingReactivation(null);
        setIsLoading(false);
        return;
      }
      setSession(session);
      if (session?.user) {
        // verifyOtp emits SIGNED_IN before the verification screen has saved
        // the signup answers. Let that screen finish the write and open the app
        // from its confirmed data, without racing an extra profile read.
        const heldSince = signupVerificationRef.current;
        if (event === 'SIGNED_IN' && heldSince !== null && Date.now() - heldSince < SIGNUP_VERIFICATION_HOLD_MS) {
          return;
        }
        await loadUserProfileRef.current(session);
      } else {
        profileLoadVersion.current += 1;
        // Launch found no session (or it couldn't be refreshed), so the next
        // profile load is a sign-in, which waits for the server rather than
        // any saved copy, and the copy of whoever was signed in goes.
        startupRestorePendingRef.current = false;
        profileConfirmedRef.current = false;
        void clearAuthProfileSnapshot();
        // And the lists screens remembered for this account (stores/lastShown).
        forgetLastShown();
        setUser(null);
        setIsLoggedIn(false);
        setIsLoading(false);
      }
    });

    return () => {
      profileLoadVersion.current += 1;
      unsubscribeAuth();
      appStateSub.remove();
    };
  }, []);

  const loadUserProfile = useCallback(async (session: Session, options?: { isRetry?: boolean }) => {
    const version = ++profileLoadVersion.current;
    const isCurrent = () => version === profileLoadVersion.current;
    const isRetry = options?.isRetry === true;
    // Set when launch opened the app from the saved profile copy.
    let shownFromSnapshot = false;
    // A failed read must never replace a profile that's already on screen with
    // session metadata, which can't say whether a provider has a client hat.
    const keepsShownProfile = () => {
      const current = userRef.current;
      return isRetry
        || shownFromSnapshot
        || (current?.id === session.user.id && typeof current.hasClientProfile === 'boolean');
    };
    // Consumed up front so that only the very first load after launch, with
    // any outcome, can ever use the copy.
    const isLaunchRestore = startupRestorePendingRef.current;
    startupRestorePendingRef.current = false;
    try {
      logger.log('[AuthContext] loadUserProfile for:', session.user.id, '| email_confirmed_at:', session.user.email_confirmed_at ?? 'NOT CONFIRMED');

      // The ONLY hard block: unverified email. Every other failure (DB errors,
      // missing rows, RLS, expired token mid-refresh) must NOT kick a signed-in
      // user back to the auth screen — that's a logout they didn't ask for.
      if (!session.user.email_confirmed_at) {
        setIsLoggedIn(false);
        setIsLoading(false);
        return;
      }

      const meta = session.user.user_metadata as Record<string, any>;

      // Launch: open the app straight away from the last confirmed profile,
      // then refresh it from the server below. The first request after the
      // API has been idle is the slowest one, and this used to hold the
      // loading screen for it. Any later load (sign-in, reactivation, hat
      // changes) still waits for the server as before.
      if (isLaunchRestore) {
        const saved = await readAuthProfileSnapshot<UserData>(session.user.id);
        if (!isCurrent()) return;
        if (saved) {
          const savedMode = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_MODE).catch(() => null);
          if (!isCurrent()) return;
          setActiveMode(resolveRestoredMode(savedMode, saved.accountType, saved.hasClientProfile === true));
          profileConfirmedRef.current = false;
          setUser(saved);
          setIsLoggedIn(true);
          setIsLoading(false);
          shownFromSnapshot = true;
          logger.log('[AuthContext] opened from saved profile — refreshing in background');
        }
      }

      let profile = null;
      let profileError: Error | null = null;
      try {
        profile = await withTimeout(
          getUserProfileById(session.user.id),
          // The short limit is there so sign-in isn't held on the loading
          // screen. A retry holds nothing up, and a slow answer is still an answer.
          isRetry ? 30_000 : 8_000,
          'Profile restore',
        );
      } catch (err: any) {
        profileError = err;
      }

      if (!isCurrent()) return;

      if (profileError && keepsShownProfile()) {
        // Already showing a real profile, which is better than session
        // metadata. Keep it; the next launch or sign-in tries again.
        logger.warn('[AuthContext] profile refresh failed — keeping shown profile:', profileError.message);
        registerForPushNotifications().catch((err) => logger.warn('[Push] registration failed:', err));
        return;
      }

      if (profileError) {
        // Transient failure — network, 401 from expired token before auto-refresh
        // completes, RLS policy, etc. Session is valid; keep the user logged in
        // using whatever is known from session metadata.
        logger.warn('[AuthContext] profile fetch error — staying logged in via metadata:', profileError.message);
        profileConfirmedRef.current = false;
        const role = (meta?.['role'] as AccountType) ?? 'user';
        const savedMode = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_MODE).catch(() => null);
        if (!isCurrent()) return;
        setActiveMode(resolveRestoredMode(savedMode, role));
        setUser({
          id: session.user.id,
          name: meta?.['name'] ?? session.user.email?.split('@')[0] ?? '',
          email: session.user.email ?? '',
          phone: meta?.['phone'] ?? '',
          dob: meta?.['dob'] ?? '',
          accountType: role,
          loginMethod: 'email',
          businessName: meta?.['business_name'],
          businessEmail: meta?.['business_email'],
          // hasClientProfile is deliberately absent: session metadata doesn't
          // carry it, and this branch only runs when the profile row couldn't be
          // read. Leaving it falsy means a provider briefly sees no client hat
          // rather than one the database hasn't confirmed — don't "fix" this by
          // guessing from role or dob, which is the inference the column replaced.
        });
        setIsLoggedIn(true);
        registerForPushNotifications().catch((err) => logger.warn('[Push] registration failed:', err));
        return;
      }

      // A first Apple or Google sign-in has a verified session and no users
      // row, and nothing else creates one. bookings.user_id needs it, as does
      // every profile save. The Before You Can Book checklist then asks for
      // whatever the sign-in didn't share. Failing here falls through to the
      // session-only path below, whose retry comes back through this.
      const signedInWith = session.user.app_metadata?.['provider'];
      if (!profile && session.user.email && signedInWith && signedInWith !== 'email') {
        try {
          await withTimeout(
            createSocialProfileIfMissing({
              id: session.user.id,
              email: session.user.email,
              loginMethod: signedInWith,
              nameFromSession: meta?.['full_name'] ?? meta?.['name'],
            }),
            8_000,
            'Profile create',
          );
          profile = await withTimeout(getUserProfileById(session.user.id), 8_000, 'Profile restore');
        } catch (err: any) {
          logger.warn('[AuthContext] could not create the profile row for a', signedInWith, 'sign-in:', err?.message);
        }
        if (!isCurrent()) return;
      }

      if (profile) {
        logger.log('[AuthContext] profile found — role:', profile.role);

        // Account is mid-30-day grace period (see supabase/account_deletion_grace_period.sql)
        // — hold at ReactivateAccountScreen instead of logging in normally.
        // A real session exists (needed to call cancel_account_deletion/sign out),
        // but isLoggedIn stays false so RootNavigation never shows the main app.
        if (profile.deletion_requested_at) {
          logger.log('[AuthContext] account pending deletion — holding for reactivation prompt');
          profileConfirmedRef.current = false;
          void clearAuthProfileSnapshot();
          setUser({
            id: profile.id,
            name: profile.name ?? '',
            email: profile.email ?? session.user.email ?? '',
            phone: profile.phone ?? '',
            dob: profile.dob ?? '',
            accountType: (profile.role as AccountType) ?? 'user',
            loginMethod: profile.login_method ?? 'email',
          });
          setPendingReactivation(profile.deletion_requested_at);
          setIsLoggedIn(false);
          return;
        }

        const role = (profile.role as AccountType) ?? 'user';
        const userData: UserData = {
          id: profile.id,
          name: profile.name ?? '',
          email: profile.email ?? session.user.email ?? '',
          phone: profile.phone ?? '',
          dob: profile.dob ?? '',
          accountType: role,
          loginMethod: profile.login_method ?? 'email',
          ...(profile.business_name != null ? { businessName: profile.business_name } : {}),
          ...(profile.business_email != null ? { businessEmail: profile.business_email } : {}),
          needsEmailVerification: !session.user.email_confirmed_at,
          // Read straight from the column that owns this (migration
          // 20260823105742). It used to be inferred as `role !== 'provider' ||
          // dob != null`, which made a provider's date of birth double as their
          // client-hat marker — so the client->provider upgrade, which never
          // asked for a DOB, dropped the hat on the next launch. Never infer it
          // again; a non-provider row is still true by backfill, not by rule.
          hasClientProfile: profile.has_client_profile === true,
          gender: (profile as any).gender ?? null,
          has_kids: (profile as any).has_kids ?? null,
          birth_year: (profile as any).birth_year ?? null,
          service_interests: profile.service_interests ?? null,
          clientAddress: profile.client_address ?? null,
          clientArea: profile.client_area ?? null,
        };
        const savedMode = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_MODE).catch(() => null);
        if (!isCurrent()) return;
        const restoredMode = resolveRestoredMode(savedMode, role, profile.has_client_profile === true);
        setActiveMode(restoredMode);
        // Persist the corrected hat so the stale value can't win a later restore
        // (e.g. if the next launch hits the metadata-fallback path instead).
        if (restoredMode !== savedMode) {
          await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, restoredMode).catch(() => {});
        }
        if (!isCurrent()) return;
        profileConfirmedRef.current = true;
        setUser(userData);
        setIsLoggedIn(true);
        logger.log('[AuthContext] setIsLoggedIn(true) — navigating in');
        registerForPushNotifications().catch((err) => logger.warn('[Push] registration failed:', err));
      } else if (keepsShownProfile()) {
        // RLS answers a read sent without a valid token with zero rows, which
        // looks exactly like a missing row, so this isn't proof the row is gone.
        logger.warn('[AuthContext] profile read returned no row — keeping shown profile');
      } else {
        // PGRST116: no profile row yet.
        // (a) New signup race — upsert in EmailVerificationScreen hasn't completed.
        //     user_metadata carries name/role from signUp call.
        // (b) Missing row for an existing account.
        // (c) A read sent without a valid token, which RLS answers with zero rows.
        // In all cases: session is valid, keep the user logged in. The retry
        // effect reads the row again.
        profileConfirmedRef.current = false;
        void clearAuthProfileSnapshot();
        if (meta?.['name']) {
          logger.log('[AuthContext] no profile row — signup race, using metadata fallback');
          const role = (meta['role'] as AccountType) ?? 'user';
          setUser({
            id: session.user.id,
            name: meta['name'] ?? '',
            email: session.user.email ?? '',
            phone: meta['phone'] ?? '',
            dob: meta['dob'] ?? '',
            accountType: role,
            loginMethod: 'email',
            businessName: meta['business_name'] ?? undefined,
            businessEmail: meta['business_email'] ?? undefined,
          });
          setActiveMode(role === 'provider' ? 'provider' : 'client');
          setIsLoggedIn(true);
          registerForPushNotifications().catch((err) => console.warn('[Push] registration failed:', err));
        } else {
          // No profile row and no metadata — use email-derived name as minimal data.
          // User stays logged in; profile will populate once the DB row is created.
          logger.log('[AuthContext] no profile row and no metadata — logging in with minimal session data');
          setUser({
            id: session.user.id,
            name: session.user.email?.split('@')[0] ?? '',
            email: session.user.email ?? '',
            phone: '',
            dob: '',
            accountType: 'user',
            loginMethod: 'email',
          });
          setActiveMode('client');
          setIsLoggedIn(true);
        }
      }
    } catch (error) {
      if (!isCurrent()) return;
      // Unexpected JS error. Don't sign the user out — the session is still valid.
      // Fall back to session metadata so they stay in the app.
      logger.error('[AuthContext] unexpected error in loadUserProfile:', error);
      // Already showing a real profile: keep it rather than downgrading
      // to session metadata.
      if (keepsShownProfile()) return;
      // The metadata user below must never be saved over a real copy.
      profileConfirmedRef.current = false;
      try {
        const meta = session.user.user_metadata as Record<string, any>;
        const role = (meta?.['role'] as AccountType) ?? 'user';
        const savedMode = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_MODE).catch(() => null);
        if (!isCurrent()) return;
        setUser({
          id: session.user.id,
          name: meta?.['name'] ?? session.user.email?.split('@')[0] ?? '',
          email: session.user.email ?? '',
          phone: '',
          dob: '',
          accountType: role,
          loginMethod: 'email',
        });
        setActiveMode(resolveRestoredMode(savedMode, role));
        setIsLoggedIn(true);
      } catch {
        if (isCurrent()) setIsLoggedIn(false);
      }
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }, [resolveRestoredMode]);

  loadUserProfileRef.current = loadUserProfile;

  // Directly set the mode (used by notification taps / deep-links that must land
  // in a specific hat). Exposed to non-React code via the mode controller so the
  // push tap handler can switch hats before deep-linking.
  //
  // This is the one chokepoint every mode-change path (switchMode, and
  // requestMode from outside React) funnels through, so it's the only place
  // that needs to enforce hat ownership. Without this check, a client-only
  // account could be driven into the provider navigator (or vice versa) by
  // anything that can call requestMode/switchMode — e.g. a forged/stray
  // notification payload — even though nothing ever granted that hat.
  // Falls back to whichever hat the account actually holds rather than a
  // silent no-op, so a rejected switch still lands somewhere real.
  const applyMode = useCallback(async (mode: 'provider' | 'client') => {
    const role = user?.accountType ?? 'user';
    const ownsProvider = ownsHat(role, user?.hasClientProfile, 'provider');
    const allowed = ownsHat(role, user?.hasClientProfile, mode);
    const resolved = allowed ? mode : (ownsProvider ? 'provider' : 'client');
    if (!allowed) {
      logger.warn(`[AuthContext] applyMode('${mode}') rejected — account does not hold that hat; staying on '${resolved}'`);
    }
    // If this doesn't actually change activeMode (already in `resolved`, or
    // rejected back to the hat we're already in), React bails out of
    // re-rendering — RootNavigation's activeMode effect never re-fires, so
    // resolveModeChange() must be called directly here or requestMode()
    // callers would hang waiting for a re-render that never happens.
    const isNoop = resolved === activeModeRef.current;
    setActiveMode(resolved);
    await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, resolved).catch(() => {});
    if (isNoop) resolveModeChange(resolved);
  }, [user?.accountType, user?.hasClientProfile]);

  useEffect(() => {
    registerModeSetter((mode) => { applyMode(mode).catch(() => {}); });
  }, [applyMode]);

  const switchMode = useCallback(async () => {
    const next = activeMode === 'provider' ? 'client' : 'provider';
    const role = user?.accountType ?? 'user';
    const allowed = ownsHat(role, user?.hasClientProfile, next);
    if (!allowed) {
      logger.warn(`[AuthContext] switchMode() to '${next}' rejected — account does not hold that hat`);
      return;
    }
    setSwitchingTo(next);
    setIsSwitching(true);
    // Brief pause so the overlay renders before the navigator swaps
    await new Promise(resolve => setTimeout(resolve, 300));
    setActiveMode(next);
    await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, next).catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 600));
    setIsSwitching(false);
  }, [activeMode, user?.accountType, user?.hasClientProfile]);

  // Upgrades an existing client account to provider in-place — no new auth user created.
  // Updates the DB role, local state, and activeMode all in one call.
  const upgradeToProvider = useCallback(async (
    businessName: string,
    businessEmail: string | null,
    extras?: {
      businessPhone?: string; instagram?: string; tiktok?: string; website?: string; businessType?: string;
      dobDay?: string; dobMonth?: string; dobYear?: string;
      serviceInterests?: string[]; serviceLocations?: string[];
      yearsExperience?: string;
      priceRange?: string; priceBands?: string[]; externalBookingUrl?: string; preferredContactMethods?: string[];
      accessibilityNotes?: string; languagesSpoken?: string[]; specialties?: string[];
      preferredPaymentMethods?: string[];
      referralSource?: string;
    }
  ) => {
    if (!user) throw new Error('No logged-in user');
    await upgradeUserToProvider(user.id, businessName, businessEmail, extras);
    const upgraded: UserData = {
      ...user,
      accountType: 'provider',
      businessName,
      ...(businessEmail ? { businessEmail } : {}),
    };
    setUser(upgraded);
    setActiveMode('provider');
    await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, 'provider').catch(() => {});
  }, [user]);

  // Adds a client profile to an existing provider account in-place.
  // Saves beauty profile + preferences to DB, then switches activeMode to client.
  const addClientProfile = useCallback(async (profileData: ClientProfileData) => {
    if (!user) throw new Error('No logged-in user');
    // Only build a DOB when all three parts are present — an empty part yields a
    // malformed date string like "-00-00" that the DATE column rejects, which
    // surfaced as a generic "something went wrong". When absent, omit it from the
    // update (don't overwrite an existing value with null).
    const dob = profileData.dobYear && profileData.dobMonth && profileData.dobDay
      ? `${profileData.dobYear}-${profileData.dobMonth.padStart(2, '0')}-${profileData.dobDay.padStart(2, '0')}`
      : null;
    // Only written when answered, so a skipped question can't blank an area
    // the account already saved from Account > Your area.
    const clientArea = profileData.clientArea?.trim() || null;
    try {
      await updateClientProfileFields(user.id, {
      ...(dob ? { dob } : {}),
      hair_type: toPickColumn(profileData.hairType),
      skin_type: toPickColumn(profileData.skinType),
      skin_concerns: profileData.skinConcerns,
      style_vibe: toPickColumn(profileData.styleVibe),
      allergies: profileData.allergies,
      treatment_history: profileData.treatmentHistory,
      medical_notes: profileData.medicalNotes || null,
      photography_consent: profileData.photographyConsent,
      service_interests: profileData.serviceInterests,
      service_locations: profileData.serviceLocations,
      ...(clientArea ? { client_area: clientArea } : {}),
      maintenance_frequency: profileData.maintenanceFrequency || null,
      referral_source: profileData.referralSource || null,
      ...(profileData.gender != null ? { gender: profileData.gender } : {}),
      ...(profileData.has_kids != null ? { has_kids: profileData.has_kids } : {}),
      // The hat itself, not a side effect of some other field being filled in.
      has_client_profile: true,
      });
    // Keep the user-facing copy friendly, but record the real Postgres reason
    // (Metro/console only) so any future failure here is diagnosable at a glance.
    } catch (error) { logger.error('addClientProfile failed:', error); throw error; }
    setUser({ ...user, ...(dob ? { dob } : {}), ...(clientArea ? { clientArea } : {}), hasClientProfile: true });
    setActiveMode('client');
    await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, 'client').catch(() => {});
  }, [user]);

  // No-op: only called from AuthScreen which is not in the navigation stack.
  // All real auth goes through onAuthStateChange → loadUserProfile.
  const login = useCallback((_userData?: UserData) => {}, []);

  const beginSignupVerification = useCallback(() => {
    signupVerificationRef.current = Date.now();
  }, []);

  const completeVerifiedSignup = useCallback((userData: UserData, verifiedSession: Session) => {
    signupVerificationRef.current = null;
    if (verifiedSession.user.id !== userData.id || !verifiedSession.user.email_confirmed_at) {
      // Shouldn't happen. Sign in the usual way rather than show an error to
      // someone whose account is fine.
      logger.error('[AuthContext] verified signup session does not match the saved profile — loading it instead');
      void loadUserProfileRef.current(verifiedSession);
      return;
    }
    profileLoadVersion.current += 1; // discard a profile read started before the upsert
    startupRestorePendingRef.current = false;
    profileConfirmedRef.current = true;
    authSessionRef.current = verifiedSession;
    setSession(verifiedSession);
    const mode = userData.accountType === 'provider' ? 'provider' : 'client';
    setActiveMode(mode);
    void AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_MODE, mode).catch(() => {});
    setUser(userData);
    setIsLoggedIn(true);
    setIsLoading(false);
    registerForPushNotifications().catch((err) => logger.warn('[Push] registration failed:', err));
  }, []);

  const cancelSignupVerification = useCallback(() => {
    // Nothing held: the check already finished, or it ran past the hold and
    // the sign-in went through the usual way. Loading again would only repeat it.
    if (signupVerificationRef.current === null) return;
    signupVerificationRef.current = null;
    const currentSession = authSessionRef.current;
    if (currentSession?.user?.email_confirmed_at) {
      void loadUserProfileRef.current(currentSession);
    }
  }, []);

  const updateUser = useCallback(async (partial: Partial<UserData>) => {
    if (!user || !session) return;
    const updated = { ...user, ...partial };
    // Some provider fields (for example businessName) are already persisted
    // by their owning screen. Do not turn a local AuthContext refresh into an
    // unrelated second contact-details write; only persist when this call
    // actually changes a contact/address field owned by this function.
    if (
      partial.name !== undefined
      || partial.phone !== undefined
      || partial.dob !== undefined
      || partial.clientAddress !== undefined
      || partial.clientArea !== undefined
    ) {
      await updateUserContactDetails(updated.id, {
        name: updated.name,
        phone: updated.phone ?? '',
        // Only written when this call is actually changing it, so an unrelated
        // updateUser({ name }) can't wipe a saved address or date of birth.
        ...(partial.dob !== undefined ? { dob: partial.dob || null } : {}),
        ...(partial.clientAddress !== undefined ? { clientAddress: partial.clientAddress } : {}),
        ...(partial.clientArea !== undefined ? { clientArea: partial.clientArea } : {}),
      });
    }
    setUser(updated);
  }, [user, session]);

  const signInWithFaceIdToken = useCallback(async (refreshToken: string) => {
    faceIdSignInRef.current = true;
    try {
      await refreshAuthSession(refreshToken);
    } finally {
      faceIdSignInRef.current = false;
    }
  }, []);

  const logout = useCallback(async () => {
    // Mark as intentional so the SIGNED_OUT event handler suppresses the alert
    intentionalLogoutRef.current = true;
    const loggedOutUserId = user?.id;
    profileConfirmedRef.current = false;
    // Clear local state immediately — navigator switches to auth screens right away
    setUser(null);
    setIsLoggedIn(false);
    setSession(null);
    setActiveMode('client');
    // Clear all user-specific AsyncStorage keys so they don't bleed into the next account
    resetExploreSeen();
    // The lists screens remembered in memory for this account (stores/lastShown).
    forgetLastShown();
    await AsyncStorage.multiRemove([
      '@app_notifications',
      '@user_learning_data',
      ...(loggedOutUserId ? [`@provider_reg_data_${loggedOutUserId}`] : []),
      // Which providers this account was asked to recommend — a list of
      // places they've booked, so it doesn't stay on a handed-on phone.
      ...(loggedOutUserId ? [momentsMemoryStorageKey(loggedOutUserId)] : []),
      // What Home showed this account last time, including its Recommended
      // order (features/home/homeSnapshot.ts).
      ...(loggedOutUserId ? [homeSnapshotKey(loggedOutUserId)] : []),
      'bookmarked_videos',
      'saved_portfolio_items',
      'planner_events',
      STORAGE_KEYS.BOOKINGS,
      // Zustand-backed legacy bookings key — BookingContext keeps it in sync,
      // so leaving it behind would bleed this account's bookings into the
      // next account that logs in on this device.
      STORAGE_KEYS.BOOKINGS_STORE_LEGACY,
      STORAGE_KEYS.ACTIVE_MODE,
      // Which Explore photos this phone has shown — browsing history.
      STORAGE_KEYS.EXPLORE_SEEN,
      // Home's Near You choice on this phone. It outranks the account's Your
      // area, so leaving it would measure the next account from this one's
      // pick (see planClientLocation).
      LOCATION_STORAGE_KEYS.MANUAL_LOCATION,
      LOCATION_STORAGE_KEYS.NEAR_YOU_USE_DEVICE,
    ]).catch(() => {});
    useSocialSettingsStore.getState().reset();
    await clearAuthProfileSnapshot();
    await unregisterPushToken().catch(() => {});
    // Biometric enrollment intentionally survives logout — the entire point
    // of enabling Face ID is to skip password re-entry on the NEXT sign-in,
    // and Face ID itself (not this flag) is the actual security gate. It's
    // still cleared explicitly via the Settings toggle, and self-heals in
    // handleBiometricLogin if the stored token ever turns out to be invalid.
    // With Face ID on, only this phone signs out: ending the session on the
    // server would kill the token Face ID signs back in with. Either way the
    // session is gone from storage before this returns, so killing the app
    // straight after can't sign the user back in on next launch.
    // Only for the account Face ID belongs to, and only once its latest token
    // is safely saved (signOutOnThisDeviceOnly saves it under auth-js's lock);
    // anything else ends the session on the server as usual.
    const current = authSessionRef.current;
    let keptForFaceId = false;
    if (current && await isBiometricEnabledFor(current.user.id).catch(() => false)) {
      try {
        await signOutOnThisDeviceOnly(saveBiometricSignIn);
        keptForFaceId = true;
      } catch (err) {
        logger.warn('Face ID sign-out failed, signing out fully:', err);
      }
    }
    if (!keptForFaceId) {
      await signOutCurrentSession().catch(err => logger.warn('signOut error:', err));
    }
  }, [user]);

  // Called from ReactivateAccountScreen when someone mid-grace-period logs
  // back in and confirms they want to keep their account. Nothing was ever
  // deleted during the grace window, so clearing the flag is the entire
  // operation — loadUserProfile then re-runs and logs them in normally.
  const reactivateAccount = useCallback(async () => {
    if (!session) throw new Error('No session');
    setIsReactivating(true);
    try {
      const data = await cancelAccountDeletionRequest();
      if (data.ok === false) {
        throw new Error(data.error || 'Could not reactivate your account.');
      }
      setPendingReactivation(null);
      await loadUserProfile(session);
    } finally {
      setIsReactivating(false);
    }
  }, [session, loadUserProfile]);

  // "Not now" on the reactivation prompt — the account stays flagged and the
  // scheduled cron job (process_scheduled_account_deletions) will still purge
  // it once the 30 days are up. Just end this session the same way logout() would.
  const declineReactivation = useCallback(async () => {
    intentionalLogoutRef.current = true;
    setPendingReactivation(null);
    forgetLastShown();
    setUser(null);
    setSession(null);
    setIsLoggedIn(false);
    await signOutCurrentSession().catch(err => logger.warn('signOut error:', err));
  }, []);

  // Deletes only the CLIENT side of the account via a SECURITY DEFINER RPC
  // (RLS has no DELETE policy on bookings/notifications, and only that RPC
  // knows whether this is the user's only hat). If there's no provider
  // profile, this removes the whole account, auth.users included, since
  // there'd be nothing left to keep it around for. See supabase/delete_account.sql.
  const deleteClientProfile = useCallback(async () => {
    if (!user) throw new Error('No logged-in user');
    const data = await deleteClientAccountProfile();
    if (data.ok === false) throw accountDeletionError(data);

    await clearStorageFolder('avatars', user.id);

    if ((data as any).full_account_deleted) {
      // The session is still valid here (deletion only stamps the account), so
      // the revoke call can prove who is asking. Never throws.
      if (shouldRevokeAppleSignIn(session?.user)) await revokeAppleSignInForDeletion();
      // Forget Face ID first, so logout ends the session rather than keeping it.
      await disableBiometric().catch(() => {});
      await logout();
      return;
    }
    // Provider hat kept — drop out of client mode and resync role/profile
    // state from the DB so nothing stale (e.g. hasClientProfile) lingers.
    if (activeMode === 'client') await applyMode('provider');
    if (session) await loadUserProfile(session);
  }, [user, activeMode, session, logout, applyMode, loadUserProfile]);

  // Deletes only the PROVIDER side of the account — mirror of
  // deleteClientProfile above. If there's no client profile, this removes
  // the whole account. See supabase/delete_account.sql.
  const deleteProviderProfile = useCallback(async () => {
    if (!user) throw new Error('No logged-in user');
    const data = await deleteProviderAccountProfile();
    if (data.ok === false) throw accountDeletionError(data);

    await Promise.all([
      clearStorageFolder('provider-logos', user.id),
      clearStorageFolder('service-images', user.id),
      clearStorageFolder('provider-backgrounds', user.id),
      clearStorageFolder('portfolio', user.id),
    ]);

    if ((data as any).full_account_deleted) {
      // The session is still valid here (deletion only stamps the account), so
      // the revoke call can prove who is asking. Never throws.
      if (shouldRevokeAppleSignIn(session?.user)) await revokeAppleSignInForDeletion();
      // Forget Face ID first, so logout ends the session rather than keeping it.
      await disableBiometric().catch(() => {});
      await logout();
      return;
    }
    // Client hat kept — drop out of provider mode and resync role/profile
    // state from the DB (role is reset to 'user' server-side).
    if (activeMode === 'provider') await applyMode('client');
    if (session) await loadUserProfile(session);
  }, [user, activeMode, session, logout, applyMode, loadUserProfile]);

  const value = useMemo<AuthContextType>(() => ({
    isLoggedIn, isLoading, isSwitching, switchingTo, user, session, hatState,
    myProviderId, myProviderIdStatus, myBookingMode, becomeFullMember, enterFullMemberMode,
    switchMode, upgradeToProvider, addClientProfile, login,
    beginSignupVerification, completeVerifiedSignup, cancelSignupVerification, logout, signInWithFaceIdToken,
    deleteClientProfile, deleteProviderProfile, updateUser,
    pendingReactivation, isReactivating, reactivateAccount, declineReactivation,
  }), [
    isLoggedIn, isLoading, isSwitching, switchingTo, user, session, hatState,
    myProviderId, myProviderIdStatus, myBookingMode, becomeFullMember, enterFullMemberMode,
    switchMode, upgradeToProvider, addClientProfile, login,
    beginSignupVerification, completeVerifiedSignup, cancelSignupVerification, logout, signInWithFaceIdToken,
    deleteClientProfile, deleteProviderProfile, updateUser,
    pendingReactivation, isReactivating, reactivateAccount, declineReactivation,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
