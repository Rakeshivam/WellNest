import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-notifications', () => ({
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  cancelAllScheduledNotificationsAsync: vi.fn(),
  scheduleNotificationAsync: vi.fn(),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));

import { buildLocalReminderNotificationContent } from '../localReminderScheduler';

describe('buildLocalReminderNotificationContent', () => {
  it('hides medicine names when lock-screen privacy is enabled', () => {
    const privateContent = buildLocalReminderNotificationContent({
      id: 'r1',
      title: 'Metformin 500mg',
      doseOrDetail: '1 tablet after dinner',
      reminderTimes: ['21:00'],
      hideDetailsOnLockScreen: true,
    });

    expect(privateContent.title).toBe('Wellnest Routine Reminder');
    expect(privateContent.body).not.toContain('Metformin');

    const explicitContent = buildLocalReminderNotificationContent({
      id: 'r1',
      title: 'Metformin 500mg',
      doseOrDetail: '1 tablet after dinner',
      reminderTimes: ['21:00'],
      hideDetailsOnLockScreen: false,
    });
    expect(explicitContent.title).toContain('Metformin 500mg');
  });
});
