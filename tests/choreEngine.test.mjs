import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DAY_MS,
  applyForgiveOverdue,
  applySnoozeOverdue,
  autoBalanceAssignments,
  buildDailyPlan,
  computeChoreFreshness,
  computeHouseholdFairness,
  decodeHouseholdShareCode,
  encodeHouseholdShareCode,
  resumeFromVacation,
} from '../src/choreEngine.ts';
import { createStarterState } from '../src/presets.ts';

test('computeChoreFreshness decays linearly and freezes during Vacation Mode', () => {
  const baseMs = Date.parse('2026-12-20T09:00:00.000Z');
  const chore = {
    id: 'c1',
    roomId: 'r1',
    title: 'Vacuum living room',
    estimatedMinutes: 10,
    frequencyDays: 4,
    effort: 2,
    assignedMemberId: null,
    reminderEnabled: true,
    lastDoneAt: new Date(baseMs).toISOString(),
    snoozedUntil: null,
    createdAt: new Date(baseMs - 10 * DAY_MS).toISOString(),
  };

  // 2 days later -> ~50% fresh
  const half = computeChoreFreshness(chore, baseMs + 2 * DAY_MS, null);
  assert.equal(half.freshnessPct, 50);
  assert.equal(half.isOverdue, false);

  // 5 days later -> overdue
  const late = computeChoreFreshness(chore, baseMs + 5 * DAY_MS, null);
  assert.equal(late.freshnessPct, 0);
  assert.equal(late.isOverdue, true);

  // Paused at day 1 -> stays ~75% fresh even 10 days later
  const paused = computeChoreFreshness(chore, baseMs + 10 * DAY_MS, baseMs + 1 * DAY_MS);
  assert.equal(paused.freshnessPct, 75);
  assert.equal(paused.isOverdue, false);
});

test('resumeFromVacation shifts chore timestamps forward so zero decay occurs', () => {
  const baseMs = Date.parse('2026-12-20T09:00:00.000Z');
  const pausedAtMs = baseMs + 1 * DAY_MS;
  const resumeAtMs = baseMs + 8 * DAY_MS; // 7 days away
  const chore = {
    id: 'c1',
    roomId: 'r1',
    title: 'Scrub sink',
    estimatedMinutes: 5,
    frequencyDays: 4,
    effort: 1,
    assignedMemberId: null,
    reminderEnabled: true,
    lastDoneAt: new Date(baseMs).toISOString(),
    snoozedUntil: null,
    createdAt: new Date(baseMs - 10 * DAY_MS).toISOString(),
  };

  const [resumed] = resumeFromVacation([chore], pausedAtMs, resumeAtMs);
  const freshness = computeChoreFreshness(resumed, resumeAtMs, null);
  assert.equal(freshness.freshnessPct, 75);
  assert.equal(freshness.isOverdue, false);
});

test('applyForgiveOverdue resets overdue chores without mutating logs', () => {
  const nowMs = Date.now();
  const state = createStarterState('Jeff', nowMs);
  // Make two chores very overdue
  const mutated = state.chores.map((c, idx) =>
    idx < 2
      ? { ...c, lastDoneAt: new Date(nowMs - c.frequencyDays * 3 * DAY_MS).toISOString() }
      : c
  );

  const { chores, resetCount } = applyForgiveOverdue(mutated, nowMs);
  assert.ok(resetCount >= 2);
  for (const chore of chores.slice(0, 2)) {
    const f = computeChoreFreshness(chore, nowMs, null);
    assert.equal(f.isOverdue, false);
    assert.ok(f.freshnessPct >= 80);
  }
});

test('applySnoozeOverdue suppresses overdue state for 3 days', () => {
  const nowMs = Date.now();
  const chore = {
    id: 'c_old',
    roomId: 'r1',
    title: 'Mop hallway',
    estimatedMinutes: 15,
    frequencyDays: 7,
    effort: 2,
    assignedMemberId: null,
    reminderEnabled: true,
    lastDoneAt: new Date(nowMs - 12 * DAY_MS).toISOString(),
    snoozedUntil: null,
    createdAt: new Date(nowMs - 20 * DAY_MS).toISOString(),
  };

  const { chores, snoozedCount } = applySnoozeOverdue([chore], nowMs, 3);
  assert.equal(snoozedCount, 1);
  const after = computeChoreFreshness(chores[0], nowMs, null);
  assert.equal(after.isOverdue, false);
  assert.equal(after.isSnoozed, true);
  assert.ok(after.freshnessPct >= 55);
});

