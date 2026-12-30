export type EnergyMode = 'low' | 'normal' | 'deep';
export type EffortLevel = 1 | 2 | 3;
export type ScheduleMode = 'interval' | 'weekdays';
export type RoomIconId =
  | 'kitchen'
  | 'living'
  | 'bath'
  | 'bedroom'
  | 'laundry'
  | 'office'
  | 'outdoor'
  | 'other';

export interface ChoreSubstep {
  id: string;
  text: string;
  done?: boolean;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  color: string;
  isSelf?: boolean;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface Room {
  id: string;
  name: string;
  icon: RoomIconId;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface Chore {
  id: string;
  roomId: string;
  title: string;
  estimatedMinutes: number;
  frequencyDays: number;
  scheduleMode?: ScheduleMode;
  weekdays?: number[];
  notes?: string;
  substeps?: ChoreSubstep[];
  effort: EffortLevel;
  assignedMemberId: string | null;
  rotateAssignment?: boolean;
  reminderEnabled: boolean;
  lastDoneAt: string | null;
  lastCompletedAt?: string | null;
  snoozedUntil: string | null;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface CompletionLog {
  id: string;
  choreId: string;
  roomId: string;
  choreTitle: string;
  memberId: string | null;
  estimatedMinutes: number;
  effort: EffortLevel;
  completedAt: string;
  kind: 'done' | 'quick_room';
  dayKey?: string;
  reversedAt?: string;
  previous?: Pick<Chore, 'lastDoneAt' | 'lastCompletedAt' | 'snoozedUntil' | 'assignedMemberId' | 'substeps'>;
}

export interface HouseholdSyncState {
  enabled: boolean;
  householdKey: string | null;
  deviceId: string;
  lastSyncedAt: string | null;
  status: 'off' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastError: string | null;
}

export interface SyncPayload {
  version: 1;
  rooms: Room[];
  chores: Chore[];
  members: Member[];
  logs: CompletionLog[];
  dailyCleanlinessHistory: Record<string, number>;
}

export interface LinisSettings {
  userName: string;
  theme: 'system' | 'light' | 'dark';
  largeText: boolean;
  energyMode: EnergyMode;
  vacationPausedAt: string | null;
  dailyReminderEnabled: boolean;
  dailyReminderHour: number;
  dailyReminderMinute: number;
  homePresetApplied: string | null;
  onboardingCompleted: boolean;
  timerSoundEnabled: boolean;
}

export interface LinisState {
  version: 1;
  rooms: Room[];
  chores: Chore[];
  members: Member[];
  logs: CompletionLog[];
  dailyCleanlinessHistory: Record<string, number>;
  settings: LinisSettings;
  sync?: HouseholdSyncState;
}

export const DEFAULT_SETTINGS: LinisSettings = {
  userName: 'Jeff',
  theme: 'light',
  largeText: false,
  energyMode: 'normal',
  vacationPausedAt: null,
  dailyReminderEnabled: false,
  dailyReminderHour: 9,
  dailyReminderMinute: 0,
  homePresetApplied: 'family',
  onboardingCompleted: true,
  timerSoundEnabled: true,
};

export const WEEKDAY_LABELS = [
  { day: 0, short: 'S', label: 'Sun', full: 'Sunday' },
  { day: 1, short: 'M', label: 'Mon', full: 'Monday' },
  { day: 2, short: 'T', label: 'Tue', full: 'Tuesday' },
  { day: 3, short: 'W', label: 'Wed', full: 'Wednesday' },
  { day: 4, short: 'T', label: 'Thu', full: 'Thursday' },
  { day: 5, short: 'F', label: 'Fri', full: 'Friday' },
  { day: 6, short: 'S', label: 'Sat', full: 'Saturday' },
];

export function formatWeekdaysShort(weekdays?: number[]): string {
  if (!weekdays || weekdays.length === 0) return 'Weekly';
  const sorted = [...new Set(weekdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b);
  if (sorted.length === 7) return 'Every day';
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) return 'Weekdays';
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) return 'Weekends';
  return sorted
    .map((d) => WEEKDAY_LABELS[d]?.label ?? '')
    .filter(Boolean)
    .join(' & ');
}

export const ENERGY_CONFIG: Record<
  EnergyMode,
  { label: string; shortLabel: string; budgetMinutes: number; maxTasks: number; hint: string }
> = {
  low: {
    label: 'Low (10m)',
    shortLabel: '10m',
    budgetMinutes: 10,
    maxTasks: 3,
    hint: 'Gentle minimum to keep things fresh.',
  },
  normal: {
    label: 'Normal (25m)',
    shortLabel: '25m',
    budgetMinutes: 25,
    maxTasks: 5,
    hint: 'Balanced daily rhythm.',
  },
  deep: {
    label: 'Deep (1h)',
    shortLabel: '1h',
    budgetMinutes: 60,
    maxTasks: 8,
    hint: 'Extra time for a fuller reset.',
  },
};

export const FREQUENCY_OPTIONS: { value: string; days: number; label: string; description: string }[] = [
  { value: '1', days: 1, label: 'Daily (1 day)', description: 'Quick daily upkeep' },
  { value: '2', days: 2, label: 'Every 2 days', description: 'Trash, surfaces & light tidy' },
  { value: '3', days: 3, label: 'Every 3 days', description: 'Twice a week rhythm' },
  { value: '4', days: 4, label: 'Every 4 days', description: 'Vacuum & high-traffic spots' },
  { value: '5', days: 5, label: 'Every 5 days', description: 'Mirrors & light wipe-downs' },
  { value: '7', days: 7, label: 'Weekly (7 days)', description: 'Standard weekly chore' },
  { value: '14', days: 14, label: 'Every 2 weeks (14 days)', description: 'Sheets, stove & deeper cleans' },
  { value: '30', days: 30, label: 'Monthly (30 days)', description: 'Filters, fridge & deep care' },
  { value: '90', days: 90, label: 'Quarterly (90 days)', description: 'Seasonal refresh' },
];

export const ROOM_ICON_OPTIONS: { value: RoomIconId; label: string }[] = [
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'living', label: 'Living Room' },
  { value: 'bath', label: 'Bathroom' },
  { value: 'bedroom', label: 'Bedroom' },
  { value: 'laundry', label: 'Laundry' },
  { value: 'office', label: 'Work / Study' },
  { value: 'outdoor', label: 'Balcony / Yard' },
  { value: 'other', label: 'Other Room' },
];

export const EFFORT_LABELS: Record<EffortLevel, string> = {
  1: 'Easy',
  2: 'Medium',
  3: 'Heavy',
};

export const MEMBER_COLORS = [
  '#0F8A78',
  '#E07A3F',
  '#4F7CAC',
  '#A65E7E',
  '#7D8A38',
  '#6E63B5',
];

export type HomePresetId = 'studio' | '1br' | 'condo' | 'family';
