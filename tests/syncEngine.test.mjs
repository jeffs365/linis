import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HOUSEHOLD_KEY_REGEX,
  generateHouseholdKey,
  mergeHouseholdData,
  normalizeHouseholdKey,
} from '../src/syncEngine.ts';

test('generateHouseholdKey creates valid high-entropy keys and normalizeHouseholdKey cleans input', () => {
  const key = generateHouseholdKey();
  assert.match(key, HOUSEHOLD_KEY_REGEX);

  const withoutDashes = key.replaceAll('-', '').toLowerCase();
  assert.equal(normalizeHouseholdKey(withoutDashes), key);
  assert.equal(normalizeHouseholdKey(`  ${key}  `), key);
  assert.equal(normalizeHouseholdKey('1234'), null);
  assert.equal(normalizeHouseholdKey('LINIS-0000-1111-OOOO-IIII'), null);
});

test('mergeHouseholdData merges concurrent offline edits per item without losing either side', () => {
  const baseTime = '2026-12-28T08:00:00.000Z';
  const laterTime = '2026-12-28T09:00:00.000Z';

  const baseRoom = {
    id: 'r1',
    name: 'Kitchen',
    icon: 'kitchen',
    sortOrder: 0,
    createdAt: baseTime,
    updatedAt: baseTime,
  };

  const choreA = {
    id: 'c1',
    roomId: 'r1',
    title: 'Dishes',
    estimatedMinutes: 10,
    frequencyDays: 1,
    effort: 1,
    assignedMemberId: 'm1',
    reminderEnabled: true,
    lastDoneAt: null,
    snoozedUntil: null,
    createdAt: baseTime,
    updatedAt: baseTime,
  };

  const choreB = {
    id: 'c2',
    roomId: 'r1',
    title: 'Vacuum',
    estimatedMinutes: 15,
    frequencyDays: 4,
    effort: 2,
    assignedMemberId: 'm2',
    reminderEnabled: true,
    lastDoneAt: null,
    snoozedUntil: null,
    createdAt: baseTime,
    updatedAt: baseTime,
  };

  const deviceA = {
    version: 1,
    rooms: [baseRoom],
    chores: [
      { ...choreA, lastDoneAt: laterTime, updatedAt: laterTime },
      choreB,
    ],
    members: [{ id: 'm1', name: 'Jeff', role: 'You', color: '#0F8A78', updatedAt: baseTime }],
    logs: [
      {
        id: 'log_a',
        choreId: 'c1',
        roomId: 'r1',
        choreTitle: 'Dishes',
        memberId: 'm1',
        estimatedMinutes: 10,
        effort: 1,
        completedAt: laterTime,
        kind: 'done',
      },
    ],
    dailyCleanlinessHistory: { '2026-12-28': 70 },
  };

  const deviceB = {
    version: 1,
    rooms: [baseRoom],
    chores: [
      choreA,
      { ...choreB, lastDoneAt: laterTime, updatedAt: laterTime },
    ],
    members: [
      { id: 'm1', name: 'Jeff', role: 'You', color: '#0F8A78', updatedAt: baseTime },
      { id: 'm2', name: 'Maria', role: 'Partner', color: '#E07A3F', updatedAt: laterTime },
    ],
    logs: [
      {
        id: 'log_b',
        choreId: 'c2',
        roomId: 'r1',
        choreTitle: 'Vacuum',
        memberId: 'm2',
        estimatedMinutes: 15,
        effort: 2,
        completedAt: laterTime,
        kind: 'done',
      },
    ],
    dailyCleanlinessHistory: { '2026-12-28': 85 },
  };

  const merged = mergeHouseholdData(deviceA, deviceB);
  const c1 = merged.chores.find((c) => c.id === 'c1');
  const c2 = merged.chores.find((c) => c.id === 'c2');
  assert.equal(c1.lastDoneAt, laterTime);
  assert.equal(c2.lastDoneAt, laterTime);
  assert.equal(merged.members.length, 2);
  assert.equal(merged.logs.length, 2);
  assert.equal(merged.dailyCleanlinessHistory['2026-12-28'], 85);
});

test('mergeHouseholdData propagates deletedAt tombstones and never resurrects older items', () => {
  const created = '2026-12-28T08:00:00.000Z';
  const deleted = '2026-12-28T10:00:00.000Z';

  const local = {
    version: 1,
    rooms: [
      {
        id: 'r1',
        name: 'Balcony',
        icon: 'outdoor',
        sortOrder: 0,
        createdAt: created,
        updatedAt: created,
      },
    ],
    chores: [],
    members: [],
    logs: [],
    dailyCleanlinessHistory: {},
  };

  const remote = {
    version: 1,
    rooms: [
      {
        id: 'r1',
        name: 'Balcony',
        icon: 'outdoor',
        sortOrder: 0,
        createdAt: created,
        updatedAt: deleted,
        deletedAt: deleted,
      },
    ],
    chores: [],
    members: [],
    logs: [],
    dailyCleanlinessHistory: {},
  };

  const merged = mergeHouseholdData(local, remote);
  assert.equal(merged.rooms[0].deletedAt, deleted);

  // Reversing order yields the same tombstone result
  const mergedReverse = mergeHouseholdData(remote, local);
  assert.equal(mergedReverse.rooms[0].deletedAt, deleted);
});
