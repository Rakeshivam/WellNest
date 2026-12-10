import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { createWellnestClient } from '@wellnest/contracts';
import { secureTokenStore } from '@/services/storage/secureTokenStore';

const configuredApiBaseUrl =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ?? 'http://10.0.2.2:4000';

export const apiBaseUrl =
  Platform.OS === 'web' && configuredApiBaseUrl.includes('10.0.2.2')
    ? configuredApiBaseUrl.replace('10.0.2.2', 'localhost')
    : configuredApiBaseUrl;

export const mobileApi = createWellnestClient({
  baseUrl: apiBaseUrl,
  getAccessToken: () => secureTokenStore.getAccessToken(),
  onUnauthorized: async () => {
    await secureTokenStore.clearTokens();
  },
});
