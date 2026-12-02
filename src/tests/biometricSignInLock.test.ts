// The Face ID sign-in kept after log out: locked behind Face ID by the iPhone
// keychain, limited to BIOMETRIC_SIGN_IN_MAX_AGE_MS, and ended on the server
// when another account takes Face ID over.

type Options = { requireAuthentication?: boolean; keychainAccessible?: number; authenticationPrompt?: string };

const mockStore = new Map<string, { value: string; options?: Options | undefined }>();
const mockGet = jest.fn(async (key: string, _options?: Options): Promise<string | null> => mockStore.get(key)?.value ?? null);
const mockDelete = jest.fn(async (key: string) => { mockStore.delete(key); });
const mockAuthenticate = jest.fn(async () => ({ success: true }));
const mockEndSavedSession = jest.fn(async (_token: string) => true);
const mockPlatform = { OS: 'ios' };

jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo-secure-store', () => ({
  WHEN_PASSCODE_SET_THIS_DEVICE_ONLY: 6,
  getItemAsync: (key: string, options?: Options) => mockGet(key, options),
  setItemAsync: jest.fn(async (key: string, value: string, options?: Options) => { mockStore.set(key, { value, options }); }),
  deleteItemAsync: (key: string) => mockDelete(key),
}));
jest.mock('expo-local-authentication', () => ({
  authenticateAsync: () => mockAuthenticate(),
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => []),
  AuthenticationType: { FACIAL_RECOGNITION: 2, FINGERPRINT: 1 },
}));
jest.mock('../services/databaseService', () => ({
  endSavedSession: (token: string) => mockEndSavedSession(token),
}));

type Biometric = typeof import('../services/biometricService');
const load = (os: 'ios' | 'android'): Biometric => {
  mockPlatform.OS = os;
  let mod!: Biometric;
  jest.isolateModules(() => { mod = require('../services/biometricService'); });
  return mod;
};

beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  mockAuthenticate.mockResolvedValue({ success: true });
  mockEndSavedSession.mockResolvedValue(true);
  mockGet.mockImplementation(async (key: string) => mockStore.get(key)?.value ?? null);
});

test('on iPhone the saved sign-in is locked behind Face ID and kept to this phone', async () => {
  const b = load('ios');
  mockStore.set('biometric_refresh_token', { value: 'old-unlocked' });
  await b.saveBiometricSignIn('token-1', 'naomi');

  const locked = mockStore.get('biometric_refresh_token_locked');
  expect(locked?.value).toBe('token-1');
  expect(locked?.options).toMatchObject({ requireAuthentication: true, keychainAccessible: 6 });
  expect(mockStore.has('biometric_refresh_token')).toBe(false);
  expect(mockStore.get('biometric_user_id')?.value).toBe('naomi');
});

test('on iPhone the keychain asks for Face ID itself, with no second prompt from the app', async () => {
  const b = load('ios');
  await b.saveBiometricSignIn('token-1', 'naomi');

  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'ok', refreshToken: 'token-1', expired: false });
  expect(mockGet).toHaveBeenCalledWith('biometric_refresh_token_locked', expect.objectContaining({
    requireAuthentication: true, authenticationPrompt: 'Sign in with Face ID',
  }));
  expect(mockAuthenticate).not.toHaveBeenCalled();
});

test('cancelling the keychain Face ID prompt signs no one in', async () => {
  const b = load('ios');
  await b.saveBiometricSignIn('token-1', 'naomi');
  mockGet.mockImplementation(async (key: string) => {
    if (key === 'biometric_refresh_token_locked') throw new Error('User canceled the operation');
    return mockStore.get(key)?.value ?? null;
  });

  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'cancelled' });
});

test('any other keychain error is reported, not treated as a cancel', async () => {
  const b = load('ios');
  await b.saveBiometricSignIn('token-1', 'naomi');
  mockGet.mockImplementation(async (key: string) => {
    if (key === 'biometric_refresh_token_locked') throw new Error('User interaction is not allowed.');
    return mockStore.get(key)?.value ?? null;
  });

  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'unavailable' });
});

