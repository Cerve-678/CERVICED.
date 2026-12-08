import 'react-native-get-random-values';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as aesjs from 'aes-js';

/** What setItem writes: a 16-byte IV and the ciphertext, both in hex. */
const ENCRYPTED_VALUE = /^[0-9a-f]{32}:[0-9a-f]+$/i;

/** expo-secure-store (iOS Keychain / Android Keystore) caps individual
 *  values at ~2KB, which a full Supabase session object (access + refresh
 *  token + user metadata) can exceed. This is Supabase's own documented
 *  pattern for Expo apps: the session itself lives in AsyncStorage
 *  (unbounded size) encrypted with an AES-256-CTR key that lives in
 *  SecureStore (small, hardware-backed). Previously the session sat in
 *  AsyncStorage in plaintext — readable via filesystem access on a
 *  rooted/jailbroken device or an extracted backup. */
class LargeSecureStore {
  /** Each key's reads and writes run one after another. Signing out while a
   *  token refresh was saving could delete the encryption key just after the
   *  refresh wrote a session with it, leaving a session nothing could read;
   *  and two first saves at once could each make their own key. */
  private queues = new Map<string, Promise<unknown>>();

  /** SecureStore throws on any key with characters other than letters, digits,
   *  ".", "-" and "_", and our AsyncStorage keys start with "@". A name that's
   *  already valid has to stay exactly as it is: the signed-in session's
   *  encryption key is stored under one, and renaming it would make the saved
   *  session unreadable and sign the person out. */
  private secureStoreKey(key: string): string {
    return `${key.replace(/[^\w.-]/g, '_')}_key`;
  }

  private inTurn<T>(key: string, op: () => Promise<T>): Promise<T> {
    const next = (this.queues.get(key) ?? Promise.resolve()).catch(() => undefined).then(op);
    this.queues.set(key, next);
    return next;
  }

  private async getEncryptionKey(key: string): Promise<Uint8Array> {
    const secureKey = this.secureStoreKey(key);
    let hex = await SecureStore.getItemAsync(secureKey);
    if (!hex) {
      hex = aesjs.utils.hex.fromBytes(crypto.getRandomValues(new Uint8Array(32)));
      await SecureStore.setItemAsync(secureKey, hex);
    }
    return aesjs.utils.hex.toBytes(hex);
  }

  /** Existing installs may still have a plaintext JSON session from before
   *  encryption; that is returned as-is and re-saved encrypted on the next
   *  token refresh. An encrypted value that can't be read back (its key is
   *  gone, or it was written under another one) is thrown away and reads as
   *  nothing: the person signs in again. Handing the ciphertext on instead
   *  made Supabase crash with "Cannot create property 'user' on string".
   *  Everything stored here is JSON (Supabase's session, the profile
   *  snapshot), which is how a wrong key's garbage is told apart. */
  getItem(key: string): Promise<string | null> {
    return this.inTurn(key, async () => {
      const stored = await AsyncStorage.getItem(key);
      if (!stored) return null;
      if (!ENCRYPTED_VALUE.test(stored)) return stored;

      if (!(await SecureStore.getItemAsync(this.secureStoreKey(key)))) {
        await AsyncStorage.removeItem(key);
        return null;
      }
      // Outside the try: a keychain that can't be read right now (a locked
      // phone) rejects, which is no proof the key is gone, so it mustn't
      // throw the session away. Only what follows shows it's unreadable.
      const encryptionKey = await this.getEncryptionKey(key);
      try {
        const [ivHex = '', cipherHex = ''] = stored.split(':');
        const aesCtr = new aesjs.ModeOfOperation.ctr(
          encryptionKey,
          new aesjs.Counter(aesjs.utils.hex.toBytes(ivHex)),
        );
        const value = aesjs.utils.utf8.fromBytes(aesCtr.decrypt(aesjs.utils.hex.toBytes(cipherHex)));
        JSON.parse(value);
        return value;
      } catch {
        await AsyncStorage.removeItem(key);
        return null;
      }
    });
  }

  setItem(key: string, value: string): Promise<void> {
    return this.inTurn(key, async () => {
      const encryptionKey = await this.getEncryptionKey(key);
      const iv = crypto.getRandomValues(new Uint8Array(16));
      const aesCtr = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(iv));
      const encryptedBytes = aesCtr.encrypt(aesjs.utils.utf8.toBytes(value));
      const payload = `${aesjs.utils.hex.fromBytes(iv)}:${aesjs.utils.hex.fromBytes(encryptedBytes)}`;
      await AsyncStorage.setItem(key, payload);
    });
  }

  removeItem(key: string): Promise<void> {
    return this.inTurn(key, async () => {
      await AsyncStorage.removeItem(key);
      await SecureStore.deleteItemAsync(this.secureStoreKey(key));
    });
  }
}

export const largeSecureStore = new LargeSecureStore();
