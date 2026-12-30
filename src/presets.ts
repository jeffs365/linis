import {
  DEFAULT_SETTINGS,
  type Chore,
  type CompletionLog,
  type EffortLevel,
  type HomePresetId,
  type LinisState,
  type Member,
  type Room,
  type RoomIconId,
} from './types.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

interface PresetChoreSpec {
  title: string;
  estimatedMinutes: number;
  frequencyDays: number;
  effort: EffortLevel;
  daysAgo?: number;
  rotateAssignment?: boolean;
}

interface PresetRoomSpec {
  name: string;
  icon: RoomIconId;
  chores: PresetChoreSpec[];
}

export interface HomePreset {
  id: HomePresetId;
  label: string;
  shortLabel: string;
  description: string;
  rooms: PresetRoomSpec[];
}

export const HOME_PRESETS: HomePreset[] = [
  {
    id: 'studio',
    label: 'Studio',
    shortLabel: 'Studio',
    description: 'Compact 3-zone setup for fast daily upkeep.',
    rooms: [
      {
        name: 'Kitchenette',
        icon: 'kitchen',
        chores: [
          { title: 'Wipe counters & sink', estimatedMinutes: 5, frequencyDays: 1, effort: 1, daysAgo: 0.9 },
          { title: 'Take out trash', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1.9, rotateAssignment: true },
          { title: 'Wipe stove & microwave', estimatedMinutes: 10, frequencyDays: 7, effort: 2, daysAgo: 4 },
        ],
      },
      {
        name: 'Main Room',
        icon: 'living',
        chores: [
          { title: 'Sweep or vacuum floor', estimatedMinutes: 10, frequencyDays: 4, effort: 2, daysAgo: 3.6 },
          { title: 'Change bedsheets', estimatedMinutes: 10, frequencyDays: 14, effort: 2, daysAgo: 5 },
          { title: 'Quick desk & clutter tidy', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1.2 },
        ],
      },
      {
        name: 'Bathroom',
        icon: 'bath',
        chores: [
          { title: 'Clean bathroom mirror', estimatedMinutes: 3, frequencyDays: 5, effort: 1, daysAgo: 4.5 },
          { title: 'Scrub toilet & sink', estimatedMinutes: 10, frequencyDays: 7, effort: 2, daysAgo: 5.5 },
        ],
      },
    ],
  },
  {
    id: '1br',
    label: '1-Bedroom',
    shortLabel: '1BR',
    description: 'Balanced 4-room routine for singles or couples.',
    rooms: [
      {
        name: 'Kitchen',
        icon: 'kitchen',
        chores: [
          { title: 'Wipe kitchen counters', estimatedMinutes: 5, frequencyDays: 1, effort: 1, daysAgo: 0.8 },
          { title: 'Wash dishes & dry sink', estimatedMinutes: 10, frequencyDays: 1, effort: 1, daysAgo: 0.5 },
          { title: 'Take out trash & recycling', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1.9, rotateAssignment: true },
          { title: 'Deep clean stove', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 8 },
        ],
      },
      {
        name: 'Living Room',
        icon: 'living',
        chores: [
          { title: 'Vacuum living room', estimatedMinutes: 10, frequencyDays: 4, effort: 2, daysAgo: 3.8 },
          { title: 'Dust TV console & shelves', estimatedMinutes: 10, frequencyDays: 7, effort: 1, daysAgo: 4 },
          { title: 'Straighten sofa & cushions', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1 },
        ],
      },
      {
        name: 'Bathroom',
        icon: 'bath',
        chores: [
          { title: 'Clean bathroom mirror', estimatedMinutes: 3, frequencyDays: 5, effort: 1, daysAgo: 4.8 },
          { title: 'Scrub toilet & basin', estimatedMinutes: 10, frequencyDays: 7, effort: 2, daysAgo: 5.2 },
          { title: 'Swap hand towels', estimatedMinutes: 3, frequencyDays: 4, effort: 1, daysAgo: 2 },
        ],
      },
      {
        name: 'Bedroom',
        icon: 'bedroom',
        chores: [
          { title: 'Make bed & quick tidy', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1 },
          { title: 'Change bedsheets', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 6 },
          { title: 'Sweep under bed & corners', estimatedMinutes: 10, frequencyDays: 7, effort: 2, daysAgo: 3 },
        ],
      },
    ],
  },
  {
    id: 'condo',
    label: 'Condo',
    shortLabel: 'Condo',
    description: 'Includes balcony & laundry care for condo living.',
    rooms: [
      {
        name: 'Kitchen',
        icon: 'kitchen',
        chores: [
          { title: 'Wipe kitchen counters', estimatedMinutes: 5, frequencyDays: 1, effort: 1, daysAgo: 0.7 },
          { title: 'Take out trash & recycling', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1.8, rotateAssignment: true },
          { title: 'Wipe range hood & stove', estimatedMinutes: 12, frequencyDays: 10, effort: 2, daysAgo: 5 },
          { title: 'Check fridge & toss expired items', estimatedMinutes: 10, frequencyDays: 14, effort: 2, daysAgo: 7 },
        ],
      },
      {
        name: 'Living & Dining',
        icon: 'living',
        chores: [
          { title: 'Vacuum & mop floor', estimatedMinutes: 15, frequencyDays: 4, effort: 2, daysAgo: 3.4 },
          { title: 'Wipe dining table & chairs', estimatedMinutes: 5, frequencyDays: 1, effort: 1, daysAgo: 0.4 },
          { title: 'Dust shelves & aircon vents', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 6 },
        ],
      },
      {
        name: 'Bathroom',
        icon: 'bath',
        chores: [
          { title: 'Clean mirror & glass door', estimatedMinutes: 5, frequencyDays: 5, effort: 1, daysAgo: 3.9 },
          { title: 'Scrub toilet & shower floor', estimatedMinutes: 12, frequencyDays: 7, effort: 2, daysAgo: 5.5 },
        ],
      },
      {
        name: 'Bedroom',
        icon: 'bedroom',
        chores: [
          { title: 'Change bedsheets & pillowcases', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 4 },
          { title: 'Tidy nightstand & floor', estimatedMinutes: 5, frequencyDays: 3, effort: 1, daysAgo: 1 },
        ],
      },
      {
        name: 'Laundry & Balcony',
        icon: 'laundry',
        chores: [
          { title: 'Run & fold laundry', estimatedMinutes: 20, frequencyDays: 4, effort: 2, daysAgo: 2.5 },
          { title: 'Sweep balcony floor', estimatedMinutes: 8, frequencyDays: 7, effort: 1, daysAgo: 4 },
        ],
      },
    ],
  },
  {
    id: 'family',
    label: 'Family Home',
    shortLabel: 'Family',
    description: 'Kitchen, living, bath & bedroom with shared turns.',
    rooms: [
      {
        name: 'Kitchen',
        icon: 'kitchen',
        chores: [
          { title: 'Wipe kitchen counters', estimatedMinutes: 5, frequencyDays: 1, effort: 1, daysAgo: 0.03 },
          { title: 'Take out trash & recycling', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 2.1, rotateAssignment: true },
          { title: 'Sweep kitchen floor', estimatedMinutes: 7, frequencyDays: 3, effort: 1, daysAgo: 1.4 },
          { title: 'Clear sink & dish rack', estimatedMinutes: 8, frequencyDays: 2, effort: 1, daysAgo: 1.1 },
          { title: 'Deep clean stove', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 4 },
          { title: 'Wipe fridge doors & handles', estimatedMinutes: 5, frequencyDays: 7, effort: 1, daysAgo: 2 },
        ],
      },
      {
        name: 'Living Room',
        icon: 'living',
        chores: [
          { title: 'Vacuum living room', estimatedMinutes: 10, frequencyDays: 4, effort: 2, daysAgo: 3.1 },
          { title: 'Tidy cushions & coffee table', estimatedMinutes: 5, frequencyDays: 3, effort: 1, daysAgo: 1.2 },
          { title: 'Dust shelves & TV stand', estimatedMinutes: 10, frequencyDays: 7, effort: 1, daysAgo: 3 },
          { title: 'Mop high-traffic path', estimatedMinutes: 15, frequencyDays: 7, effort: 2, daysAgo: 2 },
        ],
      },
      {
        name: 'Bathroom',
        icon: 'bath',
        chores: [
          { title: 'Clean bathroom mirror', estimatedMinutes: 3, frequencyDays: 5, effort: 1, daysAgo: 4.8 },
          { title: 'Scrub toilet & sink', estimatedMinutes: 12, frequencyDays: 5, effort: 2, daysAgo: 4.0 },
          { title: 'Replace bath towels', estimatedMinutes: 5, frequencyDays: 4, effort: 1, daysAgo: 1.5 },
          { title: 'Scrub shower tiles', estimatedMinutes: 15, frequencyDays: 14, effort: 3, daysAgo: 6 },
          { title: 'Empty bathroom bin', estimatedMinutes: 2, frequencyDays: 4, effort: 1, daysAgo: 1.2 },
        ],
      },
      {
        name: 'Master Bedroom',
        icon: 'bedroom',
        chores: [
          { title: 'Make bed & air room', estimatedMinutes: 5, frequencyDays: 2, effort: 1, daysAgo: 1.05 },
          { title: 'Change bedsheets', estimatedMinutes: 15, frequencyDays: 14, effort: 2, daysAgo: 2.5 },
          { title: 'Dust nightstands & lamp', estimatedMinutes: 5, frequencyDays: 7, effort: 1, daysAgo: 1.3 },
        ],
      },
    ],
  },
];

function localDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function buildPresetRoomsAndChores(
  presetId: HomePresetId,
  members: Member[],
  nowMs = Date.now()
): { rooms: Room[]; chores: Chore[] } {
  const preset = HOME_PRESETS.find((p) => p.id === presetId) ?? HOME_PRESETS[3];
  const rooms: Room[] = [];
  const chores: Chore[] = [];
  const memberIds = members.map((m) => m.id);
  let assignCursor = 0;

  preset.rooms.forEach((roomSpec, rIdx) => {
    const roomId = `room_${presetId}_${rIdx + 1}`;
    rooms.push({
      id: roomId,
      name: roomSpec.name,
      icon: roomSpec.icon,
      sortOrder: rIdx,
      createdAt: new Date(nowMs - 30 * DAY_MS).toISOString(),
    });

    roomSpec.chores.forEach((choreSpec, cIdx) => {
      const daysAgo = choreSpec.daysAgo ?? 0.2;
      const lastDoneMs = nowMs - daysAgo * DAY_MS;
      const assignedMemberId =
        memberIds.length > 0 ? memberIds[assignCursor % memberIds.length] : null;
      assignCursor += 1;

      chores.push({
        id: `chore_${presetId}_${rIdx + 1}_${cIdx + 1}`,
        roomId,
        title: choreSpec.title,
        estimatedMinutes: choreSpec.estimatedMinutes,
        frequencyDays: choreSpec.frequencyDays,
        effort: choreSpec.effort,
        assignedMemberId,
        rotateAssignment: Boolean(choreSpec.rotateAssignment),
        reminderEnabled: true,
        lastDoneAt: new Date(lastDoneMs).toISOString(),
        lastCompletedAt: null,
        snoozedUntil: null,
        createdAt: new Date(nowMs - 30 * DAY_MS).toISOString(),
      });
    });
  });

  return { rooms, chores };
}

