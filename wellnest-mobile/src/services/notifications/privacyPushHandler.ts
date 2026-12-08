import * as Notifications from 'expo-notifications';

/**
 * Configures foreground presentation for privacy-safe push notifications.
 * Push payloads never include diagnoses or medication names; tapping opens the
 * relevant episode for authenticated retrieval.
 */
export function registerPrivacyNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