test('after Face ID signs in, the used token goes but Face ID stays on for the account', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  await b.forgetUsedBiometricSignIn();

  expect(mockStore.has('biometric_refresh_token_locked')).toBe(false);
  expect(mockStore.has('biometric_saved_at')).toBe(false);
  expect(await b.isBiometricEnabledFor('account-a')).toBe(true);
});

test('a sign-in saved before it was locked still needs Face ID from the app', async () => {
  const b = load('ios');
  mockStore.set('biometric_refresh_token', { value: 'legacy' });

  mockAuthenticate.mockResolvedValueOnce({ success: false });
  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'cancelled' });
  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'ok', refreshToken: 'legacy', expired: false });
});

test('a sign-in kept longer than the limit comes back marked expired', async () => {
  const b = load('ios');
  await b.saveBiometricSignIn('token-1', 'naomi');
  mockStore.set('biometric_saved_at', { value: String(Date.now() - b.BIOMETRIC_SIGN_IN_MAX_AGE_MS - 1000) });

  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toEqual({ status: 'ok', refreshToken: 'token-1', expired: true });
});

test('taking Face ID over from another account ends that account\'s kept sign-in first', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  mockAuthenticate.mockClear();

  await expect(b.turnOnBiometric('Face ID', 'b-token', 'account-b')).resolves.toBe(true);
  expect(mockEndSavedSession).toHaveBeenCalledWith('a-token');
  expect(mockAuthenticate).not.toHaveBeenCalled(); // unlocking A's was the Face ID check
  expect(mockStore.get('biometric_refresh_token_locked')?.value).toBe('b-token');
  expect(await b.isBiometricEnabledFor('account-b')).toBe(true);
  expect(await b.isBiometricEnabledFor('account-a')).toBe(false);
});

test('offline, taking Face ID over keeps the other account\'s sign-in instead of dropping it', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  mockEndSavedSession.mockResolvedValue(false);

  await expect(b.turnOnBiometric('Face ID', 'b-token', 'account-b')).rejects.toThrow();
  expect(mockStore.get('biometric_refresh_token_locked')?.value).toBe('a-token');
  expect(await b.isBiometricEnabledFor('account-a')).toBe(true);
});

test('turning Face ID on for the same account ends nothing, since that could be the session in use', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  await b.turnOnBiometric('Face ID', 'a-token-2', 'account-a');
  expect(mockEndSavedSession).not.toHaveBeenCalled();
});

test('cancelling Face ID leaves it off', async () => {
  const b = load('ios');
  mockAuthenticate.mockResolvedValueOnce({ success: false });
  await expect(b.turnOnBiometric('Face ID', 'a-token', 'account-a')).resolves.toBe(false);
  expect(await b.isBiometricEnabled()).toBe(false);
});

test('Android keeps the sign-in in plain SecureStore, behind the app\'s own Face ID check', async () => {
  const b = load('android');
  await b.saveBiometricSignIn('token-1', 'naomi');
  expect(mockStore.get('biometric_refresh_token')?.value).toBe('token-1');
  expect(mockStore.has('biometric_refresh_token_locked')).toBe(false);

  await expect(b.unlockBiometricSignIn('Face ID')).resolves.toMatchObject({ status: 'ok', refreshToken: 'token-1' });
  expect(mockAuthenticate).toHaveBeenCalledTimes(1);
});

test('turning Face ID off still removes the rest when one item fails to delete', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  mockDelete.mockImplementationOnce(async () => { throw new Error('stuck'); });

  await expect(b.disableBiometric()).rejects.toThrow('stuck');
  expect(mockStore.has('biometric_refresh_token')).toBe(false);
  expect(mockStore.has('biometric_enabled')).toBe(false);
  expect(mockStore.has('biometric_user_id')).toBe(false);
});

test('turning Face ID off removes everything it saved', async () => {
  const b = load('ios');
  await b.turnOnBiometric('Face ID', 'a-token', 'account-a');
  await b.disableBiometric();
  expect([...mockStore.keys()]).toEqual([]);
});