test('buildDailyPlan respects energy budgets (low vs normal vs deep)', () => {
  const nowMs = Date.now();
  const state = createStarterState('Jeff', nowMs);
  const allOverdue = state.chores.map((c) => ({
    ...c,
    lastDoneAt: new Date(nowMs - c.frequencyDays * 2 * DAY_MS).toISOString(),
  }));

  const low = buildDailyPlan(allOverdue, state.rooms, 'low', nowMs, null);
  const normal = buildDailyPlan(allOverdue, state.rooms, 'normal', nowMs, null);
  const deep = buildDailyPlan(allOverdue, state.rooms, 'deep', nowMs, null);

  assert.ok(low.totalMinutes <= 10 || low.totalCount === 1);
  assert.ok(normal.totalMinutes <= 25 || normal.totalCount === 1);
  assert.ok(deep.totalMinutes <= 60);
  assert.ok(deep.totalCount >= normal.totalCount);
  assert.ok(normal.totalCount >= low.totalCount);
});

test('computeHouseholdFairness percentages sum cleanly to 100 and autoBalance assigns lightest member', () => {
  const nowMs = Date.now();
  const state = createStarterState('Jeff', nowMs);
  const fairness = computeHouseholdFairness(state.members, state.logs, state.chores, nowMs);

  const sumPct = fairness.reduce((acc, f) => acc + f.sharePct, 0);
  assert.equal(sumPct, 100);
  assert.equal(fairness.length, 3);

  const unbalanced = [
    {
      ...state.chores[0],
      assignedMemberId: null,
      rotateAssignment: true,
    },
  ];
  const balanced = autoBalanceAssignments(unbalanced, state.members, state.logs, nowMs);
  // Lucas has the fewest logs in starter data
  assert.equal(balanced[0].assignedMemberId, 'mem_lucas');
});

test('household share code round-trips cleanly and rejects invalid codes', () => {
  const state = createStarterState('Jeff');
  const code = encodeHouseholdShareCode(state);
  assert.ok(code.startsWith('LINIS1-'));

  const decoded = decodeHouseholdShareCode(code);
  assert.equal(decoded.rooms.length, state.rooms.length);
  assert.equal(decoded.chores.length, state.chores.length);
  assert.equal(decoded.members.length, state.members.length);

  assert.throws(() => decodeHouseholdShareCode('BADCODE-123'), /Invalid share code prefix/);
  assert.throws(() => decodeHouseholdShareCode('LINIS1-!!!'), /could not be read/);
});

test('weekday schedule marks chore due on scheduled day, fresh after completion, and overdue if missed', () => {
  // Dec 29, 2026 is a Tuesday (day 2)
  const tueMs = new Date(2026, 11, 29, 10, 0, 0).getTime();
  const wedMs = new Date(2026, 11, 30, 10, 0, 0).getTime();
  const monPrevMs = new Date(2026, 11, 28, 10, 0, 0).getTime();

  const chore = {
    id: 'c_wd',
    roomId: 'r1',
    title: 'Take out trash',
    estimatedMinutes: 5,
    frequencyDays: 7,
    scheduleMode: 'weekdays',
    weekdays: [2, 5], // Tue & Fri
    effort: 1,
    assignedMemberId: null,
    reminderEnabled: true,
    lastDoneAt: new Date(monPrevMs - 3 * DAY_MS).toISOString(),
    snoozedUntil: null,
    createdAt: new Date(monPrevMs - 10 * DAY_MS).toISOString(),
  };

  // On Tuesday before completion -> gently due today (not overdue)
  const dueTue = computeChoreFreshness(chore, tueMs, null);
  assert.equal(dueTue.isDueSoon, true);
  assert.equal(dueTue.isOverdue, false);
  assert.equal(dueTue.daysUntilDue, 0);

  // On Wednesday still undone -> overdue by 1 day
  const missedWed = computeChoreFreshness(chore, wedMs, null);
  assert.equal(missedWed.isOverdue, true);
  assert.equal(missedWed.overdueDays, 1);

  // Done on Tuesday -> fresh on Wednesday
  const doneTueChore = { ...chore, lastDoneAt: new Date(tueMs).toISOString() };
  const freshWed = computeChoreFreshness(doneTueChore, wedMs, null);
  assert.equal(freshWed.isOverdue, false);
  assert.ok(freshWed.freshnessPct >= 70);
});

test('tombstoned rooms and chores are excluded from buildDailyPlan', () => {
  const nowMs = Date.now();
  const state = createStarterState('Jeff', nowMs);
  const deletedChoreId = state.chores[0].id;
  const deletedAt = new Date(nowMs).toISOString();

  const chores = state.chores.map((c) =>
    c.id === deletedChoreId ? { ...c, deletedAt, updatedAt: deletedAt } : c
  );

  const plan = buildDailyPlan(chores, state.rooms, 'deep', nowMs, null);
  const allPlanIds = [...plan.tasks, ...plan.extraDueTasks].map((t) => t.chore.id);
  assert.equal(allPlanIds.includes(deletedChoreId), false);
});
