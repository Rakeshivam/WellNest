import Constants from 'expo-constants';
import { createWellnestClient } from '@wellnest/contracts';
import { secureTokenStore } from '@/services/storage/secureTokenStore';

export const apiBaseUrl =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ?? 'http://10.0.2.2:4000';

export const mobileApi = createWellnestClient({
  baseUrl: apiBaseUrl,
  getAccessToken: () => secureTokenStore.getAccessToken(),
  onUnauthorized: async () => {
    await secureTokenStore.clearTokens();
  },
});
