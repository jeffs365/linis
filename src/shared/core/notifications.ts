import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';

/**
 * iOS caps pending local notifications at 64.
 * We keep a strict rolling budget of 60 so follow-up "nag" pings never silently drop.
 */
export const MAX_PENDING_NOTIFICATIONS = 60;
export const DOSE_ACTION_TYPE_ID = 'INOM_DOSE_ACTIONS';

export interface ScheduledAlert {
  id: number;
  title: string;
  body: string;
  largeBody?: string;
  summaryText?: string;
  at: Date;
  extra?: Record<string, string | number | boolean>;
  nagging?: boolean;
}

export type NotificationActionHandler = (payload: {
  actionId: string;
  extra?: Record<string, string | number | boolean>;
}) => void;

export async function requestNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const res = await Notification.requestPermission();
      return res === 'granted';
    }
    return false;
  }

  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') return true;
  const requested = await LocalNotifications.requestPermissions();
  return requested.display === 'granted';
}

export async function checkNotificationPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') return 'granted';
      if (Notification.permission === 'denied') return 'denied';
    }
    return 'prompt';
  }
  const res = await LocalNotifications.checkPermissions();
  if (res.display === 'granted') return 'granted';
  if (res.display === 'denied') return 'denied';
  return 'prompt';
}

export async function registerDoseActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.registerActionTypes({
    types: [
      {
        id: DOSE_ACTION_TYPE_ID,
        actions: [
          { id: 'TAKEN', title: 'Taken' },
          { id: 'SNOOZE_15', title: 'Snooze 15m' },
        ],
      },
    ],
  });
}

export async function syncRollingNotifications(alerts: ScheduledAlert[]): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;

  const now = Date.now();
  const expanded: LocalNotificationSchema[] = [];
  const sorted = [...alerts]
    .filter((a) => a.at.getTime() > now + 5_000)
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  for (const alert of sorted) {
    // Base alert + optional staggered "nag" follow-ups (+5m, +10m, +15m)
    const offsets = alert.nagging ? [0, 5, 10, 15] : [0];
    for (let i = 0; i < offsets.length; i++) {
      if (expanded.length >= MAX_PENDING_NOTIFICATIONS) break;
      const fireAt = new Date(alert.at.getTime() + offsets[i] * 60_000);
      expanded.push({
        id: alert.id * 10 + i,
        title: i === 0 ? alert.title : `Reminder: ${alert.title}`,
        body:
          i === 0
            ? alert.body
            : `Still due — tap Taken once you've had it. (${alert.body})`,
        schedule: { at: fireAt, allowWhileIdle: true },
        actionTypeId: DOSE_ACTION_TYPE_ID,
        extra: alert.extra,
      });
    }
    if (expanded.length >= MAX_PENDING_NOTIFICATIONS) break;
  }

  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map((n) => ({ id: n.id })),
    });
  }

  if (expanded.length > 0) {
    await LocalNotifications.schedule({ notifications: expanded });
  }

  return expanded.length;
}

export async function listenNotificationActions(
  handler: NotificationActionHandler
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};
  const sub = await LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event) => {
      handler({
        actionId: event.actionId,
        extra: event.notification.extra as Record<string, string | number | boolean> | undefined,
      });
    }
  );
  return () => {
    void sub.remove();
  };
}