export function createStarterState(userName = 'Jeff', nowMs = Date.now()): LinisState {
  const members: Member[] = [
    { id: 'mem_jeff', name: userName || 'Jeff', role: 'You', color: '#0F8A78', isSelf: true },
    { id: 'mem_maria', name: 'Maria', role: 'Partner', color: '#E07A3F' },
    { id: 'mem_lucas', name: 'Lucas', role: 'Roommate', color: '#4F7CAC' },
  ];

  const { rooms, chores } = buildPresetRoomsAndChores('family', members, nowMs);

  // Align starter chores cleanly so Screen 01 looks lively and realistic right out of the box
  const counterChore = chores.find((c) => c.title === 'Wipe kitchen counters');
  if (counterChore) {
    counterChore.lastDoneAt = new Date(nowMs - 45 * 60 * 1000).toISOString();
  }
  const trashChore = chores.find((c) => c.title === 'Take out trash & recycling');
  if (trashChore) {
    trashChore.assignedMemberId = 'mem_lucas';
  }

  // Seed 28-day realistic history matching the Household fairness percentages (~42% / 45% / 13%)
  // Total = 24 recent logs (10 Jeff, 11 Maria, 3 Lucas) + one done today so Today shows 1 of 4 completed
  const logs: CompletionLog[] = [];
  const logPlan: { memberId: string; chore: Chore; daysAgo: number; hourOffset?: number }[] = [];

  const memberQuota = [
    ...Array(10).fill('mem_jeff'),
    ...Array(11).fill('mem_maria'),
    ...Array(3).fill('mem_lucas'),
  ] as string[];

  memberQuota.forEach((memberId, idx) => {
    const chore = chores[idx % chores.length];
    const daysAgo = Math.max(0, Math.min(27, Math.floor((idx * 27) / memberQuota.length)));
    logPlan.push({ memberId, chore, daysAgo, hourOffset: idx % 5 });
  });

  logPlan.forEach((entry, idx) => {
    const completedMs =
      entry.daysAgo === 0 && entry.memberId === 'mem_jeff'
        ? nowMs - 45 * 60 * 1000
        : nowMs - entry.daysAgo * DAY_MS - (entry.hourOffset ?? 1) * HOUR_MS;
    logs.push({
      id: `log_seed_${idx + 1}`,
      choreId: entry.chore.id,
      roomId: entry.chore.roomId,
      choreTitle: entry.chore.title,
      memberId: entry.memberId,
      estimatedMinutes: entry.chore.estimatedMinutes,
      effort: entry.chore.effort,
      completedAt: new Date(completedMs).toISOString(),
      kind: 'done',
    });
  });

  // Ensure the counter chore completed today is logged once with today's timestamp
  if (counterChore) {
    logs[0] = {
      id: 'log_seed_today',
      choreId: counterChore.id,
      roomId: counterChore.roomId,
      choreTitle: counterChore.title,
      memberId: 'mem_jeff',
      estimatedMinutes: counterChore.estimatedMinutes,
      effort: counterChore.effort,
      completedAt: new Date(nowMs - 45 * 60 * 1000).toISOString(),
      kind: 'done',
    };
  }

  // Smooth 7-day cleanliness history snapshot
  const trendValues = [64, 68, 75, 84, 80, 77, 83];
  const dailyCleanlinessHistory: Record<string, number> = {};
  for (let i = 0; i < 7; i++) {
    const dayKey = localDayKey(nowMs - (6 - i) * DAY_MS);
    dailyCleanlinessHistory[dayKey] = trendValues[i];
  }

  return {
    version: 1,
    rooms,
    chores,
    members,
    logs,
    dailyCleanlinessHistory,
    settings: {
      ...DEFAULT_SETTINGS,
      userName: userName || 'Jeff',
      homePresetApplied: 'family',
    },
  };
}

