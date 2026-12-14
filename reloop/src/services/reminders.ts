import * as Notifications from 'expo-notifications';
import type { Reminder } from '../state/store';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const dueAt = (r: Reminder) => r.lastDone + r.everyDays * 86400000;
export const daysUntil = (r: Reminder, now = Date.now()) => Math.ceil((dueAt(r) - now) / 86400000);

/** Ask permission and schedule one local notification per reminder. Returns reminders with ids, or null if denied. */
export async function scheduleReminders(list: Reminder[]): Promise<Reminder[] | null> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    const status = cur.granted ? 'granted' : (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;
    await cancelReminders(list);
    const out: Reminder[] = [];
    for (const r of list) {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: { title: 'ReLoop compost', body: r.title },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(60, r.everyDays * 86400), repeats: true },
      });
      out.push({ ...r, notificationId });
    }
    return out;
  } catch (e) {
    console.warn('Could not schedule reminders', e);
    return null;
  }
}

export async function cancelReminders(list: Reminder[]) {
  for (const r of list) {
    if (r.notificationId) await Notifications.cancelScheduledNotificationAsync(r.notificationId).catch(() => {});
  }
}
