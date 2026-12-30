import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeCompletionLogs, completeChores, undoChoreCompletion, undoHouseholdChange } from '../src/completions.ts';
import { computeWeeklyCleanlinessTrend } from '../src/choreEngine.ts';
import { createOnboardedState } from '../src/presets.ts';
import { applySyncPayload, extractSyncPayload, mergeHouseholdData } from '../src/syncEngine.ts';

const time = '2026-12-28T12:00:00.000Z';
const later = '2026-12-28T12:01:00.000Z';

function household() {
  const state = createOnboardedState({
    userName: 'Rae', presetId: 'studio', extraMembers: [{ name: 'Jo', role: 'Partner' }],
    energyMode: 'normal', nowMs: Date.parse(time),
  });
  const chore = state.chores[0];
  chore.assignedMemberId = state.members[1].id;
  chore.rotateAssignment = true;
  chore.substeps = [{ id: 'step', text: 'Rinse', done: true }];
  return { state, chore };
}

test('quick clean skips a completed chore and row undo restores its previous turn and checklist', () => {
  const { state, chore } = household();
  const done = completeChores(state, [chore.id], 'done', time, () => 'log1');
  assert.equal(done.logs[0].memberId, state.members[0].id);
  assert.equal(done.chores[0].assignedMemberId, state.members[0].id);
  assert.equal(completeChores(done, [chore.id], 'quick_room', later, () => 'log2'), done);
  const undone = undoChoreCompletion(done, chore.id, later);
  assert.equal(undone.chores[0].assignedMemberId, chore.assignedMemberId);
  assert.deepEqual(undone.chores[0].substeps, chore.substeps);
  assert.equal(undone.chores[0].lastDoneAt, chore.lastDoneAt);
  assert.deepEqual(activeCompletionLogs(undone.logs), []);
});

test('an undo wins when a stale client resends the same log', () => {
  const { state, chore } = household();
  const done = completeChores(state, [chore.id], 'done', time, () => 'log1');
  const undone = undoChoreCompletion(done, chore.id, later);
  for (const [left, right] of [[done, undone], [undone, done]]) {
    const synced = mergeHouseholdData(extractSyncPayload(left), extractSyncPayload(right));
    assert.equal(synced.logs[0].reversedAt, later);
    assert.equal(activeCompletionLogs(synced.logs).length, 0);
    assert.equal(applySyncPayload(state, synced).chores[0].lastCompletedAt, null);
  }
  assert.equal(extractSyncPayload(state).members.some((member) => member.isSelf), false);
});

test('toast undo leaves a separately synced chore intact', () => {
  const { state, chore } = household();
  const done = completeChores(state, [chore.id], 'done', time, () => 'log1');
  const second = completeChores(done, [state.chores[1].id], 'done', later, () => 'log2');
  const undone = undoHouseholdChange(second, state, done, later);
  assert.deepEqual(activeCompletionLogs(undone.logs).map((log) => log.id), ['log2']);
  assert.equal(undone.chores[1].lastCompletedAt, later);
});

test('fresh presets have no completion markers or fabricated historical points', () => {
  const { state } = household();
  assert.ok(state.chores.every((chore) => chore.lastCompletedAt === null));
  const stats = computeWeeklyCleanlinessTrend(state.rooms, state.chores, state.logs, {}, Date.parse(time));
  assert.deepEqual(stats.trend.map((point) => point.pct).slice(0, -1), Array(6).fill(null));
  assert.equal(stats.totalCompleted, 0);
});
