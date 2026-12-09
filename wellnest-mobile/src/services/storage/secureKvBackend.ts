import * as SecureStore from 'expo-secure-store';
import type { KeyValueEncryptedBackend } from './encryptedPlanCache';
import { encodeSecureStoreKey } from './secureKeyCodec';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const KEY_INDEX_SLOT = 'wn_kv_index_v1';

async function readKeyIndex(): Promise<string[]> {
  try {
    const raw = await SecureStore.getItemAsync(KEY_INDEX_SLOT, SECURE_STORE_OPTIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

async function writeKeyIndex(keys: readonly string[]): Promise<void> {
  await SecureStore.setItemAsync(
    KEY_INDEX_SLOT,
    JSON.stringify(Array.from(new Set(keys))),
    SECURE_STORE_OPTIONS,
  );
}

/**
 * Hardware-backed KeyValueEncryptedBackend powered exclusively by expo-secure-store.
 */
export const secureKvBackend: KeyValueEncryptedBackend = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(encodeSecureStoreKey(key), SECURE_STORE_OPTIONS);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    await SecureStore.setItemAsync(encodeSecureStoreKey(key), value, SECURE_STORE_OPTIONS);
    const index = await readKeyIndex();
    if (!index.includes(key)) {
      await writeKeyIndex([...index, key]);
    }
  },

  async removeItem(key: string): Promise<void> {
    await SecureStore.deleteItemAsync(encodeSecureStoreKey(key), SECURE_STORE_OPTIONS).catch(
      () => undefined,
    );
    const index = await readKeyIndex();
    if (index.includes(key)) {
      await writeKeyIndex(index.filter((existing) => existing !== key));
    }
  },

  async getAllKeys(): Promise<readonly string[]> {
    return readKeyIndex();
  },
};
