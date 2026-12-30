import { getStoredValue, removeStoredValue, setStoredValue } from '@jeffs/core';
import { withCompletionDates } from './completions';
import { createDefaultSyncState } from './syncEngine';
import { DEFAULT_SETTINGS, type LinisState } from './types';

const STORAGE_KEY = 'linis_state_v1';
const RECOVERY_KEY = 'linis_recovery_v1';

export function createEmptyState(deviceId?: string): LinisState {
  return {
    version: 1,
    rooms: [],
    chores: [],
    members: [],
    logs: [],
    dailyCleanlinessHistory: {},
    settings: { ...DEFAULT_SETTINGS, userName: '', homePresetApplied: null, onboardingCompleted: false },
    sync: createDefaultSyncState(deviceId),
  };
}

export async function loadLinisState(): Promise<LinisState> {
  const stored = await getStoredValue<Partial<LinisState> | null>(STORAGE_KEY, null);
  if (!stored || !Array.isArray(stored.rooms) || !Array.isArray(stored.chores)) {
    return createEmptyState();
  }

  const logs = Array.isArray(stored.logs) ? stored.logs : [];
  const hasExistingHome = Boolean(stored.settings?.userName &&
    (stored.rooms.length || stored.chores.length || logs.length));
  return {
    version: 1,
    rooms: stored.rooms,
    chores: withCompletionDates(stored.chores, logs),
    members: Array.isArray(stored.members) ? stored.members : [],
    logs,
    dailyCleanlinessHistory:
      stored.dailyCleanlinessHistory && typeof stored.dailyCleanlinessHistory === 'object'
        ? stored.dailyCleanlinessHistory
        : {},
    settings: {
      ...DEFAULT_SETTINGS,
      ...(stored.settings ?? {}),
      onboardingCompleted:
        stored.settings?.onboardingCompleted !== undefined
          ? Boolean(stored.settings.onboardingCompleted || hasExistingHome)
          : true,
    },
    sync: stored.sync
      ? {
          ...createDefaultSyncState(stored.sync.deviceId),
          ...stored.sync,
          status: stored.sync.enabled ? 'idle' : 'off',
        }
      : createDefaultSyncState(),
  };
}

export async function saveLinisState(state: LinisState): Promise<void> {
  await setStoredValue(STORAGE_KEY, state);
}

export function loadRecoveryCopy() {
  return getStoredValue<LinisState | null>(RECOVERY_KEY, null);
}

export function saveRecoveryCopy(state: LinisState) {
  return setStoredValue(RECOVERY_KEY, state);
}

export function clearRecoveryCopy() {
  return removeStoredValue(RECOVERY_KEY);
}
