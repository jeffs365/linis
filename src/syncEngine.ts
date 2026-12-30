import type {
  Chore,
  CompletionLog,
  HouseholdSyncState,
  LinisState,
  Member,
  Room,
  SyncPayload,
} from './types.ts';
import { withCompletionDates } from './completions.ts';

// Unambiguous base32 alphabet (no 0/O/1/I)
const KEY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export const HOUSEHOLD_KEY_REGEX =
  /^LINIS-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

export function generateHouseholdKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += KEY_ALPHABET[bytes[i] % KEY_ALPHABET.length];
  }
  return `LINIS-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function generateDeviceId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `dev_${hex}`;
}

export function normalizeHouseholdKey(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (HOUSEHOLD_KEY_REGEX.test(cleaned)) return cleaned;

  // Allow users to paste without hyphens (e.g., LINISXXXXXXXXXXXXXXXX or 16 chars)
  const stripped = cleaned.replace(/-/g, '');
  const body = stripped.startsWith('LINIS') ? stripped.slice(5) : stripped;
  if (body.length !== 16) return null;
  const formatted = `LINIS-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
  return HOUSEHOLD_KEY_REGEX.test(formatted) ? formatted : null;
}

export function createDefaultSyncState(deviceId = generateDeviceId()): HouseholdSyncState {
  return {
    enabled: false,
    householdKey: null,
    deviceId,
    lastSyncedAt: null,
    status: 'off',
    lastError: null,
  };
}

export function isActiveItem<T extends { deletedAt?: string | null }>(item: T): boolean {
  return !item.deletedAt;
}

function timestampMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function itemTimestamp(item: { updatedAt?: string; createdAt?: string; deletedAt?: string | null }): number {
  return Math.max(
    timestampMs(item.updatedAt),
    timestampMs(item.deletedAt),
    timestampMs(item.createdAt)
  );
}

function mergeById<T extends { id: string; updatedAt?: string; createdAt?: string; deletedAt?: string | null }>(
  local: T[],
  remote: T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of local) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  for (const incoming of remote) {
    if (!incoming || typeof incoming.id !== 'string') continue;
    const existing = map.get(incoming.id);
    if (!existing) {
      map.set(incoming.id, incoming);
      continue;
    }
    const existingTs = itemTimestamp(existing);
    const incomingTs = itemTimestamp(incoming);
    if (incomingTs > existingTs) {
      map.set(incoming.id, incoming);
    } else if (incomingTs === existingTs && incoming.deletedAt && !existing.deletedAt) {
      // Tie-break tombstones deterministically so deletes aren't resurrected
      map.set(incoming.id, incoming);
    }
  }
  return Array.from(map.values());
}

export function mergeLogs(local: CompletionLog[], remote: CompletionLog[]): CompletionLog[] {
  const map = new Map<string, CompletionLog>();
  for (const log of [...local, ...remote]) {
    if (log && typeof log.id === 'string') {
      const existing = map.get(log.id);
      if (!existing || timestampMs(log.reversedAt) > timestampMs(existing.reversedAt)) {
        map.set(log.id, log);
      }
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => timestampMs(a.completedAt) - timestampMs(b.completedAt) || a.id.localeCompare(b.id)
  );
}

export function mergeCleanlinessHistory(
  local: Record<string, number>,
  remote: Record<string, number>
): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = new Set([...Object.keys(local ?? {}), ...Object.keys(remote ?? {})]);
  for (const key of keys) {
    const lv = local?.[key];
    const rv = remote?.[key];
    const lOk = typeof lv === 'number' && Number.isFinite(lv);
    const rOk = typeof rv === 'number' && Number.isFinite(rv);
    if (lOk && rOk) {
      out[key] = Math.max(0, Math.min(100, Math.round(Math.max(lv, rv))));
    } else if (lOk) {
      out[key] = Math.max(0, Math.min(100, Math.round(lv)));
    } else if (rOk) {
      out[key] = Math.max(0, Math.min(100, Math.round(rv)));
    }
  }
  return out;
}

export function mergeHouseholdData(local: SyncPayload, remote: SyncPayload): SyncPayload {
  const rooms = mergeById<Room>(local.rooms ?? [], remote.rooms ?? []).sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const chores = mergeById<Chore>(local.chores ?? [], remote.chores ?? []);
  const members = mergeById<Member>(local.members ?? [], remote.members ?? []);
  const logs = mergeLogs(local.logs ?? [], remote.logs ?? []);
  const dailyCleanlinessHistory = mergeCleanlinessHistory(
    local.dailyCleanlinessHistory ?? {},
    remote.dailyCleanlinessHistory ?? {}
  );

  return {
    version: 1,
    rooms,
    chores,
    members,
    logs,
    dailyCleanlinessHistory,
  };
}

export function extractSyncPayload(state: LinisState): SyncPayload {
  return {
    version: 1,
    rooms: state.rooms,
    chores: state.chores,
    members: state.members.map(({ isSelf: _isSelf, ...member }) => member),
    logs: state.logs,
    dailyCleanlinessHistory: state.dailyCleanlinessHistory,
  };
}

export function applySyncPayload(state: LinisState, merged: SyncPayload): LinisState {
  // Preserve local isSelf flag where member id matches local self member
  const selfId = state.members.find((m) => !m.deletedAt && m.isSelf)?.id;
  const members = merged.members.map((m) => ({ ...m, isSelf: m.id === selfId }));

  return {
    ...state,
    rooms: merged.rooms,
    chores: withCompletionDates(merged.chores, merged.logs),
    members,
    logs: merged.logs,
    dailyCleanlinessHistory: merged.dailyCleanlinessHistory,
  };
}

export function computeSyncFingerprint(payload: SyncPayload): string {
  return JSON.stringify({
    r: payload.rooms.map((r) => [r.id, r.name, r.icon, r.sortOrder, r.updatedAt ?? r.createdAt, r.deletedAt ?? null]),
    c: payload.chores.map((c) => [
      c.id,
      c.roomId,
      c.title,
      c.estimatedMinutes,
      c.frequencyDays,
      c.scheduleMode ?? 'interval',
      c.weekdays ?? [],
      c.notes ?? '',
      c.substeps ?? [],
      c.effort,
      c.assignedMemberId,
      c.rotateAssignment ?? false,
      c.reminderEnabled,
      c.lastDoneAt,
      c.lastCompletedAt,
      c.snoozedUntil,
      c.updatedAt ?? c.createdAt,
      c.deletedAt ?? null,
    ]),
    m: payload.members.map((m) => [m.id, m.name, m.role, m.color, m.updatedAt ?? '', m.deletedAt ?? null]),
    l: payload.logs.map((log) => [log.id, log.reversedAt ?? null]),
    h: Object.entries(payload.dailyCleanlinessHistory).sort(),
  });
}
