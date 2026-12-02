import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { endSavedSession } from './databaseService';

// expo-secure-store keys may only contain alphanumeric characters, "'", "-",
// and "_" — an "@" prefix (a common AsyncStorage convention) is rejected
// outright, which made every save call throw silently.
const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
// The saved sign-in on Android, and on iPhone from before it was locked.
const BIOMETRIC_TOKEN_KEY = 'biometric_refresh_token';
// iPhone: the saved sign-in, which the keychain only hands over after Face ID.
const BIOMETRIC_LOCKED_TOKEN_KEY = 'biometric_refresh_token_locked';
// Whose sign-in the saved token is. Face ID belongs to one account: another
// account signing in on the same phone must not overwrite it or keep it.
const BIOMETRIC_USER_KEY = 'biometric_user_id';
// When the saved sign-in was stored (ms), for BIOMETRIC_SIGN_IN_MAX_AGE_MS.
const BIOMETRIC_SAVED_AT_KEY = 'biometric_saved_at';

/** A sign-in kept for Face ID that goes unused this long after logging out is
 *  ended, and the next sign-in needs the password. */
export const BIOMETRIC_SIGN_IN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// Only iPhone locks the saved sign-in behind Face ID in the keychain. Android
// would show a fingerprint prompt to save one (at every log out), so it keeps
// the hardware-encrypted SecureStore item behind the app's own check.
const LOCKS_WITH_FACE_ID = Platform.OS === 'ios';
const LOCKED: SecureStore.SecureStoreOptions = {
  requireAuthentication: true,
  // Never in a backup or restored to another phone, and gone if the passcode is.
  keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
};

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) return false;
    return await LocalAuthentication.isEnrolledAsync();
  } catch {
    return false;
  }
}

export async function getBiometricLabel(): Promise<string> {
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'Face ID';
  if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'Touch ID';
  return 'Biometrics';
}

export async function isBiometricEnabled(): Promise<boolean> {
  const val = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
  return val === 'true';
}

/** True when Face ID is on and belongs to this account. Set-ups from before
 *  the account was saved alongside have none; they count as this account's
 *  and get it saved the next time the sign-in is saved. */
export async function isBiometricEnabledFor(userId: string): Promise<boolean> {
  if (!(await isBiometricEnabled())) return false;
  const owner = await SecureStore.getItemAsync(BIOMETRIC_USER_KEY);
  return owner === null || owner === userId;
}

/** Saves the sign-in Face ID will use next. Throws if it can't be saved. */
export async function saveBiometricSignIn(refreshToken: string, userId: string): Promise<void> {
  if (LOCKS_WITH_FACE_ID) {
    // Any unlocked copy from before goes first: unlockBiometricSignIn reads
    // one ahead of the locked item, so it must never outlive a newer save.
    await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY);
    // Changing a Face ID-locked item asks for Face ID; removing it and adding
    // a new one doesn't.
    await SecureStore.deleteItemAsync(BIOMETRIC_LOCKED_TOKEN_KEY, LOCKED);
    await SecureStore.setItemAsync(BIOMETRIC_LOCKED_TOKEN_KEY, refreshToken, LOCKED);
  } else {
    await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, refreshToken);
  }
  await SecureStore.setItemAsync(BIOMETRIC_USER_KEY, userId);
  await SecureStore.setItemAsync(BIOMETRIC_SAVED_AT_KEY, String(Date.now()));
}

/** Removes a saved sign-in once Face ID has signed in with it. The refresh used
 *  it up, so keeping it would only leave a dead token behind; Face ID stays on
 *  for the account, and the next log out saves a fresh one. */
export async function forgetUsedBiometricSignIn(): Promise<void> {
  if (LOCKS_WITH_FACE_ID) await SecureStore.deleteItemAsync(BIOMETRIC_LOCKED_TOKEN_KEY, LOCKED);
  await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY);
  await SecureStore.deleteItemAsync(BIOMETRIC_SAVED_AT_KEY);
}

export type SavedBiometricSignIn =
  | { status: 'ok'; refreshToken: string; expired: boolean }
  /** The person cancelled or Face ID didn't recognise them. */
  | { status: 'cancelled' }
  /** Nothing saved, or iPhone dropped it because the enrolled faces changed. */
  | { status: 'missing' }
  /** The keychain wouldn't hand it over for another reason (Face ID locked
   *  out, phone locked, a keychain error). It may still work later. */
  | { status: 'unavailable' };

