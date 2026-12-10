import * as SecureStore from 'expo-secure-store';
import type { KeyValueEncryptedBackend } from './encryptedPlanCache';
import { encodeSecureStoreKey } from './secureKeyCodec';
import { getBrowserSessionStorage, isWebBrowserRuntime } from './webRuntime';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const KEY_INDEX_SLOT = 'wn_kv_index_v1';
const webKvMemoryFallback = new Map<string, string>();

function getWebItem(encodedKey: string): string | null {
  try {
    return getBrowserSessionStorage()?.getItem(encodedKey) ?? webKvMemoryFallback.get(encodedKey) ?? null;
  } catch {
    return webKvMemoryFallback.get(encodedKey) ?? null;
  }
}

function setWebItem(encodedKey: string, value: string): void {
  try {
    const storage = getBrowserSessionStorage();
    if (storage) {
      storage.setItem(encodedKey, value);
      return;
    }
  } catch {
    // Fallback below
  }
  webKvMemoryFallback.set(encodedKey, value);
}

function deleteWebItem(encodedKey: string): void {
  try {
    getBrowserSessionStorage()?.removeItem(encodedKey);
  } catch {
    // Ignore restricted sessionStorage errors
  }
  webKvMemoryFallback.delete(encodedKey);
}

async function readKeyIndex(): Promise<string[]> {
  try {
    const raw = isWebBrowserRuntime()
      ? getWebItem(KEY_INDEX_SLOT)
      : await SecureStore.getItemAsync(KEY_INDEX_SLOT, SECURE_STORE_OPTIONS);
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
  const serialized = JSON.stringify(Array.from(new Set(keys)));
  if (isWebBrowserRuntime()) {
    setWebItem(KEY_INDEX_SLOT, serialized);
    return;
  }
  await SecureStore.setItemAsync(KEY_INDEX_SLOT, serialized, SECURE_STORE_OPTIONS);
}

/**
 * Hardware-backed KeyValueEncryptedBackend powered by expo-secure-store on native devices,
 * with scoped browser sessionStorage support for Expo Web preview testing.
 */
export const secureKvBackend: KeyValueEncryptedBackend = {
  async getItem(key: string): Promise<string | null> {
    const encoded = encodeSecureStoreKey(key);
    if (isWebBrowserRuntime()) return getWebItem(encoded);
    try {
      return await SecureStore.getItemAsync(encoded, SECURE_STORE_OPTIONS);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const encoded = encodeSecureStoreKey(key);
    if (isWebBrowserRuntime()) {
      setWebItem(encoded, value);
    } else {
      await SecureStore.setItemAsync(encoded, value, SECURE_STORE_OPTIONS);
    }
    const index = await readKeyIndex();
    if (!index.includes(key)) {
      await writeKeyIndex([...index, key]);
    }
  },

  async removeItem(key: string): Promise<void> {
    const encoded = encodeSecureStoreKey(key);
    if (isWebBrowserRuntime()) {
      deleteWebItem(encoded);
    } else {
      await SecureStore.deleteItemAsync(encoded, SECURE_STORE_OPTIONS).catch(() => undefined);
    }
    const index = await readKeyIndex();
    if (index.includes(key)) {
      await writeKeyIndex(index.filter((existing) => existing !== key));
    }
  },

  async getAllKeys(): Promise<readonly string[]> {
    return readKeyIndex();
  },
};
