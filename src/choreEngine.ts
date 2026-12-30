import {
  ENERGY_CONFIG,
  type Chore,
  type CompletionLog,
  type EnergyMode,
  type LinisState,
  type Member,
  type Room,
} from './types.ts';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function getLocalDayKey(dateOrMs: Date | number | string = Date.now()): string {
  const d =
    dateOrMs instanceof Date
      ? dateOrMs
      : new Date(typeof dateOrMs === 'string' ? Date.parse(dateOrMs) : dateOrMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfLocalDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function formatShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function isActive(item: { deletedAt?: string | null }): boolean {
  return !item.deletedAt;
}

export interface ChoreFreshness {
  choreId: string;
  freshnessPct: number;
  daysSinceDone: number;
  daysUntilDue: number;
  overdueDays: number;
  isOverdue: boolean;
  isDueSoon: boolean;
  isDoneToday: boolean;
  isSnoozed: boolean;
}

export function computeChoreFreshness(
  chore: Chore,
  nowMs = Date.now(),
  pausedAtMs: number | null = null
): ChoreFreshness {
  const effectiveNow = pausedAtMs !== null ? Math.min(nowMs, pausedAtMs) : nowMs;
  const anchorMs = chore.lastDoneAt ? Date.parse(chore.lastDoneAt) : Date.parse(chore.createdAt);
  const safeAnchor = Number.isFinite(anchorMs) ? anchorMs : effectiveNow;
  const daysSinceDone = Math.max(0, (effectiveNow - safeAnchor) / DAY_MS);

  const snoozedMs = chore.snoozedUntil ? Date.parse(chore.snoozedUntil) : NaN;
  const isSnoozed = Number.isFinite(snoozedMs) && snoozedMs > effectiveNow;

  const todayKey = getLocalDayKey(nowMs);
  const completedAt = chore.lastCompletedAt === undefined ? chore.lastDoneAt : chore.lastCompletedAt;
  const isDoneToday = Boolean(completedAt && getLocalDayKey(completedAt) === todayKey);

  // Weekday scheduling mode (e.g., Trash every Tue & Fri)
  const validWeekdays =
    chore.scheduleMode === 'weekdays' && Array.isArray(chore.weekdays)
      ? [...new Set(chore.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))]
      : [];

  if (validWeekdays.length > 0) {
    const weekdaySet = new Set(validWeekdays);
    const todayStart = startOfLocalDay(effectiveNow);
    const todayDow = new Date(todayStart).getDay();

    // Most recent scheduled day <= today
    let lastScheduledStart = todayStart;
    for (let offset = 0; offset < 7; offset++) {
      const checkDow = (todayDow - offset + 7) % 7;
      if (weekdaySet.has(checkDow)) {
        lastScheduledStart = todayStart - offset * DAY_MS;
        break;
      }
    }

    // Next scheduled day strictly after today
    let nextScheduledStart = todayStart + DAY_MS;
    for (let offset = 1; offset <= 7; offset++) {
      const checkDow = (todayDow + offset) % 7;
      if (weekdaySet.has(checkDow)) {
        nextScheduledStart = todayStart + offset * DAY_MS;
        break;
      }
    }

    if (isDoneToday) {
      return {
        choreId: chore.id,
        freshnessPct: 100,
        daysSinceDone,
        daysUntilDue: Math.max(1, Math.round((nextScheduledStart - todayStart) / DAY_MS)),
        overdueDays: 0,
        isOverdue: false,
        isDueSoon: false,
        isDoneToday: true,
        isSnoozed: false,
      };
    }

    // Check if completed on or after the most recent scheduled weekday
    const doneSinceLastScheduled = chore.lastDoneAt !== null && safeAnchor >= lastScheduledStart;
    if (doneSinceLastScheduled) {
      const spanDays = Math.max(1, Math.round((nextScheduledStart - lastScheduledStart) / DAY_MS));
      const elapsedDays = Math.max(0, (todayStart - lastScheduledStart) / DAY_MS);
      const decay = Math.min(1, elapsedDays / spanDays);
      const pct = Math.round(95 - decay * 40); // smooth 95% -> 55% before next scheduled day
      return {
        choreId: chore.id,
        freshnessPct: Math.max(55, Math.min(95, pct)),
        daysSinceDone,
        daysUntilDue: Math.max(1, Math.round((nextScheduledStart - todayStart) / DAY_MS)),
        overdueDays: 0,
        isOverdue: false,
        isDueSoon: false,
        isDoneToday: false,
        isSnoozed,
      };
    }

    if (isSnoozed) {
      return {
        choreId: chore.id,
        freshnessPct: 55,
        daysSinceDone,
        daysUntilDue: Math.max(1, Math.ceil((snoozedMs - effectiveNow) / DAY_MS)),
        overdueDays: 0,
        isOverdue: false,
        isDueSoon: false,
        isDoneToday: false,
        isSnoozed: true,
      };
    }

    // Scheduled today and not done yet -> gently due today (not overdue)
    if (lastScheduledStart === todayStart) {
      return {
        choreId: chore.id,
        freshnessPct: 20,
        daysSinceDone,
        daysUntilDue: 0,
        overdueDays: 0,
        isOverdue: false,
        isDueSoon: true,
        isDoneToday: false,
        isSnoozed: false,
      };
    }

    // Missed a past scheduled weekday -> overdue until completed
    const overdueDays = Math.max(1, Math.round((todayStart - lastScheduledStart) / DAY_MS));
    return {
      choreId: chore.id,
      freshnessPct: 0,
      daysSinceDone,
      daysUntilDue: 0,
      overdueDays,
      isOverdue: true,
      isDueSoon: true,
      isDoneToday: false,
      isSnoozed: false,
    };
  }

  // Standard interval decay mode ("Every N days")
  const freqDays = Math.max(1, chore.frequencyDays);
  const rawRatio = 1 - daysSinceDone / freqDays;
  let freshnessPct = Math.round(Math.max(0, Math.min(100, rawRatio * 100)));

  let isOverdue = daysSinceDone >= freqDays;
  let overdueDays = isOverdue ? Math.max(0, Math.round(daysSinceDone - freqDays)) : 0;

  if (isSnoozed) {
    isOverdue = false;
    overdueDays = 0;
    freshnessPct = Math.max(freshnessPct, 55);
  }

  if (isDoneToday) {
    freshnessPct = Math.max(freshnessPct, 95);
    isOverdue = false;
    overdueDays = 0;
  }

  const daysUntilDue = Math.max(0, Math.ceil(freqDays - daysSinceDone));
  const isDueSoon = !isDoneToday && !isSnoozed && (isOverdue || freshnessPct < 45);

  return {
    choreId: chore.id,
    freshnessPct,
    daysSinceDone,
    daysUntilDue,
    overdueDays,
    isOverdue,
    isDueSoon,
    isDoneToday,
    isSnoozed,
  };
}

export interface RoomCleanliness {
  room: Room;
  cleanlinessPct: number;
  taskCount: number;
  dueCount: number;
  statusLabel: string;
  tone: 'accent' | 'warning';
}

export function computeRoomCleanliness(
  room: Room,
  chores: Chore[],
  nowMs = Date.now(),
  pausedAtMs: number | null = null
): RoomCleanliness {
  const roomChores = chores.filter((c) => isActive(c) && c.roomId === room.id);
  if (roomChores.length === 0) {
    return {
      room,
      cleanlinessPct: 100,
      taskCount: 0,
      dueCount: 0,
      statusLabel: 'Fresh',
      tone: 'accent',
    };
  }

  const evaluations = roomChores.map((c) => ({
    chore: c,
    freshness: computeChoreFreshness(c, nowMs, pausedAtMs),
  }));

  const avg = Math.round(
    evaluations.reduce((sum, e) => sum + e.freshness.freshnessPct, 0) / evaluations.length
  );
  const dueEvaluations = evaluations
    .filter((e) => e.freshness.isDueSoon || e.freshness.isOverdue)
    .sort((a, b) => a.freshness.freshnessPct - b.freshness.freshnessPct);

  if (avg >= 75 && dueEvaluations.length === 0) {
    return {
      room,
      cleanlinessPct: avg,
      taskCount: roomChores.length,
      dueCount: 0,
      statusLabel: avg >= 88 ? 'Fresh' : 'Clean',
      tone: 'accent',
    };
  }

  const mostDue =
    dueEvaluations[0]?.chore ??
    evaluations.sort((a, b) => a.freshness.freshnessPct - b.freshness.freshnessPct)[0].chore;
  let cleanedTitle = mostDue.title
    .replace(
      /^(take out|clean|scrub|wipe|empty|deep clean|wash|clear|replace|change|straighten|dust|sweep|mop|make|tidy)\s+/i,
      ''
    )
    .trim();
  const roomFirstWord = room.name.trim().split(/\s+/)[0];
  if (roomFirstWord && cleanedTitle.toLowerCase().startsWith(roomFirstWord.toLowerCase() + ' ')) {
    cleanedTitle = cleanedTitle.slice(roomFirstWord.length).trim();
  }
  const focusWord = cleanedTitle.split(/\s+/)[0] || mostDue.title.split(/\s+/)[0] || 'Chore';
  const normalized = focusWord.charAt(0).toUpperCase() + focusWord.slice(1).replace(/[&,]+$/, '');
  const shortHint = `${normalized} ${dueEvaluations[0]?.freshness.isOverdue ? 'due' : 'soon'}`;

  return {
    room,
    cleanlinessPct: avg,
    taskCount: roomChores.length,
    dueCount: dueEvaluations.length,
    statusLabel: avg >= 75 ? 'Clean' : shortHint,
    tone: avg >= 75 ? 'accent' : 'warning',
  };
}

export interface DailyPlanTask {
  chore: Chore;
  roomName: string;
  freshness: ChoreFreshness;
}

export interface DailyPlan {
  tasks: DailyPlanTask[];
  extraDueTasks: DailyPlanTask[];
  completedCount: number;
  totalCount: number;
  totalMinutes: number;
  budgetMinutes: number;
  allDuePendingCount: number;
  overdueCount: number;
}

export function buildDailyPlan(
  chores: Chore[],
  rooms: Room[],
  energyMode: EnergyMode,
  nowMs = Date.now(),
  pausedAtMs: number | null = null
): DailyPlan {
  const config = ENERGY_CONFIG[energyMode];
  const activeRooms = rooms.filter(isActive);
  const activeRoomIds = new Set(activeRooms.map((r) => r.id));
  const roomMap = new Map(activeRooms.map((r) => [r.id, r.name]));

  const evaluated: DailyPlanTask[] = chores
    .filter((c) => isActive(c) && (activeRoomIds.size === 0 || activeRoomIds.has(c.roomId)))
    .map((chore) => ({
      chore,
      roomName: roomMap.get(chore.roomId) ?? 'Home',
      freshness: computeChoreFreshness(chore, nowMs, pausedAtMs),
    }));

  const doneToday = evaluated
    .filter((t) => t.freshness.isDoneToday)
    .sort((a, b) => (b.chore.lastDoneAt ?? '').localeCompare(a.chore.lastDoneAt ?? ''));

  const pendingDue = evaluated
    .filter(
      (t) =>
        !t.freshness.isDoneToday &&
        !t.freshness.isSnoozed &&
        (t.freshness.isOverdue || t.freshness.freshnessPct < 75)
    )
    .sort((a, b) => {
      if (a.freshness.freshnessPct !== b.freshness.freshnessPct) {
        return a.freshness.freshnessPct - b.freshness.freshnessPct;
      }
      return a.chore.estimatedMinutes - b.chore.estimatedMinutes;
    });

  const overdueCount = evaluated.filter((t) => t.freshness.isOverdue).length;

  const selectedPending: DailyPlanTask[] = [];
  let usedMinutes = 0;

  for (const item of pendingDue) {
    if (doneToday.length + selectedPending.length >= config.maxTasks) break;
    const nextTotal = usedMinutes + item.chore.estimatedMinutes;
    if (nextTotal <= config.budgetMinutes) {
      selectedPending.push(item);
      usedMinutes = nextTotal;
    }
  }

  if (selectedPending.length === 0 && pendingDue.length > 0) {
    const shortestOrMostDue = [...pendingDue].sort((a, b) => {
      const aFits = a.chore.estimatedMinutes <= config.budgetMinutes ? 0 : 1;
      const bFits = b.chore.estimatedMinutes <= config.budgetMinutes ? 0 : 1;
      if (aFits !== bFits) return aFits - bFits;
      return a.freshness.freshnessPct - b.freshness.freshnessPct;
    })[0];
    selectedPending.push(shortestOrMostDue);
    usedMinutes = shortestOrMostDue.chore.estimatedMinutes;
  }

  const selectedIds = new Set([...doneToday, ...selectedPending].map((t) => t.chore.id));
  const extraDueTasks = pendingDue.filter((t) => !selectedIds.has(t.chore.id));
  const tasks = [...doneToday, ...selectedPending];

  return {
    tasks,
    extraDueTasks,
    completedCount: doneToday.length,
    totalCount: tasks.length,
    totalMinutes: usedMinutes,
    budgetMinutes: config.budgetMinutes,
    allDuePendingCount: pendingDue.length,
    overdueCount,
  };
}

/**
 * Resets overdue chores gently to ~85% fresh without fabricating completion logs.
 */
export function applyForgiveOverdue(
  chores: Chore[],
  nowMs = Date.now()
): { chores: Chore[]; resetCount: number } {
  let resetCount = 0;
  const nowIso = new Date(nowMs).toISOString();
  const nextChores = chores.map((chore) => {
    if (!isActive(chore)) return chore;
    const freshness = computeChoreFreshness(chore, nowMs, null);
    if (freshness.isOverdue || freshness.freshnessPct <= 15) {
      resetCount += 1;
      const gentleAnchorMs =
        chore.scheduleMode === 'weekdays'
          ? startOfLocalDay(nowMs) - 60_000
          : nowMs - Math.max(1, chore.frequencyDays) * 0.15 * DAY_MS;
      return {
        ...chore,
        lastDoneAt: new Date(gentleAnchorMs).toISOString(),
        snoozedUntil: null,
        updatedAt: nowIso,
      };
    }
    return chore;
  });

  return { chores: nextChores, resetCount };
}

/**
 * Gently snoozes all overdue chores forward by `days` (default 3 days).
 */
export function applySnoozeOverdue(
  chores: Chore[],
  nowMs = Date.now(),
  days = 3
): { chores: Chore[]; snoozedCount: number } {
  const untilIso = new Date(nowMs + Math.max(1, days) * DAY_MS).toISOString();
  const nowIso = new Date(nowMs).toISOString();
  let snoozedCount = 0;

  const nextChores = chores.map((chore) => {
    if (!isActive(chore)) return chore;
    const freshness = computeChoreFreshness(chore, nowMs, null);
    if (freshness.isOverdue) {
      snoozedCount += 1;
      return { ...chore, snoozedUntil: untilIso, updatedAt: nowIso };
    }
    return chore;
  });

  return { chores: nextChores, snoozedCount };
}

/**
 * Shifts chore timestamps forward by the paused duration so zero decay accrued during Vacation Mode.
 */
export function resumeFromVacation(
  chores: Chore[],
  pausedAtMs: number,
  nowMs = Date.now()
): Chore[] {
  const deltaMs = Math.max(0, nowMs - pausedAtMs);
  if (deltaMs === 0) return chores;
  const nowIso = new Date(nowMs).toISOString();

  return chores.map((chore) => {
    if (!isActive(chore)) return chore;
    const lastMs = chore.lastDoneAt ? Date.parse(chore.lastDoneAt) : NaN;
    const snoozeMs = chore.snoozedUntil ? Date.parse(chore.snoozedUntil) : NaN;
    return {
      ...chore,
      lastDoneAt: Number.isFinite(lastMs)
        ? new Date(lastMs + deltaMs).toISOString()
        : chore.lastDoneAt,
      snoozedUntil:
        Number.isFinite(snoozeMs) && snoozeMs > pausedAtMs
          ? new Date(snoozeMs + deltaMs).toISOString()
          : null,
      updatedAt: nowIso,
    };
  });
}

export interface MemberFairness {
  member: Member;
  completedCount: number;
  effortPoints: number;
  sharePct: number;
  nextTurnHint: string | null;
}

export function computeHouseholdFairness(
  members: Member[],
  logs: CompletionLog[],
  chores: Chore[],
  nowMs = Date.now(),
  windowDays = 30
): MemberFairness[] {
  const activeMembers = members.filter(isActive);
  if (activeMembers.length === 0) return [];

  const activeChores = chores.filter(isActive);
  const cutoffMs = nowMs - windowDays * DAY_MS;
  const recentLogs = logs.filter((l) => Date.parse(l.completedAt) >= cutoffMs);

  const countMap = new Map<string, number>();
  const pointsMap = new Map<string, number>();
  for (const m of activeMembers) {
    countMap.set(m.id, 0);
    pointsMap.set(m.id, 0);
  }

  for (const log of recentLogs) {
    if (!log.memberId || !countMap.has(log.memberId)) continue;
    countMap.set(log.memberId, (countMap.get(log.memberId) ?? 0) + 1);
    pointsMap.set(log.memberId, (pointsMap.get(log.memberId) ?? 0) + log.effort);
  }

  const totalCount = Array.from(countMap.values()).reduce((sum, n) => sum + n, 0);

  let shares: number[] = activeMembers.map(() => 0);
  if (totalCount > 0) {
    const exact = activeMembers.map((m) => ((countMap.get(m.id) ?? 0) / totalCount) * 100);
    const floored = exact.map((val) => Math.floor(val));
    let remainder = 100 - floored.reduce((s, n) => s + n, 0);
    const order = exact
      .map((val, idx) => ({ idx, frac: val - Math.floor(val) }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < order.length && remainder > 0; i++) {
      floored[order[i].idx] += 1;
      remainder -= 1;
    }
    shares = floored;
  }

  return activeMembers.map((member, idx) => {
    const assigned = activeChores
      .filter((c) => c.assignedMemberId === member.id)
      .sort(
        (a, b) =>
          computeChoreFreshness(a, nowMs, null).freshnessPct -
          computeChoreFreshness(b, nowMs, null).freshnessPct
      );
    const nextChore = assigned[0];
    const nextTurnHint = nextChore ? `Next turn for ${nextChore.title}` : null;

    return {
      member,
      completedCount: countMap.get(member.id) ?? 0,
      effortPoints: pointsMap.get(member.id) ?? 0,
      sharePct: shares[idx],
      nextTurnHint,
    };
  });
}

export function autoBalanceAssignments(
  chores: Chore[],
  members: Member[],
  logs: CompletionLog[],
  nowMs = Date.now()
): Chore[] {
  const activeMembers = members.filter(isActive);
  if (activeMembers.length === 0) return chores;

  const cutoffMs = nowMs - 30 * DAY_MS;
  const load = new Map<string, number>();
  activeMembers.forEach((m) => load.set(m.id, 0));

  for (const log of logs) {
    if (log.memberId && load.has(log.memberId) && Date.parse(log.completedAt) >= cutoffMs) {
      load.set(log.memberId, (load.get(log.memberId) ?? 0) + log.effort);
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  return chores.map((chore) => {
    if (!isActive(chore)) return chore;
    if (!chore.rotateAssignment && chore.assignedMemberId && load.has(chore.assignedMemberId)) {
      return chore;
    }
    const lightest = [...activeMembers].sort(
      (a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0)
    )[0];
    load.set(lightest.id, (load.get(lightest.id) ?? 0) + chore.effort);
    return { ...chore, assignedMemberId: lightest.id, updatedAt: nowIso };
  });
}

export function computeOverallCleanliness(
  chores: Chore[],
  nowMs = Date.now(),
  pausedAtMs: number | null = null
): number {
  const activeChores = chores.filter(isActive);
  if (activeChores.length === 0) return 100;
  const sum = activeChores.reduce(
    (acc, c) => acc + computeChoreFreshness(c, nowMs, pausedAtMs).freshnessPct,
    0
  );
  return Math.round(sum / activeChores.length);
}

export interface WeeklyTrendPoint {
  dayKey: string;
  label: string;
  pct: number | null;
}

export interface StatsSummary {
  trend: WeeklyTrendPoint[];
  daysActive: number;
  totalCompleted: number;
  roomConsistency: { room: Room; pct: number }[];
}

export function computeWeeklyCleanlinessTrend(
  rooms: Room[],
  chores: Chore[],
  logs: CompletionLog[],
  historyMap: Record<string, number>,
  nowMs = Date.now(),
  pausedAtMs: number | null = null
): StatsSummary {
  const activeRooms = rooms.filter(isActive);
  const activeChores = chores.filter(isActive);
  const todayPct = computeOverallCleanliness(activeChores, nowMs, pausedAtMs);
  const trend: WeeklyTrendPoint[] = [];

  for (let i = 6; i >= 0; i--) {
    const day = new Date(nowMs);
    day.setDate(day.getDate() - i);
    const dayMs = day.getTime();
    const dayKey = getLocalDayKey(dayMs);
    const label = new Date(dayMs).toLocaleDateString(undefined, { weekday: 'short' });
    const stored = historyMap[dayKey];
    const pct =
      i === 0 && activeChores.length > 0
        ? todayPct
        : typeof stored === 'number' && Number.isFinite(stored)
          ? Math.max(0, Math.min(100, Math.round(stored)))
          : null;
    trend.push({ dayKey, label, pct });
  }

  const uniqueDays = new Set(logs.map((l) => getLocalDayKey(l.completedAt)));
  const roomConsistency = activeRooms.map((room) => {
    const evaluated = computeRoomCleanliness(room, activeChores, nowMs, pausedAtMs);
    return { room, pct: evaluated.cleanlinessPct };
  });

  return {
    trend,
    daysActive: uniqueDays.size,
    totalCompleted: logs.length,
    roomConsistency,
  };
}

interface HouseholdSharePayload {
  v: 1;
  rooms: Room[];
  chores: Chore[];
  members: Member[];
}

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  const padded = input.replaceAll('-', '+').replaceAll('_', '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeHouseholdShareCode(
  state: Pick<LinisState, 'rooms' | 'chores' | 'members'>
): string {
  const payload: HouseholdSharePayload = {
    v: 1,
    rooms: state.rooms.filter(isActive),
    chores: state.chores.filter(isActive),
    members: state.members.filter(isActive),
  };
  return `LINIS1-${utf8ToBase64Url(JSON.stringify(payload))}`;
}

export function decodeHouseholdShareCode(rawCode: string): HouseholdSharePayload {
  const trimmed = rawCode.trim();
  if (!trimmed.startsWith('LINIS1-')) {
    throw new Error('Invalid share code prefix');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlToUtf8(trimmed.slice(7)));
  } catch {
    throw new Error('Share code could not be read');
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    (parsed as { v?: unknown }).v !== 1 ||
    !Array.isArray((parsed as { rooms?: unknown }).rooms) ||
    !Array.isArray((parsed as { chores?: unknown }).chores) ||
    !Array.isArray((parsed as { members?: unknown }).members)
  ) {
    throw new Error('Invalid share code structure');
  }

  const p = parsed as HouseholdSharePayload;
  if (
    !p.rooms.every((r) => r && typeof r.id === 'string' && typeof r.name === 'string') ||
    !p.chores.every(
      (c) =>
        c &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        typeof c.frequencyDays === 'number'
    ) ||
    !p.members.every((m) => m && typeof m.id === 'string' && typeof m.name === 'string')
  ) {
    throw new Error('Share code contains invalid records');
  }

  return p;
}
