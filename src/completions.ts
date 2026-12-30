import { getLocalDayKey } from './choreEngine.ts';
import type { Chore, CompletionLog, LinisState, Member } from './types.ts';

function completionDay(log: CompletionLog) {
  return log.dayKey ?? getLocalDayKey(log.completedAt);
}

export function activeCompletionLogs(logs: CompletionLog[]): CompletionLog[] {
  const occurrences = new Map<string, CompletionLog>();
  for (const log of logs) {
    if (log.reversedAt) continue;
    const key = JSON.stringify([log.choreId, completionDay(log)]);
    const current = occurrences.get(key);
    if (!current || log.completedAt > current.completedAt ||
        (log.completedAt === current.completedAt && log.id > current.id)) {
      occurrences.set(key, log);
    }
  }
  return [...occurrences.values()];
}

export function withCompletionDates(chores: Chore[], logs: CompletionLog[]): Chore[] {
  const latest = new Map<string, string>();
  for (const log of activeCompletionLogs(logs)) {
    if (log.completedAt > (latest.get(log.choreId) ?? '')) latest.set(log.choreId, log.completedAt);
  }
  return chores.map((chore) => {
    const lastCompletedAt = latest.get(chore.id) ?? null;
    return chore.lastCompletedAt === lastCompletedAt ? chore : { ...chore, lastCompletedAt };
  });
}

export function completeChores(
  state: LinisState,
  choreIds: string[],
  kind: CompletionLog['kind'],
  now: string,
  makeLogId: () => string
): LinisState {
  const dayKey = getLocalDayKey(now);
  const members = state.members.filter((member) => !member.deletedAt);
  const actor = members.find((member) => member.isSelf)?.id ?? null;
  const completed = new Set(
    activeCompletionLogs(state.logs).filter((log) => completionDay(log) === dayKey).map((log) => log.choreId)
  );
  const logs = [...state.logs];
  const chores = state.chores.map((chore) => {
    if (chore.deletedAt || !choreIds.includes(chore.id) || completed.has(chore.id)) return chore;
    logs.push({
      id: makeLogId(),
      choreId: chore.id,
      roomId: chore.roomId,
      choreTitle: chore.title,
      memberId: actor,
      estimatedMinutes: chore.estimatedMinutes,
      effort: chore.effort,
      completedAt: now,
      dayKey,
      kind,
      previous: {
        lastDoneAt: chore.lastDoneAt,
        lastCompletedAt: chore.lastCompletedAt,
        snoozedUntil: chore.snoozedUntil,
        assignedMemberId: chore.assignedMemberId,
        substeps: chore.substeps,
      },
    });
    const assignment = members.findIndex((member) => member.id === (chore.assignedMemberId ?? actor));
    return {
      ...chore,
      lastDoneAt: now,
      lastCompletedAt: now,
      snoozedUntil: null,
      assignedMemberId: chore.rotateAssignment && members.length > 1
        ? members[(assignment + 1) % members.length].id
        : chore.assignedMemberId,
      substeps: chore.substeps?.map((step) => ({ ...step, done: false })),
      updatedAt: now,
    };
  });
  return logs.length === state.logs.length ? state : { ...state, logs, chores };
}

export function undoChoreCompletion(state: LinisState, choreId: string, now: string): LinisState {
  const day = getLocalDayKey(now);
  const occurrences = state.logs.filter((log) =>
    !log.reversedAt && log.choreId === choreId && completionDay(log) === day
  );
  if (occurrences.length === 0) return state;
  const first = [...occurrences].sort((a, b) => a.completedAt.localeCompare(b.completedAt))[0];
  const logs = state.logs.map((log) => occurrences.includes(log) ? { ...log, reversedAt: now } : log);
  const chores = state.chores.map((chore) => {
    if (chore.id !== choreId) return chore;
    const earlier = activeCompletionLogs(logs)
      .filter((log) => log.choreId === choreId)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
    return {
      ...chore,
      ...(first.previous ?? { lastDoneAt: earlier?.completedAt ?? null }),
      lastCompletedAt: earlier?.completedAt ?? null,
      updatedAt: now,
    };
  });
  return { ...state, chores, logs };
}

// Undo only revisions touched by the action, so a sync response cannot roll back unrelated edits.
export function undoHouseholdChange(current: LinisState, before: LinisState, after: LinisState, now: string): LinisState {
  function revertItems<T extends Chore | Member | LinisState['rooms'][number]>(
    items: T[], previous: T[], changed: T[]
  ): T[] {
    const previousById = new Map(previous.map((item) => [item.id, item]));
    const changedById = new Map(changed.map((item) => [item.id, item]));
    return items.map((item) => {
      const old = previousById.get(item.id);
      const written = changedById.get(item.id);
      if (old === written || !written || item.updatedAt !== written.updatedAt) return item;
      return old ? { ...old, updatedAt: now } : { ...item, deletedAt: now, updatedAt: now };
    });
  }

  const oldLogs = new Map(before.logs.map((log) => [log.id, log]));
  const changedLogs = new Map(after.logs.map((log) => [log.id, log]));
  const restoredLogs: CompletionLog[] = [];
  const logs = current.logs.map((log) => {
    const previous = oldLogs.get(log.id);
    const written = changedLogs.get(log.id);
    if (!written || log.reversedAt !== written.reversedAt) return log;
    if (!previous && !log.reversedAt) return { ...log, reversedAt: now };
    if (previous && !previous.reversedAt && written.reversedAt) {
      restoredLogs.push({ ...previous, id: `${previous.id}-redo-${now}` });
    }
    return log;
  }).concat(restoredLogs);
  return {
    ...current,
    rooms: revertItems(current.rooms, before.rooms, after.rooms),
    chores: withCompletionDates(revertItems(current.chores, before.chores, after.chores), logs),
    members: revertItems(current.members, before.members, after.members),
    logs,
    settings: {
      ...current.settings,
      energyMode: current.settings.energyMode === after.settings.energyMode ? before.settings.energyMode : current.settings.energyMode,
      vacationPausedAt: current.settings.vacationPausedAt === after.settings.vacationPausedAt
        ? before.settings.vacationPausedAt : current.settings.vacationPausedAt,
      homePresetApplied: current.settings.homePresetApplied === after.settings.homePresetApplied
        ? before.settings.homePresetApplied : current.settings.homePresetApplied,
    },
  };
}
