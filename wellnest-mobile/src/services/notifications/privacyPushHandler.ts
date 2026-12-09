import * as Notifications from 'expo-notifications';

export interface LockScreenNotificationPreview {
  readonly appTitle: string;
  readonly body: string;
  readonly footerNote: string;
}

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

/**
 * Returns the zero-PHI lock-screen notification banner preview for Privacy settings.
 */
export function buildPrivateLockScreenNotificationPreview(
  privateMode: boolean,
): LockScreenNotificationPreview {
  if (privateMode) {
    return {
      appTitle: 'Wellnest · now',
      body: 'You have an update on Wellnest',
      footerNote: 'No names. No medicines. No health details.',
    };
  }

  return {
    appTitle: 'Wellnest Reminder · now',
    body: 'Scheduled 2:00 PM dose / care checklist check-in',
    footerNote: 'Lock-screen details visible when device is locked.',
  };
}
