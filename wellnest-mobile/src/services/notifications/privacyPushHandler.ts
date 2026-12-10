import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { mobileApi } from '@/lib/api';

async function loadNotificationsModule() {
  return import('expo-notifications');
}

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
  if (Platform.OS === 'web') {
    return;
  }
  void loadNotificationsModule()
    .then((Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
    })
    .catch(() => undefined);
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

/**
 * Requests notification permission, obtains the device Expo push token when
 * supported by the runtime, and registers it with the backend notification registry.
 */
export async function registerDevicePushToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  try {
    const Notifications = await loadNotificationsModule();
    const currentPerm = await Notifications.getPermissionsAsync();
    let status = currentPerm.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') {
      return null;
    }

    const projectId =
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
        ?.projectId ?? Constants.easConfig?.projectId;
    const tokenResult = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const expoPushToken = tokenResult.data;
    if (!expoPushToken) {
      return null;
    }

    const platform = Platform.OS === 'ios' ? 'IOS' : 'ANDROID';
    const deviceLabel =
      typeof Constants.deviceName === 'string' && Constants.deviceName.trim().length >= 2
        ? Constants.deviceName.trim().slice(0, 120)
        : `Wellnest Mobile (${Platform.OS})`;

    const { error } = await mobileApi.POST('/v1/notifications/push-tokens', {
      body: {
        expoPushToken,
        platform,
        deviceLabel,
      },
    });
    return error ? null : expoPushToken;
  } catch {
    return null;
  }
}

/**
 * Deactivates the registered device push token before local session teardown.
 */
export async function deactivateDevicePushToken(expoPushToken: string | null): Promise<void> {
  if (!expoPushToken) {
    return;
  }
  await mobileApi
    .POST('/v1/notifications/push-tokens/deactivate', {
      body: { expoPushToken },
    })
    .catch(() => undefined);
}
