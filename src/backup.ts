import { DEFAULT_SETTINGS, type LinisState } from './types.ts';

const VALID_THEMES = new Set(['system', 'light', 'dark']);
const VALID_ENERGY = new Set(['low', 'normal', 'deep']);
const VALID_SCHEDULE_MODES = new Set(['interval', 'weekdays']);
const VALID_ROOM_ICONS = new Set([
  'kitchen',
  'living',
  'bath',
  'bedroom',
  'laundry',
  'office',
  'outdoor',
  'other',
]);
const VALID_LOG_KINDS = new Set(['done', 'quick_room']);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTimestamp = (v: unknown): v is string => isString(v) && Number.isFinite(Date.parse(v));

export function parseBackup(value: unknown): LinisState {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.rooms) ||
    !Array.isArray(value.chores) ||
    !Array.isArray(value.members) ||
    !Array.isArray(value.logs) ||
    !isRecord(value.settings)
  ) {
    throw new Error('Invalid backup format');
  }

  const roomIds = new Set<string>();
  for (const room of value.rooms) {
    if (
      !isRecord(room) ||
      !isString(room.id) ||
      !room.id.trim() ||
      roomIds.has(room.id) ||
      !isString(room.name) ||
      !room.name.trim() ||
      !VALID_ROOM_ICONS.has(String(room.icon)) ||
      !isNumber(room.sortOrder) ||
      !isTimestamp(room.createdAt) ||
      (room.updatedAt !== undefined && !isTimestamp(room.updatedAt)) ||
      (room.deletedAt !== undefined && room.deletedAt !== null && !isTimestamp(room.deletedAt))
    ) {
      throw new Error('Invalid room record');
    }
    roomIds.add(room.id);
  }

  const memberIds = new Set<string>();
  for (const member of value.members) {
    if (
      !isRecord(member) ||
      !isString(member.id) ||
      !member.id.trim() ||
      memberIds.has(member.id) ||
      !isString(member.name) ||
      !member.name.trim() ||
      !isString(member.role) ||
      !isString(member.color) ||
      (member.updatedAt !== undefined && !isTimestamp(member.updatedAt)) ||
      (member.deletedAt !== undefined && member.deletedAt !== null && !isTimestamp(member.deletedAt))
    ) {
      throw new Error('Invalid member record');
    }
    memberIds.add(member.id);
  }

  const choreIds = new Set<string>();
  for (const chore of value.chores) {
    if (
      !isRecord(chore) ||
      !isString(chore.id) ||
      !chore.id.trim() ||
      choreIds.has(chore.id) ||
      !isString(chore.roomId) ||
      !isString(chore.title) ||
      !chore.title.trim() ||
      !isNumber(chore.estimatedMinutes) ||
      chore.estimatedMinutes < 1 ||
      !isNumber(chore.frequencyDays) ||
      chore.frequencyDays < 1 ||
      ![1, 2, 3].includes(Number(chore.effort)) ||
      !(chore.assignedMemberId === null || isString(chore.assignedMemberId)) ||
      typeof chore.reminderEnabled !== 'boolean' ||
      !(chore.lastDoneAt === null || isTimestamp(chore.lastDoneAt)) ||
      (chore.lastCompletedAt != null && !isTimestamp(chore.lastCompletedAt)) ||
      !(chore.snoozedUntil === null || isTimestamp(chore.snoozedUntil)) ||
      !isTimestamp(chore.createdAt) ||
      (chore.updatedAt !== undefined && !isTimestamp(chore.updatedAt)) ||
      (chore.deletedAt !== undefined && chore.deletedAt !== null && !isTimestamp(chore.deletedAt)) ||
      (chore.scheduleMode !== undefined && !VALID_SCHEDULE_MODES.has(String(chore.scheduleMode))) ||
      (chore.weekdays !== undefined &&
        (!Array.isArray(chore.weekdays) ||
          !chore.weekdays.every((d) => isNumber(d) && d >= 0 && d <= 6))) ||
      (chore.notes !== undefined && !isString(chore.notes)) ||
      (chore.substeps !== undefined &&
        (!Array.isArray(chore.substeps) ||
          !chore.substeps.every(
            (s) =>
              isRecord(s) &&
              isString(s.id) &&
              isString(s.text) &&
              (s.done === undefined || typeof s.done === 'boolean')
          )))
    ) {
      throw new Error('Invalid chore record');
    }
    choreIds.add(chore.id);
  }

  for (const log of value.logs) {
    if (
      !isRecord(log) ||
      !isString(log.id) ||
      !isString(log.choreId) ||
      !isString(log.roomId) ||
      !isString(log.choreTitle) ||
      !(log.memberId === null || isString(log.memberId)) ||
      !isNumber(log.estimatedMinutes) ||
      ![1, 2, 3].includes(Number(log.effort)) ||
      !isTimestamp(log.completedAt) ||
      !VALID_LOG_KINDS.has(String(log.kind)) ||
      (log.reversedAt !== undefined && !isTimestamp(log.reversedAt)) ||
      (log.dayKey !== undefined && (!isString(log.dayKey) || !/^\d{4}-\d{2}-\d{2}$/.test(log.dayKey)))
    ) {
      throw new Error('Invalid completion log');
    }
  }

  const settings = { ...DEFAULT_SETTINGS, ...value.settings };
  if (
    !VALID_THEMES.has(String(settings.theme)) ||
    !VALID_ENERGY.has(String(settings.energyMode)) ||
    !isString(settings.userName) ||
    typeof settings.largeText !== 'boolean' ||
    !(settings.vacationPausedAt === null || isTimestamp(settings.vacationPausedAt)) ||
    typeof settings.dailyReminderEnabled !== 'boolean' ||
    !isNumber(settings.dailyReminderHour) ||
    settings.dailyReminderHour < 0 ||
    settings.dailyReminderHour > 23 ||
    !isNumber(settings.dailyReminderMinute) ||
    settings.dailyReminderMinute < 0 ||
    settings.dailyReminderMinute > 59 ||
    typeof settings.onboardingCompleted !== 'boolean' ||
    typeof settings.timerSoundEnabled !== 'boolean'
  ) {
    throw new Error('Invalid settings');
  }

  const rawHistory = isRecord(value.dailyCleanlinessHistory)
    ? value.dailyCleanlinessHistory
    : {};
  const history: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawHistory)) {
    if (isNumber(v)) history[k] = v;
  }

  const result: LinisState = {
    version: 1,
    rooms: value.rooms as LinisState['rooms'],
    chores: value.chores as LinisState['chores'],
    members: value.members as LinisState['members'],
    logs: value.logs as LinisState['logs'],
    dailyCleanlinessHistory: history,
    settings,
  };

  if (isRecord(value.sync)) {
    const syncObj = value.sync;
    if (
      typeof syncObj.enabled === 'boolean' &&
      (syncObj.householdKey === null || isString(syncObj.householdKey)) &&
      isString(syncObj.deviceId)
    ) {
      result.sync = {
        enabled: syncObj.enabled,
        householdKey: syncObj.householdKey,
        deviceId: syncObj.deviceId,
        lastSyncedAt: isTimestamp(syncObj.lastSyncedAt) ? syncObj.lastSyncedAt : null,
        status: syncObj.enabled ? 'idle' : 'off',
        lastError: null,
      };
    }
  }

  return result;
}

