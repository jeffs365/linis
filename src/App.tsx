import React from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  BarChart3,
  CalendarCheck,
  Check,
  Cloud,
  LayoutGrid,
  PauseCircle,
  Plus,
  RefreshCw,
  Settings,
  Undo2,
  Users,
} from 'lucide-react';
import { AppFrame, BottomNav, Button, dismissTopDialog, type BottomNavItem } from '@jeffs/ui';
import { successHaptic, tapHaptic, warningHaptic } from '@jeffs/core';
import {
  applyForgiveOverdue,
  applySnoozeOverdue,
  autoBalanceAssignments,
  buildDailyPlan,
  computeOverallCleanliness,
  getLocalDayKey,
  resumeFromVacation,
} from './choreEngine';
import { activeCompletionLogs, completeChores, undoChoreCompletion, undoHouseholdChange, withCompletionDates } from './completions';
import { ChoreEditorSheet, type ChoreDraft } from './components/ChoreEditorSheet';
import { HouseholdView } from './components/HouseholdView';
import { LinisLogo } from './components/LinisLogo';
import { OnboardingFlow } from './components/OnboardingFlow';
import { RecoverySheet } from './components/RecoverySheet';
import { RoomsView } from './components/RoomsView';
import { SettingsSheet } from './components/SettingsSheet';
import { Sheet } from './components/Sheet';
import { StatsView } from './components/StatsView';
import { TodayView } from './components/TodayView';
import { buildChoresCsv, exportFile, parseBackup } from './data';
import { syncLinisNotifications, type ReminderStatus } from './notifications';
import { applyOtaUpdate, checkForOtaUpdate, initOtaUpdater } from './ota';
import { applyHomePreset, createOnboardedState, makeId } from './presets';
import { playGentleChime } from './sound';
import {
  clearRecoveryCopy, createEmptyState, loadLinisState, loadRecoveryCopy, saveLinisState, saveRecoveryCopy,
} from './storage';
import {
  deleteCloudHousehold,
  pullHousehold,
  pushAndMergeHousehold,
  SyncError,
  type SyncResponse,
} from './syncClient';
import {
  applySyncPayload,
  computeSyncFingerprint,
  createDefaultSyncState,
  extractSyncPayload,
  generateHouseholdKey,
  mergeHouseholdData,
  normalizeHouseholdKey,
} from './syncEngine';
import type {
  Chore,
  EnergyMode,
  HomePresetId,
  HouseholdSyncState,
  LinisSettings,
  LinisState,
  RoomIconId,
} from './types';

type TabId = 'today' | 'rooms' | 'household' | 'stats';

interface SnackbarState {
  message: string;
  undo?: (current: LinisState) => LinisState;
}

interface ActiveTimer {
  choreId: string;
  choreTitle: string;
  remainingSec: number;
  totalSec: number;
  endsAt: number;
}

function readJoinKeyFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('join');
    return raw ? normalizeHouseholdKey(raw) : null;
  } catch {
    return null;
  }
}

function clearJoinParamFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('join')) {
      url.searchParams.delete('join');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore
  }
}

