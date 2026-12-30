import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildChoresCsv, csvCell, parseBackup } from '../src/data.ts';
import { createStarterState } from '../src/presets.ts';

test('csvCell neutralizes formula injection prefixes', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(csvCell('+cmd'), `"'+cmd"`);
  assert.equal(csvCell('-500'), `"'-500"`);
  assert.equal(csvCell('@alert'), `"'@alert"`);
  assert.equal(csvCell('Kitchen "Deep"'), `"Kitchen ""Deep"""`);
});

test('parseBackup accepts valid LinisState backup and rejects malformed input', () => {
  const sample = createStarterState('Jeff');
  const parsed = parseBackup(sample);
  assert.equal(parsed.rooms.length, sample.rooms.length);
  assert.equal(parsed.chores.length, sample.chores.length);
  assert.equal(parsed.members.length, sample.members.length);

  assert.throws(() => parseBackup(null), /Invalid backup format/);
  assert.throws(() => parseBackup({ ...sample, version: 2 }), /Invalid backup format/);
  assert.throws(() => parseBackup({ ...sample, rooms: [{ bad: true }] }), /Invalid room record/);
  assert.throws(() => parseBackup({ ...sample, chores: [{ bad: true }] }), /Invalid chore record/);
});

test('buildChoresCsv exports schedule and completion records', () => {
  const sample = createStarterState('Jeff');
  const csv = buildChoresCsv(sample);
  assert.ok(csv.includes('Wipe kitchen counters'));
  assert.ok(csv.includes('Vacuum living room'));
  assert.ok(csv.includes('Completion'));
  assert.ok(csv.includes('Schedule'));
});

test('parseBackup validates upgraded weekday schedule, notes, substeps, and sync fields', () => {
  const sample = createStarterState('Jeff');
  sample.chores[0] = {
    ...sample.chores[0],
    scheduleMode: 'weekdays',
    weekdays: [2, 5],
    notes: 'Use green bag',
    substeps: [{ id: 's1', text: 'Tie bag', done: true }],
    updatedAt: new Date().toISOString(),
  };
  sample.sync = {
    enabled: true,
    householdKey: 'LINIS-2345-6789-ABCD-EFGH',
    deviceId: 'dev_test',
    lastSyncedAt: new Date().toISOString(),
    status: 'synced',
    lastError: null,
  };

  const parsed = parseBackup(sample);
  assert.equal(parsed.chores[0].scheduleMode, 'weekdays');
  assert.deepEqual(parsed.chores[0].weekdays, [2, 5]);
  assert.equal(parsed.chores[0].substeps[0].text, 'Tie bag');
  assert.equal(parsed.sync.enabled, true);
});
