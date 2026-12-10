import { isWebBrowserRuntime } from '../storage/webRuntime';

async function loadNotificationsModule() {
  return import('expo-notifications');
}

export interface LocalReminderInput {
  readonly id: string;
  readonly title: string;
  readonly doseOrDetail?: string | null;
  readonly reminderTimes: readonly string[];
  readonly hideDetailsOnLockScreen: boolean;
}

export function buildLocalReminderNotificationContent(item: LocalReminderInput): {
  title: string;
  body: string;
  data: { itemId: string };
} {
  if (item.hideDetailsOnLockScreen) {
    return {
      title: 'Wellnest Routine Reminder',
      body: 'Time for your scheduled care routine. Open Wellnest to view details.',
      data: { itemId: item.id },
    };
  }

  return {
    title: `Wellnest: ${item.title}`,
    body: item.doseOrDetail
      ? `${item.doseOrDetail} — scheduled reminder`
      : 'Scheduled care routine reminder',
    data: { itemId: item.id },
  };
}

export async function syncLocalMedicineReminders(
  items: readonly LocalReminderInput[],
): Promise<void> {
  if (isWebBrowserRuntime()) {
    return;
  }

  const Notifications = await loadNotificationsModule();
  const perms = await Notifications.getPermissionsAsync();
  if (perms.status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    if (requested.status !== 'granted') return;
  }

  await Notifications.cancelAllScheduledNotificationsAsync();

  for (const item of items) {
    const content = buildLocalReminderNotificationContent(item);
    for (const hhmm of item.reminderTimes) {
      const [hStr, mStr] = hhmm.split(':');
      const hour = Number(hStr);
      const minute = Number(mStr);
      if (Number.isNaN(hour) || Number.isNaN(minute)) continue;

      await Notifications.scheduleNotificationAsync({
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
    }
  }
}

export async function cancelAllWellnestReminders(): Promise<void> {
  if (isWebBrowserRuntime()) {
    return;
  }
  const Notifications = await loadNotificationsModule();
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
}
