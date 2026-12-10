import type { ExpoConfig, ConfigContext } from 'expo/config';

const APP_ENV = process.env.EXPO_PUBLIC_ENV ?? 'development';

const PACKAGE_BY_ENV: Record<string, string> = {
  development: 'care.wellnest.app.dev',
  staging: 'care.wellnest.app.staging',
  production: 'care.wellnest.app',
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_ENV === 'production' ? 'Wellnest' : `Wellnest (${APP_ENV})`,
  slug: 'wellnest',
  scheme: 'wellnest',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  android: {
    package: PACKAGE_BY_ENV[APP_ENV] ?? 'care.wellnest.app.dev',
    allowBackup: false,
    permissions: ['android.permission.INTERNET', 'android.permission.USE_BIOMETRIC'],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          {
            scheme: 'https',
            host: 'app.wellnest.care',
            pathPrefix: '/invite',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  plugins: ['expo-router', 'expo-secure-store'],
  web: {
    bundler: 'metro',
  },
  experiments: {
    typedRoutes: true,
  },
  extra: {
    env: APP_ENV,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000',
  },
});
