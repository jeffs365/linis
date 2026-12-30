import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { buildDailyPlan, DAY_MS } from './choreEngine';
import type { LinisState } from './types';

export type ReminderStatus = 'web' | 'off' | 'paused' | 'checking' | 'permission' | 'exact' | 'scheduled' | 'no-chores' | 'error';
type ReminderPlan = Pick<LinisState, 'settings' | 'rooms' | 'chores'>;

function buildReminderSchedule(state: ReminderPlan) {
  const now = Date.now();
  const eligibleChores = state.chores.filter((chore) => chore.reminderEnabled);
  const alerts = [];

  for (let offsetDays = 0; offsetDays < 14; offsetDays++) {
    const target = new Date(now);
    target.setDate(target.getDate() + offsetDays);
    target.setHours(state.settings.dailyReminderHour, state.settings.dailyReminderMinute, 0, 0);
    if (target.getTime() <= now + 5_000) continue;

    const plan = buildDailyPlan(
      eligibleChores,
      state.rooms,
      state.settings.energyMode,
      target.getTime(),
      null
    );
    if (plan.allDuePendingCount === 0) continue;

    const taskCount = Math.max(1, plan.totalCount - plan.completedCount);
    alerts.push({
      id: 100_000 + Math.floor(Date.UTC(target.getFullYear(), target.getMonth(), target.getDate()) / DAY_MS),
      title: 'A calm check-in from Linis',
      body: `${taskCount} quick ${taskCount === 1 ? 'task' : 'tasks'} ready (${plan.totalMinutes} min total). No rush!`,
      schedule: { at: target, allowWhileIdle: true },
      extra: { app: 'linis', route: 'today' },
    });
  }

  return alerts;
}

let lastSchedule = Promise.resolve<ReminderStatus>('off');

export function syncLinisNotifications(state: ReminderPlan): Promise<ReminderStatus> {
  lastSchedule = lastSchedule.then(async () => {
    if (!Capacitor.isNativePlatform()) return 'web';
    const { notifications: pending } = await LocalNotifications.getPending();
    const clear = async (status: ReminderStatus) => {
      if (pending.length) await LocalNotifications.cancel({ notifications: pending.map(({ id }) => ({ id })) });
      return status;
    };
    if (!state.settings.dailyReminderEnabled) return clear('off');
    if (state.settings.vacationPausedAt) return clear('paused');
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return clear('permission');
    if (Capacitor.getPlatform() === 'android' &&
        (await LocalNotifications.checkExactNotificationSetting()).exact_alarm !== 'granted') return clear('exact');

    const notifications = buildReminderSchedule(state);
    if (!notifications.length) return clear('no-chores');
    const matching = new Set(pending.filter((old) => notifications.some((next) =>
      old.id === next.id && old.body === next.body && old.schedule?.at != null &&
      new Date(old.schedule.at).getTime() === next.schedule.at.getTime()
    )).map(({ id }) => id));
    const cancel = pending.filter(({ id }) => !matching.has(id));
    if (cancel.length) await LocalNotifications.cancel({ notifications: cancel.map(({ id }) => ({ id })) });
    const schedule = notifications.filter(({ id }) => !matching.has(id));
    if (schedule.length) await LocalNotifications.schedule({ notifications: schedule });
    return 'scheduled';
  }).catch(() => 'error');
  return lastSchedule;
}