// The keychain's messages for a cancelled or failed Face ID check
// (errSecUserCanceled, errSecAuthFailed in expo-secure-store).
const isFaceIdCancelOrFail = (err: unknown) =>
  /canceled|cancelled|authentication failed/i.test(err instanceof Error ? err.message : String(err));

/** Asks for Face ID and hands back the saved sign-in. On iPhone the keychain
 *  itself asks; anywhere else (and for a sign-in saved before it was locked)
 *  the app asks first. */
export async function unlockBiometricSignIn(label: string): Promise<SavedBiometricSignIn> {
  let refreshToken: string | null;
  const unlocked = await SecureStore.getItemAsync(BIOMETRIC_TOKEN_KEY);
  if (LOCKS_WITH_FACE_ID && unlocked === null) {
    try {
      refreshToken = await SecureStore.getItemAsync(BIOMETRIC_LOCKED_TOKEN_KEY, {
        ...LOCKED,
        authenticationPrompt: `Sign in with ${label}`,
      });
    } catch (err) {
      return { status: isFaceIdCancelOrFail(err) ? 'cancelled' : 'unavailable' };
    }
  } else {
    if (!(await authenticateWithBiometrics(label))) return { status: 'cancelled' };
    refreshToken = unlocked;
  }
  if (!refreshToken) return { status: 'missing' };
  const savedAt = Number(await SecureStore.getItemAsync(BIOMETRIC_SAVED_AT_KEY));
  const expired = savedAt > 0 && Date.now() - savedAt > BIOMETRIC_SIGN_IN_MAX_AGE_MS;
  return { status: 'ok', refreshToken, expired };
}

/** Turns Face ID on for this account after a Face ID check. If it was on for
 *  another account, that account's kept sign-in is ended on the server first
 *  (unlocking it is the Face ID check), so it isn't left open with nothing on
 *  the phone to use it. Returns false when the person cancels; throws when
 *  the other account's sign-in couldn't be ended (offline), leaving it as is.
 *
 *  This account's own earlier kept sign-in is never ended here, nor when log
 *  out saves over it (e.g. after a password sign-in): it could be the session
 *  in use now, and reusing a spent refresh token makes Supabase end the whole
 *  session. That one is left open on the server, with its token gone from
 *  the phone. */
export async function turnOnBiometric(label: string, refreshToken: string, userId: string): Promise<boolean> {
  const owner = await SecureStore.getItemAsync(BIOMETRIC_USER_KEY);
  // Only another account's token: one of this account's own could belong to
  // the session in use now, and ending it would sign this phone out.
  let checked = false;
  if (owner !== null && owner !== userId && (await isBiometricEnabled())) {
    const saved = await unlockBiometricSignIn(label);
    if (saved.status === 'cancelled') return false;
    if (saved.status === 'unavailable') throw new Error(`${label} couldn't read the saved sign-in`);
    if (saved.status === 'ok') {
      checked = true;
      // Not reached (offline): keep the other account's sign-in rather than
      // drop it with its session still open.
      if (!(await endSavedSession(saved.refreshToken))) {
        throw new Error("Couldn't end the other account's saved sign-in");
      }
    }
  }
  if (!checked && !(await authenticateWithBiometrics(label))) return false;
  await saveBiometricSignIn(refreshToken, userId);
  await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
  return true;
}

export async function disableBiometric(): Promise<void> {
  // Every delete is tried even if one fails, so a stuck item can't leave the
  // rest (the token above all) behind. The first failure is still reported.
  const results = await Promise.allSettled([
    ...(LOCKS_WITH_FACE_ID ? [SecureStore.deleteItemAsync(BIOMETRIC_LOCKED_TOKEN_KEY, LOCKED)] : []),
    SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY),
    SecureStore.deleteItemAsync(BIOMETRIC_USER_KEY),
    SecureStore.deleteItemAsync(BIOMETRIC_SAVED_AT_KEY),
    SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY),
  ]);
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed) throw failed.reason;
}

export async function authenticateWithBiometrics(label: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: `Sign in with ${label}`,
    cancelLabel: 'Use password',
    disableDeviceFallback: false,
  });
  return result.success;
}
