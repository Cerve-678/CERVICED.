import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

// expo-secure-store keys may only contain alphanumeric characters, "'", "-",
// and "_" — an "@" prefix (a common AsyncStorage convention) is rejected
// outright, which made every enableBiometric() call throw silently.
const BIOMETRIC_ENABLED_KEY = 'biometric_enabled';
const BIOMETRIC_TOKEN_KEY = 'biometric_refresh_token';
// Whose sign-in the saved token is. Face ID belongs to one account: another
// account signing in on the same phone must not overwrite it or keep it.
const BIOMETRIC_USER_KEY = 'biometric_user_id';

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

export async function enableBiometric(refreshToken: string, userId: string): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, refreshToken);
  await SecureStore.setItemAsync(BIOMETRIC_USER_KEY, userId);
  await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, 'true');
}

/** True when Face ID is on and belongs to this account. Set-ups from before
 *  the account was saved alongside have none; they count as this account's
 *  and get it saved on the next updateBiometricToken. */
export async function isBiometricEnabledFor(userId: string): Promise<boolean> {
  if (!(await isBiometricEnabled())) return false;
  const owner = await SecureStore.getItemAsync(BIOMETRIC_USER_KEY);
  return owner === null || owner === userId;
}

/** Keeps the saved token current. Does nothing when Face ID is off or
 *  belongs to another account. Throws if SecureStore can't save it. */
export async function updateBiometricToken(refreshToken: string, userId: string): Promise<void> {
  if (!(await isBiometricEnabledFor(userId))) return;
  await SecureStore.setItemAsync(BIOMETRIC_TOKEN_KEY, refreshToken);
  await SecureStore.setItemAsync(BIOMETRIC_USER_KEY, userId);
}

export async function disableBiometric(): Promise<void> {
  await SecureStore.deleteItemAsync(BIOMETRIC_TOKEN_KEY);
  await SecureStore.deleteItemAsync(BIOMETRIC_USER_KEY);
  await SecureStore.deleteItemAsync(BIOMETRIC_ENABLED_KEY);
}

export async function getBiometricRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(BIOMETRIC_TOKEN_KEY);
}

export async function authenticateWithBiometrics(label: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: `Sign in with ${label}`,
    cancelLabel: 'Use password',
    disableDeviceFallback: false,
  });
  return result.success;
}
