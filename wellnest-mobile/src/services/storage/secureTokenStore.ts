import * as SecureStore from 'expo-secure-store';
import { getBrowserSessionStorage, isWebBrowserRuntime } from './webRuntime';

const ACCESS_TOKEN_KEY = 'wellnest_access_token';
const REFRESH_TOKEN_KEY = 'wellnest_refresh_token';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const webMemoryFallback = new Map<string, string>();

function readWebSlot(key: string): string | null {
  try {
    return getBrowserSessionStorage()?.getItem(key) ?? webMemoryFallback.get(key) ?? null;
  } catch {
    return webMemoryFallback.get(key) ?? null;
  }
}

function writeWebSlot(key: string, value: string): void {
  try {
    const storage = getBrowserSessionStorage();
    if (storage) {
      storage.setItem(key, value);
      return;
    }
  } catch {
    // Fallback below
  }
  webMemoryFallback.set(key, value);
}

function removeWebSlot(key: string): void {
  try {
    getBrowserSessionStorage()?.removeItem(key);
  } catch {
    // Ignore restricted sessionStorage errors
  }
  webMemoryFallback.delete(key);
}

/**
 * Persists auth tokens exclusively in hardware-backed Android Keystore / iOS
 * Keychain on native devices, and scoped browser sessionStorage when previewing on Web.
 */
export const secureTokenStore = {
  async getAccessToken(): Promise<string | null> {
    if (isWebBrowserRuntime()) return readWebSlot(ACCESS_TOKEN_KEY);
    return SecureStore.getItemAsync(ACCESS_TOKEN_KEY, SECURE_STORE_OPTIONS);
  },

  async setTokens(tokens: { accessToken: string; refreshToken: string }): Promise<void> {
    if (isWebBrowserRuntime()) {
      writeWebSlot(ACCESS_TOKEN_KEY, tokens.accessToken);
      writeWebSlot(REFRESH_TOKEN_KEY, tokens.refreshToken);
      return;
    }
    await Promise.all([
      SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken, SECURE_STORE_OPTIONS),
      SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken, SECURE_STORE_OPTIONS),
    ]);
  },

  async getRefreshToken(): Promise<string | null> {
    if (isWebBrowserRuntime()) return readWebSlot(REFRESH_TOKEN_KEY);
    return SecureStore.getItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS);
  },

  async clearTokens(): Promise<void> {
    if (isWebBrowserRuntime()) {
      removeWebSlot(ACCESS_TOKEN_KEY);
      removeWebSlot(REFRESH_TOKEN_KEY);
      return;
    }
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY, SECURE_STORE_OPTIONS),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY, SECURE_STORE_OPTIONS),
    ]);
  },
};
