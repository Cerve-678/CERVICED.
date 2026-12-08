// The encrypted store holds the signed-in session and the saved profile. Real
// SecureStore throws on some characters in a key, so this mock does too.

const mockKeychain: Record<string, string> = {};

const mockCheckKey = (key: string) => {
  if (!/^[\w.-]+$/.test(key)) throw new Error('Invalid key provided to SecureStore.');
};

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => {
    mockCheckKey(key);
    return mockKeychain[key] ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockCheckKey(key);
    mockKeychain[key] = value;
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockCheckKey(key);
    delete mockKeychain[key];
  }),
}));

jest.mock('react-native-get-random-values', () => ({}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as aesjs from 'aes-js';
import { webcrypto } from 'crypto';
import { largeSecureStore } from '../lib/largeSecureStore';
import { STORAGE_KEYS } from '../utils/storageKeys';

const SESSION_KEY = 'sb-project-auth-token';
const SNAPSHOT_KEY = STORAGE_KEYS.AUTH_PROFILE_SNAPSHOT;

beforeAll(() => {
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
});

beforeEach(async () => {
  for (const key of Object.keys(mockKeychain)) delete mockKeychain[key];
  await AsyncStorage.clear();
});

describe('largeSecureStore', () => {
  it('saves and reads back a value whose key starts with @', async () => {
    await largeSecureStore.setItem(SNAPSHOT_KEY, '{"name":"Ada"}');
    expect(await largeSecureStore.getItem(SNAPSHOT_KEY)).toBe('{"name":"Ada"}');
  });

  it('never keeps the value in plain text on the device', async () => {
    await largeSecureStore.setItem(SNAPSHOT_KEY, '{"name":"Ada"}');
    expect(await AsyncStorage.getItem(SNAPSHOT_KEY)).not.toContain('Ada');
  });

  it('removes a value whose key starts with @, along with its encryption key', async () => {
    await largeSecureStore.setItem(SNAPSHOT_KEY, '{"name":"Ada"}');
    await largeSecureStore.removeItem(SNAPSHOT_KEY);
    expect(await largeSecureStore.getItem(SNAPSHOT_KEY)).toBeNull();
    expect(Object.keys(mockKeychain)).toEqual([]);
  });

  it('still reads a session saved by an existing install, so nobody is signed out', async () => {
    const encryptionKey = new Uint8Array(32).fill(7);
    const iv = new Uint8Array(16).fill(9);
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(iv));
    const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes('{"access_token":"t"}'));
    mockKeychain[`${SESSION_KEY}_key`] = aesjs.utils.hex.fromBytes(encryptionKey);
    await AsyncStorage.setItem(
      SESSION_KEY,
      `${aesjs.utils.hex.fromBytes(iv)}:${aesjs.utils.hex.fromBytes(encrypted)}`,
    );

    expect(await largeSecureStore.getItem(SESSION_KEY)).toBe('{"access_token":"t"}');
  });

  // Handing Supabase the still-encrypted text crashed sign-in recovery with
  // "Cannot create property 'user' on string". Unreadable means signed out.
  it('never hands back the encrypted text when its key is gone', async () => {
    await largeSecureStore.setItem(SESSION_KEY, '{"access_token":"t"}');
    delete mockKeychain[`${SESSION_KEY}_key`];

    expect(await largeSecureStore.getItem(SESSION_KEY)).toBeNull();
    expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('never hands back garbage when the value was saved under a different key', async () => {
    await largeSecureStore.setItem(SESSION_KEY, '{"access_token":"t"}');
    mockKeychain[`${SESSION_KEY}_key`] = aesjs.utils.hex.fromBytes(new Uint8Array(32).fill(3));

    expect(await largeSecureStore.getItem(SESSION_KEY)).toBeNull();
  });

  it('still reads a plain-text session from before encryption', async () => {
    await AsyncStorage.setItem(SESSION_KEY, '{"access_token":"t"}');
    expect(await largeSecureStore.getItem(SESSION_KEY)).toBe('{"access_token":"t"}');
  });

  it('signing out while a token refresh saves leaves nothing behind', async () => {
    await largeSecureStore.setItem(SESSION_KEY, '{"access_token":"old"}');
    await Promise.all([
      largeSecureStore.setItem(SESSION_KEY, '{"access_token":"new"}'),
      largeSecureStore.removeItem(SESSION_KEY),
    ]);

    expect(await AsyncStorage.getItem(SESSION_KEY)).toBeNull();
    expect(await largeSecureStore.getItem(SESSION_KEY)).toBeNull();
  });

  it('two first saves at once share one key, so the last one reads back', async () => {
    await Promise.all([
      largeSecureStore.setItem(SESSION_KEY, '{"access_token":"a"}'),
      largeSecureStore.setItem(SESSION_KEY, '{"access_token":"b"}'),
    ]);

    expect(await largeSecureStore.getItem(SESSION_KEY)).toBe('{"access_token":"b"}');
  });

  it('keeps the session when the keychain briefly can\'t be read', async () => {
    await largeSecureStore.setItem(SESSION_KEY, '{"access_token":"t"}');
    const SecureStore = jest.requireMock('expo-secure-store') as { getItemAsync: jest.Mock };
    SecureStore.getItemAsync
      .mockImplementationOnce(async (key: string) => mockKeychain[key] ?? null)
      .mockRejectedValueOnce(new Error('User interaction is not allowed.'));

    await expect(largeSecureStore.getItem(SESSION_KEY)).rejects.toThrow('not allowed');
    expect(await largeSecureStore.getItem(SESSION_KEY)).toBe('{"access_token":"t"}');
  });
});