export function applyHomePreset(
  presetId: HomePresetId,
  currentState: LinisState,
  replaceExisting: boolean,
  nowMs = Date.now()
): LinisState {
  const { rooms: presetRooms, chores: presetChores } = buildPresetRoomsAndChores(
    presetId,
    currentState.members.filter((member) => !member.deletedAt),
    nowMs
  );

  const now = new Date(nowMs).toISOString();
  const startOrder = replaceExisting ? 0 : currentState.rooms.filter((room) => !room.deletedAt).length;
  const roomIds = new Map(presetRooms.map((room) => [room.id, makeId('room')]));
  const archive = <T extends Room | Chore>(items: T[]) => items.map((item) =>
    replaceExisting && !item.deletedAt ? { ...item, deletedAt: now, updatedAt: now } : item
  );

  return {
    ...currentState,
    rooms: [
      ...archive(currentState.rooms),
      ...presetRooms.map((room, index) => ({
        ...room, id: roomIds.get(room.id)!, sortOrder: startOrder + index, updatedAt: now,
      })),
    ],
    chores: [
      ...archive(currentState.chores),
      ...presetChores.map((chore) => ({
        ...chore, id: makeId('chore'), roomId: roomIds.get(chore.roomId)!, updatedAt: now,
      })),
    ],
    settings: {
      ...currentState.settings,
      homePresetApplied: presetId,
    },
  };
}

export function createOnboardedState(params: {
  userName: string;
  presetId: HomePresetId | 'blank';
  extraMembers: { name: string; role: string }[];
  energyMode: LinisState['settings']['energyMode'];
  nowMs?: number;
}): LinisState {
  const nowMs = params.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const palette = ['#0F8A78', '#E07A3F', '#4F7CAC', '#A65E7E', '#7D8A38', '#6E63B5'];

  const members: Member[] = [
    {
      id: makeId('mem'),
      name: params.userName.trim() || 'You',
      role: 'You',
      color: palette[0],
      isSelf: true,
      updatedAt: nowIso,
    },
    ...params.extraMembers
      .map((m) => ({ name: m.name.trim(), role: m.role.trim() || 'Household' }))
      .filter((m) => m.name.length > 0)
      .map((m, idx) => ({
        id: makeId('mem'),
        name: m.name,
        role: m.role,
        color: palette[(idx + 1) % palette.length],
        updatedAt: nowIso,
      })),
  ];

  const { rooms, chores } =
    params.presetId === 'blank'
      ? { rooms: [], chores: [] }
      : buildPresetRoomsAndChores(params.presetId, members, nowMs);

  return {
    version: 1,
    rooms: rooms.map((r) => ({ ...r, updatedAt: nowIso })),
    chores: chores.map((c) => ({ ...c, updatedAt: nowIso })),
    members,
    logs: [],
    dailyCleanlinessHistory: {},
    settings: {
      ...DEFAULT_SETTINGS,
      userName: params.userName.trim() || 'You',
      energyMode: params.energyMode,
      homePresetApplied: params.presetId === 'blank' ? null : params.presetId,
      onboardingCompleted: true,
      timerSoundEnabled: true,
    },
  };
}