export function App() {
  const [state, setState] = React.useState<LinisState | null>(null);
  const [activeTab, setActiveTab] = React.useState<TabId>('today');
  const [addRoomOpen, setAddRoomOpen] = React.useState(false);
  const [setupPreview, setSetupPreview] = React.useState(false);
  const [restorePreview, setRestorePreview] = React.useState<LinisState | null>(null);
  const [recoveryCopy, setRecoveryCopy] = React.useState<LinisState | null>(null);
  const [replacing, setReplacing] = React.useState(false);
  const [replacementError, setReplacementError] = React.useState('');
  const [joinPreview, setJoinPreview] = React.useState<{ key: string; response: SyncResponse } | null>(null);
  const [joinMemberId, setJoinMemberId] = React.useState('');
  const [joinName, setJoinName] = React.useState('');
  const [reminderStatus, setReminderStatus] = React.useState<ReminderStatus>('checking');
  const [reminderRevision, refreshReminders] = React.useReducer((revision: number) => revision + 1, 0);
  const [choreEditorOpen, setChoreEditorOpen] = React.useState(false);
  const [editingChore, setEditingChore] = React.useState<Chore | null>(null);
  const [defaultRoomId, setDefaultRoomId] = React.useState<string | null>(null);
  const [recoveryOpen, setRecoveryOpen] = React.useState(false);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [snackbar, setSnackbar] = React.useState<SnackbarState | null>(null);
  const [activeTimer, setActiveTimer] = React.useState<ActiveTimer | null>(null);
  const [otaUpdateReady, setOtaUpdateReady] = React.useState(false);
  const [pendingJoinKey, setPendingJoinKey] = React.useState<string | null>(() =>
    readJoinKeyFromUrl()
  );

  const mainRef = React.useRef<HTMLElement | null>(null);
  const snackbarTimerRef = React.useRef<number | null>(null);
  const backActionRef = React.useRef<() => void>(() => {});
  const stateRef = React.useRef<LinisState | null>(null);
  const syncInFlightRef = React.useRef<symbol | null>(null);
  const syncGeneration = React.useRef(0);
  const pushDebounceRef = React.useRef<number | null>(null);
  const lastSyncedFingerprintRef = React.useRef<string>('');
  const chimePlayedForRef = React.useRef<number | null>(null);

  stateRef.current = state;

  const showSnackbar = React.useCallback((message: string, undo?: SnackbarState['undo']) => {
    if (snackbarTimerRef.current) window.clearTimeout(snackbarTimerRef.current);
    setSnackbar({ message, undo });
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbar(null);
    }, 4200);
  }, []);

  const performSyncPushMerge = React.useCallback(
    async (explicitState?: LinisState, explicitKey?: string, silent = true): Promise<boolean> => {
      const target = explicitState ?? stateRef.current;
      const key = explicitKey ?? target?.sync?.householdKey;
      if (!target || !key || syncInFlightRef.current) return false;
      const request = Symbol();
      const generation = syncGeneration.current;
      const connecting = !target.sync?.enabled;
      syncInFlightRef.current = request;
      if (!connecting) {
        setState((prev) => prev?.sync?.householdKey === key
          ? { ...prev, sync: { ...prev.sync, status: 'syncing', lastError: null } }
          : prev);
      }
      try {
        const res = await pushAndMergeHousehold(target, key);
        if (generation !== syncGeneration.current) return false;
        lastSyncedFingerprintRef.current = computeSyncFingerprint(res.payload);
        setState((prev) => {
          if (!prev || generation !== syncGeneration.current) return prev;
          const combined = mergeHouseholdData(res.payload, extractSyncPayload(prev));
          const merged = applySyncPayload(prev, combined);
          return {
            ...merged,
            sync: {
              ...(prev.sync ?? createDefaultSyncState()),
              enabled: true,
              householdKey: key,
              lastSyncedAt: res.updatedAt,
              status: 'synced',
              lastError: null,
            },
          };
        });
        if (!silent) showSnackbar('Household synced!');
        return true;
      } catch (error) {
        if (generation !== syncGeneration.current) return false;
        const isOffline = !navigator.onLine;
        const message = error instanceof SyncError ? error.message
          : isOffline ? 'Offline. Changes are saved on this device.'
          : 'Could not reach Live Sync. Try again when online.';
        const revoked = error instanceof SyncError && error.status === 410;
        if (!connecting) {
          setState((prev) => prev?.sync?.householdKey === key
            ? {
                ...prev,
                sync: revoked
                  ? { ...createDefaultSyncState(prev.sync.deviceId), lastError: message }
                  : { ...prev.sync, status: isOffline ? 'offline' : 'error', lastError: message },
              }
            : prev);
        }
        if (!silent || revoked) showSnackbar(message);
        return false;
      } finally {
        if (syncInFlightRef.current === request) syncInFlightRef.current = null;
      }
    },
    [showSnackbar]
  );

  const invalidateSync = () => {
    syncGeneration.current++;
    syncInFlightRef.current = null;
    lastSyncedFingerprintRef.current = '';
  };

  // Initial load, OTA check & initial sync pull
  React.useEffect(() => {
    let mounted = true;
    void (async () => {
      const loaded = await loadLinisState();
      if (!mounted) return;
      setState(loaded);
      void loadRecoveryCopy().then((copy) => { if (mounted) setRecoveryCopy(copy); });

      if (loaded.sync?.enabled && loaded.sync.householdKey) {
        void performSyncPushMerge(loaded, loaded.sync.householdKey, true);
      }

      await initOtaUpdater();
      const ota = await checkForOtaUpdate();
      if (mounted && ota.status === 'update_ready') {
        setOtaUpdateReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [performSyncPushMerge]);

  React.useEffect(() => {
    if (state) void saveLinisState(state);
  }, [state]);

  const settings = state?.settings;
  const rooms = state?.rooms;
  const chores = state?.chores;
  React.useEffect(() => {
    if (!settings || !rooms || !chores) return;
    let current = true;
    setReminderStatus(Capacitor.isNativePlatform() ? 'checking' : 'web');
    void syncLinisNotifications({ settings, rooms, chores }).then((status) => {
      if (current) setReminderStatus(status);
    });
    return () => { current = false; };
  }, [settings, rooms, chores, reminderRevision]);

  const handleReminderAction = async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      if (reminderStatus === 'exact') await LocalNotifications.changeExactNotificationSetting();
      else if ((await LocalNotifications.checkPermissions()).display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }
    } finally {
      refreshReminders();
    }
  };

  // Debounced background push whenever local data changes while sync is enabled
  React.useEffect(() => {
    if (!state?.sync?.enabled || !state.sync.householdKey ||
        ['syncing', 'error', 'offline'].includes(state.sync.status)) return;
    const fp = computeSyncFingerprint(extractSyncPayload(state));
    if (fp === lastSyncedFingerprintRef.current) return;

    if (pushDebounceRef.current) window.clearTimeout(pushDebounceRef.current);
    pushDebounceRef.current = window.setTimeout(() => {
      void performSyncPushMerge(stateRef.current ?? state, state.sync?.householdKey ?? undefined, true);
    }, 700);

    return () => {
      if (pushDebounceRef.current) window.clearTimeout(pushDebounceRef.current);
    };
  }, [state, performSyncPushMerge]);

  // Auto-sync on window focus, online recovery, and native app resume
  React.useEffect(() => {
    const triggerSync = () => {
      const curr = stateRef.current;
      if (curr?.sync?.enabled && curr.sync.householdKey) {
        void performSyncPushMerge(curr, curr.sync.householdKey, true);
      }
    };

    window.addEventListener('focus', triggerSync);
    window.addEventListener('online', triggerSync);

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) triggerSync();
    }, 30_000);

    let subRemove: (() => void) | null = null;
    let cancelled = false;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          triggerSync();
          refreshReminders();
        }
      }).then((sub) => {
        if (cancelled) {
          void sub.remove();
          return;
        }
        subRemove = () => {
          void sub.remove();
        };
      });
    }

    return () => {
      window.removeEventListener('focus', triggerSync);
      window.removeEventListener('online', triggerSync);
      window.clearInterval(poll);
      cancelled = true;
      if (subRemove) subRemove();
    };
  }, [performSyncPushMerge]);

  React.useEffect(() => {
    if (!settings) return;
    const { theme, largeText } = settings;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && system.matches);
      const root = document.documentElement;
      root.classList.toggle('dark', isDark);
      root.classList.toggle('linis-large-text', largeText);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0E1A17' : '#F6F5F0');
      try {
        localStorage.setItem('linis_theme_mode', theme);
        localStorage.setItem('linis_large_text', largeText ? '1' : '0');
      } catch {
        // Preferences remains the source of truth.
      }
      if (Capacitor.isNativePlatform()) {
        // A padded Android WebView sits between native, system-themed surfaces.
        const paddedAndroid = Capacitor.getPlatform() === 'android' &&
          !parseInt(getComputedStyle(root).getPropertyValue('--safe-area-inset-top'), 10);
        const darkBars = paddedAndroid ? system.matches : isDark;
        void SystemBars.setStyle({ style: darkBars ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
      }
    };
    apply();
    system.addEventListener('change', apply);
    window.addEventListener('resize', apply);
    return () => {
      system.removeEventListener('change', apply);
      window.removeEventListener('resize', apply);
    };
  }, [settings?.theme, settings?.largeText]);

  // Focus countdown timer + gentle chime
  React.useEffect(() => {
    if (!activeTimer) {
      chimePlayedForRef.current = null;
      return;
    }
    if (activeTimer.remainingSec <= 0) {
      if (chimePlayedForRef.current !== activeTimer.endsAt) {
        chimePlayedForRef.current = activeTimer.endsAt;
        void successHaptic();
        if (stateRef.current?.settings.timerSoundEnabled !== false) {
          playGentleChime();
        }
      }
      return;
    }
    const id = window.setInterval(() => {
      setActiveTimer((prev) => {
        if (!prev) return null;
        const remainingSec = Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000));
        return remainingSec === prev.remainingSec ? prev : { ...prev, remainingSec };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer?.endsAt, activeTimer?.remainingSec === 0]);

  backActionRef.current = () => {
    if (dismissTopDialog()) return;
    if (setupPreview) {
      setSetupPreview(false);
      return;
    }
    if (activeTab !== 'today') {
      setActiveTab('today');
      mainRef.current?.scrollTo({ top: 0 });
      return;
    }
    void CapApp.minimizeApp();
  };

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const back = CapApp.addListener('backButton', () => backActionRef.current());
    const notification = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      if (notification.extra?.app !== 'linis' || notification.extra.route !== 'today') return;
      setSettingsOpen(false);
      setRecoveryOpen(false);
      setChoreEditorOpen(false);
      setAddRoomOpen(false);
      setSetupPreview(false);
      setActiveTab('today');
      mainRef.current?.scrollTo({ top: 0 });
    });
    return () => {
      void back.then((sub) => sub.remove());
      void notification.then((sub) => sub.remove());
    };
  }, []);

  const recordToday = (next: LinisState): LinisState => {
    const paused = next.settings.vacationPausedAt;
    return {
      ...next,
      dailyCleanlinessHistory: {
        ...next.dailyCleanlinessHistory,
        [getLocalDayKey()]: computeOverallCleanliness(next.chores, Date.now(), paused ? Date.parse(paused) : null),
      },
    };
  };

  const handleUndo = () => {
    if (!snackbar?.undo) return;
    void warningHaptic();
    const undo = snackbar.undo;
    setState((current) => current && recordToday(undo(current)));
    setSnackbar(null);
  };

  const mutateState = (updater: (prev: LinisState) => LinisState, message?: string, withUndo = false) => {
    const previous = stateRef.current;
    if (!previous) return;
    const next = updater(previous);
    if (next === previous) return;
    setState(recordToday(next));
    if (message) {
      showSnackbar(message, withUndo ? (current) =>
        undoHouseholdChange(current, previous, next, new Date().toISOString()) : undefined);
    }
  };

  const rememberCurrentHome = async (current: LinisState) => {
    await saveRecoveryCopy(current);
    setRecoveryCopy(current);
  };

  const handleEnableLiveSync = async (): Promise<string | null> => {
    if (!state) return null;
    const key = generateHouseholdKey();
    return await performSyncPushMerge(state, key, false) ? key : null;
  };

  const handleJoinLiveSync = async (key: string, name?: string) => {
    const normalized = normalizeHouseholdKey(key);
    if (!normalized) throw new Error('Invalid household key format');
    const response = await pullHousehold(normalized);
    if (!response) throw new Error('No household found for that key. Ask the owner to confirm their invite.');
    setReplacementError('');
    setJoinPreview({ key: normalized, response });
    setJoinName(name || stateRef.current?.settings.userName || '');
    setJoinMemberId('');
  };

  const confirmJoin = async () => {
    const current = stateRef.current;
    if (!current || !joinPreview || !joinMemberId || replacing) return;
    setReplacing(true);
    setReplacementError('');
    try {
      const { key, response } = joinPreview;
      let members = response.payload.members;
      let member = members.find((candidate) => !candidate.deletedAt && candidate.id === joinMemberId);
      if (joinMemberId === 'new') {
        member = {
          id: makeId('mem'), name: joinName.trim(), role: 'Member', color: '#0F8A78',
          updatedAt: new Date().toISOString(),
        };
        members = [...members, member];
      }
      if (!member?.name) throw new Error('Choose a member or enter your name.');
      if (current.settings.onboardingCompleted) await rememberCurrentHome(current);
      invalidateSync();
      lastSyncedFingerprintRef.current = computeSyncFingerprint(response.payload);
      clearJoinParamFromUrl();
      setPendingJoinKey(null);
      const next = applySyncPayload({
        ...current,
        members: [{ ...member, isSelf: true }],
      }, { ...response.payload, members });
      setState({
        ...next,
        settings: { ...current.settings, userName: member.name, onboardingCompleted: true },
        sync: {
          ...createDefaultSyncState(current.sync?.deviceId),
          enabled: true, householdKey: key, lastSyncedAt: response.updatedAt, status: 'synced',
        },
      });
      setJoinPreview(null);
      setActiveTab('today');
      showSnackbar('Joined synced household!');
    } catch {
      setReplacementError('Could not join the household. Your local data is still here.');
    } finally {
      setReplacing(false);
    }
  };

  const handleDisconnectSync = async (deleteCloud: boolean) => {
    const key = stateRef.current?.sync?.householdKey;
    if (deleteCloud && key) {
      try {
        await deleteCloudHousehold(key);
      } catch {
        showSnackbar('Could not delete the cloud copy. Live Sync is still connected.');
        return;
      }
    }
    invalidateSync();
    setState((prev) => prev ? { ...prev, sync: createDefaultSyncState(prev.sync?.deviceId) } : prev);
    showSnackbar(deleteCloud ? 'Cloud copy deleted & disconnected' : 'Disconnected from Live Sync');
  };

  const handleTabChange = (nextTab: TabId) => {
    void tapHaptic();
    setActiveTab(nextTab);
    mainRef.current?.scrollTo({ top: 0 });
  };

  const openAddChore = (roomId: string | null = null) => {
    void tapHaptic();
    if (!stateRef.current?.rooms.some((room) => !room.deletedAt)) {
      setActiveTab('rooms');
      setAddRoomOpen(true);
      return;
    }
    setEditingChore(null);
    setDefaultRoomId(roomId);
    setChoreEditorOpen(true);
  };

  const openEditChore = (chore: Chore) => {
    void tapHaptic();
    setEditingChore(chore);
    setDefaultRoomId(chore.roomId);
    setChoreEditorOpen(true);
  };

  const handleToggleChoreDone = (chore: Chore) => {
    const current = stateRef.current;
    if (!current) return;
    const now = new Date().toISOString();
    const done = activeCompletionLogs(current.logs).some((log) =>
      log.choreId === chore.id && (log.dayKey ?? getLocalDayKey(log.completedAt)) === getLocalDayKey(now)
    );
    if (done) {
      void warningHaptic();
      mutateState((prev) => undoChoreCompletion(prev, chore.id, now), `Undid "${chore.title}"`, true);
      return;
    }
    void successHaptic();
    if (activeTimer?.choreId === chore.id) setActiveTimer(null);
    mutateState((prev) => completeChores(prev, [chore.id], 'done', now, () => makeId('log')),
      `Done: ${chore.title}`, true);
  };

  const handleToggleSubstep = (choreId: string, substepId: string) => {
    void tapHaptic();
    const nowIso = new Date().toISOString();
    mutateState((prev) => ({
      ...prev,
      chores: prev.chores.map((c) =>
        c.id === choreId
          ? {
              ...c,
              substeps: (c.substeps ?? []).map((s) =>
                s.id === substepId ? { ...s, done: !s.done } : s
              ),
              updatedAt: nowIso,
            }
          : c
      ),
    }));
  };

  const handleStartTimer = (chore: Chore) => {
    void tapHaptic();
    if (activeTimer?.choreId === chore.id) return;
    const totalSec = Math.max(60, chore.estimatedMinutes * 60);
    setActiveTimer({
      choreId: chore.id,
      choreTitle: chore.title,
      remainingSec: totalSec,
      totalSec,
      endsAt: Date.now() + totalSec * 1000,
    });
  };

  const handleSaveChore = (draft: ChoreDraft) => {
    void successHaptic();
    const nowIso = new Date().toISOString();
    if (draft.id) {
      mutateState(
        (prev) => ({
          ...prev,
          chores: prev.chores.map((c) =>
            c.id === draft.id
              ? {
                  ...c,
                  title: draft.title,
                  roomId: draft.roomId,
                  estimatedMinutes: draft.estimatedMinutes,
                  frequencyDays: draft.frequencyDays,
                  scheduleMode: draft.scheduleMode,
                  weekdays: draft.weekdays,
                  notes: draft.notes,
                  substeps: draft.substeps,
                  effort: draft.effort,
                  assignedMemberId: draft.assignedMemberId,
                  rotateAssignment: draft.rotateAssignment,
                  reminderEnabled: draft.reminderEnabled,
                  updatedAt: nowIso,
                }
              : c
          ),
        }),
        `Updated "${draft.title}"`,
        true
      );
    } else {
      const newChore: Chore = {
        id: makeId('chore'),
        roomId: draft.roomId,
        title: draft.title,
        estimatedMinutes: draft.estimatedMinutes,
        frequencyDays: draft.frequencyDays,
        scheduleMode: draft.scheduleMode,
        weekdays: draft.weekdays,
        notes: draft.notes,
        substeps: draft.substeps,
        effort: draft.effort,
        assignedMemberId: draft.assignedMemberId,
        rotateAssignment: draft.rotateAssignment,
        reminderEnabled: draft.reminderEnabled,
        lastDoneAt: new Date(
          Date.now() - Math.max(1, draft.frequencyDays) * 0.65 * 86_400_000
        ).toISOString(),
        lastCompletedAt: null,
        snoozedUntil: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      mutateState(
        (prev) => ({
          ...prev,
          chores: [...prev.chores, newChore],
        }),
        `Added "${draft.title}"`,
        true
      );
    }
  };

  const handleDeleteChore = (choreId: string) => {
    void warningHaptic();
    const nowIso = new Date().toISOString();
    mutateState(
      (prev) => ({
        ...prev,
        chores: prev.chores.map((c) =>
          c.id === choreId ? { ...c, deletedAt: nowIso, updatedAt: nowIso } : c
        ),
      }),
      'Chore deleted',
      true
    );
  };

  const handleAddRoom = (name: string, icon: RoomIconId) => {
    void successHaptic();
    const nowIso = new Date().toISOString();
    mutateState(
      (prev) => ({
        ...prev,
        rooms: [
          ...prev.rooms,
          {
            id: makeId('room'),
            name,
            icon,
            sortOrder: prev.rooms.filter((r) => !r.deletedAt).length,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
      }),
      `Added room "${name}"`,
      true
    );
  };

  const handleDeleteRoom = (roomId: string) => {
    void warningHaptic();
    const nowIso = new Date().toISOString();
    mutateState(
      (prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) =>
          r.id === roomId ? { ...r, deletedAt: nowIso, updatedAt: nowIso } : r
        ),
        chores: prev.chores.map((c) =>
          c.roomId === roomId ? { ...c, deletedAt: nowIso, updatedAt: nowIso } : c
        ),
      }),
      'Room removed',
      true
    );
  };

  const handleApplyPreset = (presetId: HomePresetId, replace: boolean) => {
    void successHaptic();
    const nowIso = new Date().toISOString();
    mutateState(
      (prev) => {
        const applied = applyHomePreset(presetId, prev, replace);
        return {
          ...applied,
          rooms: applied.rooms.map((r) => ({ ...r, updatedAt: r.updatedAt ?? nowIso })),
          chores: applied.chores.map((c) => ({ ...c, updatedAt: c.updatedAt ?? nowIso })),
        };
      },
      `Loaded ${presetId.toUpperCase()} preset`,
      true
    );
  };

  const handleQuickCleanRoom = (roomId: string) => {
    const current = stateRef.current;
    const room = current?.rooms.find((candidate) => candidate.id === roomId && !candidate.deletedAt);
    if (!current || !room) return;
    const ids = current.chores.filter((chore) => chore.roomId === roomId && !chore.deletedAt).map((chore) => chore.id);
    const next = completeChores(current, ids, 'quick_room', new Date().toISOString(), () => makeId('log'));
    if (next === current) {
      showSnackbar('No remaining chores to mark done in this room today');
      return;
    }
    void successHaptic();
    mutateState(() => next, `${room.name} marked fresh!`, true);
  };

  const handleForgiveAndReset = () => {
    void successHaptic();
    mutateState(
      (prev) => {
        const { chores } = applyForgiveOverdue(prev.chores);
        return {
          ...prev,
          chores,
          settings: {
            ...prev.settings,
            energyMode: 'low',
            vacationPausedAt: null,
          },
        };
      },
      'Overdue chores reset — enjoy a gentle 10m day',
      true
    );
  };

  const handleToggleVacation = (enabled: boolean) => {
    void tapHaptic();
    if (enabled) {
      mutateState(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, vacationPausedAt: new Date().toISOString() },
        }),
        'Vacation Mode on — chore decay paused'
      );
    } else {
      mutateState(
        (prev) => {
          const pausedAtMs = prev.settings.vacationPausedAt
            ? Date.parse(prev.settings.vacationPausedAt)
            : Date.now();
          return {
            ...prev,
            chores: resumeFromVacation(prev.chores, pausedAtMs, Date.now()),
            settings: { ...prev.settings, vacationPausedAt: null },
          };
        },
        'Welcome back! Schedules resumed cleanly'
      );
    }
  };

  const handleSnoozeOverdue = () => {
    void tapHaptic();
    mutateState(
      (prev) => {
        const { chores } = applySnoozeOverdue(prev.chores, Date.now(), 3);
        return { ...prev, chores };
      },
      'Overdue chores snoozed by 3 days',
      true
    );
  };

  const handleUpdateSettings = (patch: Partial<LinisSettings>) => {
    void tapHaptic();
    const nowIso = new Date().toISOString();
    mutateState((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      const nextMembers =
        patch.userName !== undefined
          ? prev.members.map((m) =>
              m.isSelf ? { ...m, name: patch.userName?.trim() || 'You', updatedAt: nowIso } : m
            )
          : prev.members;
      return {
        ...prev,
        members: nextMembers,
        settings: nextSettings,
      };
    });
  };

  const handleExportCsv = async () => {
    if (!state) return;
    try {
      const csv = buildChoresCsv(state);
      if (await exportFile(`linis-chores-${getLocalDayKey()}.csv`, csv, 'text/csv;charset=utf-8')) {
        showSnackbar('Chore history CSV ready');
      }
    } catch {
      showSnackbar('Could not export CSV');
    }
  };

  const handleExportBackup = async () => {
    if (!state) return;
    try {
      const { sync: _sync, ...localBackup } = state;
      if (await exportFile(`linis-backup-${getLocalDayKey()}.json`, JSON.stringify(localBackup, null, 2), 'application/json')) {
        showSnackbar('Backup copy saved');
      }
    } catch {
      showSnackbar('Could not save backup');
    }
  };

  const openRestorePreview = (backup: LinisState) => {
    setReplacementError('');
    setRestorePreview(backup);
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      openRestorePreview(parseBackup(JSON.parse(await file.text())));
    } catch (err) {
      void warningHaptic();
      showSnackbar(err instanceof Error ? err.message : 'Invalid backup file');
    }
  };

  const confirmRestore = async () => {
    const current = stateRef.current;
    if (!current || !restorePreview || replacing) return;
    setReplacing(true);
    setReplacementError('');
    try {
      await rememberCurrentHome(current);
      invalidateSync();
      setState({
        ...restorePreview,
        chores: withCompletionDates(restorePreview.chores, restorePreview.logs),
        settings: { ...restorePreview.settings, onboardingCompleted: true },
        sync: createDefaultSyncState(current.sync?.deviceId),
      });
      setActiveTimer(null);
      setRestorePreview(null);
      showSnackbar('Backup restored');
    } catch {
      setReplacementError('Could not save a recovery copy. Your current household is still here.');
    } finally {
      setReplacing(false);
    }
  };

  const handleReset = async () => {
    try {
      await clearRecoveryCopy();
      invalidateSync();
      setRecoveryCopy(null);
      setSnackbar(null);
      setActiveTimer(null);
      setActiveTab('today');
      setState(createEmptyState(stateRef.current?.sync?.deviceId));
    } catch {
      showSnackbar('Could not reset local data. Try again.');
    }
  };

  const identitySheet = (
    <Sheet open={Boolean(joinPreview)} title="Choose your household member"
      onClose={() => { if (!replacing) setJoinPreview(null); }}>
      <div className="space-y-3">
        {state?.settings.onboardingCompleted && (
          <p className="text-sm text-[var(--jeffs-text-muted)]">
            Joining replaces this device’s current household. You can recover your previous household in Stats.
          </p>
        )}
        <label className="block text-sm font-semibold" htmlFor="linis-join-member">Who are you?</label>
        <select id="linis-join-member" className="linis-input" value={joinMemberId}
          onChange={(event) => setJoinMemberId(event.target.value)}>
          <option value="">Choose your name</option>
          {joinPreview?.response.payload.members.filter((member) => !member.deletedAt).map((member) => (
            <option key={member.id} value={member.id}>{member.name} · {member.role === 'You' ? 'Member' : member.role}</option>
          ))}
          <option value="new">Add myself as a new member</option>
        </select>
        {joinMemberId === 'new' && (
          <input aria-label="Your name" className="linis-input" value={joinName}
            onChange={(event) => setJoinName(event.target.value)} />
        )}
        {replacementError && <p role="alert" className="text-sm text-[var(--jeffs-danger)]">{replacementError}</p>}
        <Button fullWidth disabled={!joinMemberId || (joinMemberId === 'new' && !joinName.trim()) || replacing}
          onClick={() => void confirmJoin()}>Join household</Button>
      </div>
    </Sheet>
  );

  if (!state) {
    return (
      <AppFrame>
        <div className="flex flex-1 items-center justify-center">
          <LinisLogo size="lg" />
        </div>
      </AppFrame>
    );
  }

  // First-Run Onboarding (20 seconds, or 1-tap Join Synced Household!)
  if (!state.settings.onboardingCompleted || setupPreview) {
    return (
      <>
      <OnboardingFlow
        initialJoinKey={setupPreview ? null : pendingJoinKey}
        onExitPreview={setupPreview ? () => setSetupPreview(false) : undefined}
        onComplete={(params) => {
          if (setupPreview) {
            setSetupPreview(false);
            return;
          }
          void successHaptic();
          const fresh = createOnboardedState(params);
          setState({
            ...fresh,
            settings: {
              ...fresh.settings,
              theme: state.settings.theme,
              largeText: state.settings.largeText,
            },
            sync: createDefaultSyncState(state.sync?.deviceId),
          });
          setActiveTab('today');
        }}
        onJoinSyncedHousehold={async ({ userName, householdKey }) => {
          await handleJoinLiveSync(householdKey, userName);
          setActiveTab('today');
        }}
      />
      {identitySheet}
      </>
    );
  }

  const completionLogs = activeCompletionLogs(state.logs);
  const hasRooms = state.rooms.some((room) => !room.deletedAt);
  const syncState: HouseholdSyncState = state.sync ?? createDefaultSyncState();
  const pausedAtMs = state.settings.vacationPausedAt
    ? Date.parse(state.settings.vacationPausedAt)
    : null;
  const plan = buildDailyPlan(
    state.chores,
    state.rooms,
    state.settings.energyMode,
    Date.now(),
    pausedAtMs
  );

  const anySheetOpen = choreEditorOpen || recoveryOpen || settingsOpen;

  const navItems: BottomNavItem<TabId>[] = [
    { id: 'today', label: 'Today', icon: <CalendarCheck className="h-5 w-5" /> },
    { id: 'rooms', label: 'Rooms', icon: <LayoutGrid className="h-5 w-5" /> },
    { id: 'household', label: 'Household', icon: <Users className="h-5 w-5" /> },
    { id: 'stats', label: 'Stats', icon: <BarChart3 className="h-5 w-5" /> },
  ];

  return (
    <AppFrame>
      {/* Top Brand Header */}
      <header className="safe-top shrink-0 flex items-center justify-between gap-3 border-b border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-4 py-3">
        <LinisLogo size="md" />
        <div className="flex items-center gap-2">
          {syncState.enabled && (
            <button
              type="button"
              onClick={() => handleTabChange('household')}
              aria-label="Household sync status"
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--linis-mint-soft)] px-2.5 text-[0.6875rem] font-bold text-[var(--linis-teal)] cursor-pointer"
            >
              <Cloud className="h-3.5 w-3.5" />
              {syncState.status === 'syncing'
                ? 'Syncing'
                : syncState.status === 'offline'
                  ? 'Offline'
                  : syncState.status === 'synced' ? 'Synced' : 'Sync paused'}
            </button>
          )}
          {state.settings.vacationPausedAt && (
            <button
              type="button"
              onClick={() => setRecoveryOpen(true)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--linis-mint-soft)] px-2.5 text-[0.6875rem] font-bold text-[var(--linis-teal)] cursor-pointer"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              Paused
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void tapHaptic();
              setSettingsOpen(true);
            }}
            aria-label="Open settings"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] text-[var(--jeffs-text-muted)] transition hover:text-[var(--jeffs-text)] active:scale-95 cursor-pointer"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Pending Join Link Banner (if opened ?join= while already onboarded) */}
      {pendingJoinKey && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--linis-teal)]/30 bg-[var(--linis-mint-soft)] px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--jeffs-text)]">Join household invite?</p>
            <p className="truncate font-mono text-[0.65625rem] text-[var(--jeffs-text-muted)]">
              {pendingJoinKey}
            </p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => {
                clearJoinParamFromUrl();
                setPendingJoinKey(null);
              }}
              className="rounded-full border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--jeffs-text-muted)] cursor-pointer"
            >
              Ignore
            </button>
            <button
              type="button"
              onClick={() => {
                void handleJoinLiveSync(pendingJoinKey).catch((err) => {
                  showSnackbar(err instanceof Error ? err.message : 'Could not join household');
                });
              }}
              className="rounded-full bg-[var(--linis-teal)] px-3 py-1 text-xs font-bold text-white cursor-pointer"
            >
              Join
            </button>
          </div>
        </div>
      )}

      {/* OTA Update Banner */}
      {otaUpdateReady && (
        <div className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--linis-teal)]/30 bg-[var(--linis-mint-soft)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--jeffs-text)]">
            <RefreshCw className="h-4 w-4 text-[var(--linis-teal)]" />
            <span>A calm new update is ready.</span>
          </div>
          <button
            type="button"
            onClick={() => void applyOtaUpdate()}
            className="shrink-0 rounded-full bg-[var(--linis-teal)] px-3 py-1 text-xs font-bold text-white cursor-pointer"
          >
            Reload
          </button>
        </div>
      )}

      {/* Single-Scroll Main Content */}
      <main
        ref={mainRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 pt-4 pb-28"
      >
        {activeTab === 'today' && (
          <TodayView
            userName={state.settings.userName}
            energyMode={state.settings.energyMode}
            onChangeEnergy={(mode: EnergyMode) => handleUpdateSettings({ energyMode: mode })}
            plan={plan}
            members={state.members}
            vacationPausedAt={state.settings.vacationPausedAt}
            onResumeVacation={() => handleToggleVacation(false)}
            onToggleDone={handleToggleChoreDone}
            onToggleSubstep={handleToggleSubstep}
            onStartTimer={handleStartTimer}
            activeTimer={activeTimer}
            onStopTimer={() => setActiveTimer(null)}
            onOpenRecovery={() => {
              void tapHaptic();
              setRecoveryOpen(true);
            }}
            onEditChore={openEditChore}
            onQuickAdd={() => openAddChore()}
            hasRooms={hasRooms}
          />
        )}

        {activeTab === 'rooms' && (
          <RoomsView
            addRoomOpen={addRoomOpen}
            setAddRoomOpen={setAddRoomOpen}
            rooms={state.rooms}
            chores={state.chores}
            members={state.members}
            pausedAtMs={pausedAtMs}
            onAddRoom={handleAddRoom}
            onDeleteRoom={handleDeleteRoom}
            onApplyPreset={handleApplyPreset}
            onQuickCleanRoom={handleQuickCleanRoom}
            onToggleChoreDone={handleToggleChoreDone}
            onAddChoreForRoom={(roomId) => openAddChore(roomId)}
            onEditChore={openEditChore}
          />
        )}

        {activeTab === 'household' && (
          <HouseholdView
            chores={state.chores}
            members={state.members}
            logs={completionLogs}
            syncState={syncState}
            onAddMember={(name, role, color) => {
              void successHaptic();
              const nowIso = new Date().toISOString();
              mutateState(
                (prev) => ({
                  ...prev,
                  members: [
                    ...prev.members,
                    { id: makeId('mem'), name, role, color, updatedAt: nowIso },
                  ],
                }),
                `Added ${name}`
              );
            }}
            onUpdateMember={(id, name, role, color) => {
              void successHaptic();
              const nowIso = new Date().toISOString();
              mutateState(
                (prev) => ({
                  ...prev,
                  members: prev.members.map((m) =>
                    m.id === id ? { ...m, name, role, color, updatedAt: nowIso } : m
                  ),
                }),
                `Updated ${name}`
              );
            }}
            onRemoveMember={(id) => {
              void warningHaptic();
              const nowIso = new Date().toISOString();
              mutateState(
                (prev) => ({
                  ...prev,
                  members: prev.members.map((m) =>
                    m.id === id ? { ...m, deletedAt: nowIso, updatedAt: nowIso } : m
                  ),
                  chores: prev.chores.map((c) =>
                    c.assignedMemberId === id
                      ? { ...c, assignedMemberId: null, updatedAt: nowIso }
                      : c
                  ),
                }),
                'Member removed',
                true
              );
            }}
            onAutoBalance={() => {
              void successHaptic();
              mutateState(
                (prev) => ({
                  ...prev,
                  chores: autoBalanceAssignments(prev.chores, prev.members, activeCompletionLogs(prev.logs)),
                }),
                'Balanced upcoming chores fairly',
                true
              );
            }}
            onEnableLiveSync={handleEnableLiveSync}
            onJoinLiveSync={(key) => handleJoinLiveSync(key)}
            onSelectSelf={(memberId) => {
              const member = state.members.find((candidate) => !candidate.deletedAt && candidate.id === memberId);
              if (!member) return;
              mutateState((prev) => ({
                ...prev,
                settings: { ...prev.settings, userName: member.name },
                members: prev.members.map((candidate) => ({ ...candidate, isSelf: candidate.id === memberId })),
              }), `Completions will be credited to ${member.name}`);
            }}
            onSyncNow={async () => { await performSyncPushMerge(state, syncState.householdKey ?? undefined, false); }}
            onDisconnectSync={handleDisconnectSync}
            onNotify={(msg) => showSnackbar(msg)}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            rooms={state.rooms}
            chores={state.chores}
            members={state.members}
            logs={completionLogs}
            dailyCleanlinessHistory={state.dailyCleanlinessHistory}
            pausedAtMs={pausedAtMs}
            onExportCsv={handleExportCsv}
            onExportBackup={handleExportBackup}
            onRestoreBackup={handleRestoreBackup}
            onRecoverPreviousHome={recoveryCopy ? () => openRestorePreview(recoveryCopy) : undefined}
          />
        )}
      </main>

      {/* Actionable Floating Snackbar with Inline Undo */}
      {snackbar && !anySheetOpen && (
        <div className="pointer-events-none fixed bottom-24 inset-x-0 z-40 flex justify-center px-4">
          <div className="pointer-events-auto flex w-full max-w-[428px] items-center justify-between gap-2.5 rounded-2xl border border-[var(--jeffs-border)] bg-[#152C26] px-3.5 py-2.5 text-white shadow-xl linis-snackbar-in">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1BAE98] text-white">
                <Check className="h-3.5 w-3.5 stroke-[2.8]" />
              </span>
              <span className="text-[0.8125rem] font-medium leading-snug line-clamp-2">
                {snackbar.message}
              </span>
            </div>
            {snackbar.undo && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl bg-white/15 px-3 text-xs font-bold text-white cursor-pointer hover:bg-white/25"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Docked 4-Tab Bottom Navigation + Center Teal '+' Button */}
      <BottomNav
        items={navItems}
        active={activeTab}
        onChange={handleTabChange}
        variant="docked"
        centerAction={{
          icon: <Plus className="h-6 w-6 stroke-[2.6]" />,
          label: hasRooms ? 'Quick add chore' : 'Add first room',
          onClick: () => openAddChore(),
        }}
      />

      {/* Sheets */}
      {choreEditorOpen && <ChoreEditorSheet
        open
        editingChore={editingChore}
        defaultRoomId={defaultRoomId}
        rooms={state.rooms}
        members={state.members}
        onClose={() => setChoreEditorOpen(false)}
        onSave={handleSaveChore}
        onDelete={handleDeleteChore}
      />}

      <RecoverySheet
        open={recoveryOpen}
        overdueCount={plan.overdueCount}
        vacationPausedAt={state.settings.vacationPausedAt}
        onClose={() => setRecoveryOpen(false)}
        onForgiveAndReset={handleForgiveAndReset}
        onToggleVacation={handleToggleVacation}
        onSnoozeOverdue={handleSnoozeOverdue}
      />

      <SettingsSheet
        open={settingsOpen}
        settings={state.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onOpenRecovery={() => setRecoveryOpen(true)}
        onApplyPreset={handleApplyPreset}
        onReplayOnboarding={() => setSetupPreview(true)}
        onResetAllData={() => void handleReset()}
        reminderStatus={reminderStatus}
        onReminderAction={() => { void handleReminderAction().catch(() => setReminderStatus('error')); }}
      />
      {identitySheet}
      <Sheet open={Boolean(restorePreview)} title="Review household replacement"
        onClose={() => { if (!replacing) setRestorePreview(null); }}>
        {restorePreview && (
          <div className="space-y-3">
            <p className="text-sm">This replaces the rooms, chores, people, and history on this device. Your current household will be kept as a recovery copy. The restored household starts in local-only mode.</p>
            <dl className="grid grid-cols-2 gap-2 text-sm text-[var(--jeffs-text-muted)]">
              {([{ label: 'Current household', data: state }, { label: 'Household to restore', data: restorePreview }]).map(({ label, data }) => {
                return (
                  <div key={label} className="linis-card p-3">
                    <dt className="font-bold text-[var(--jeffs-text)]">{label}</dt>
                    <dd>{data.rooms.filter((room) => !room.deletedAt).length} rooms</dd>
                    <dd>{data.chores.filter((chore) => !chore.deletedAt).length} chores</dd>
                    <dd>{data.members.filter((member) => !member.deletedAt).length} people</dd>
                    <dd>{activeCompletionLogs(data.logs).length} completions</dd>
                  </div>
                );
              })}
            </dl>
            {replacementError && <p role="alert" className="text-sm text-[var(--jeffs-danger)]">{replacementError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={replacing} onClick={() => setRestorePreview(null)}>Cancel</Button>
              <Button variant="danger" disabled={replacing} onClick={() => void confirmRestore()}>Replace local household</Button>
            </div>
          </div>
        )}
      </Sheet>
    </AppFrame>
  );
}
