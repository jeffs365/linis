import React from 'react';
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Badge, Button, cn } from '@jeffs/ui';
import { computeChoreFreshness, computeRoomCleanliness } from '../choreEngine';
import { HOME_PRESETS } from '../presets';
import {
  ROOM_ICON_OPTIONS,
  formatWeekdaysShort,
  type Chore,
  type HomePresetId,
  type Member,
  type Room,
  type RoomIconId,
} from '../types';
import { MemberAvatar, RoomIconTile } from './RoomIcon';
import { Sheet } from './Sheet';

interface RoomsViewProps {
  rooms: Room[];
  chores: Chore[];
  members: Member[];
  pausedAtMs: number | null;
  addRoomOpen: boolean;
  setAddRoomOpen: (open: boolean) => void;
  onAddRoom: (name: string, icon: RoomIconId) => void;
  onDeleteRoom: (roomId: string) => void;
  onApplyPreset: (presetId: HomePresetId, replace: boolean) => void;
  onQuickCleanRoom: (roomId: string) => void;
  onToggleChoreDone: (chore: Chore) => void;
  onAddChoreForRoom: (roomId: string) => void;
  onEditChore: (chore: Chore) => void;
}

export function RoomsView({
  rooms,
  chores,
  members,
  pausedAtMs,
  addRoomOpen,
  setAddRoomOpen,
  onAddRoom,
  onDeleteRoom,
  onApplyPreset,
  onQuickCleanRoom,
  onToggleChoreDone,
  onAddChoreForRoom,
  onEditChore,
}: RoomsViewProps) {
  const [selectedRoomId, setSelectedRoomId] = React.useState<string | null>(null);
  const [quickCleanOpen, setQuickCleanOpen] = React.useState(false);
  const [newRoomName, setNewRoomName] = React.useState('');
  const [newRoomIcon, setNewRoomIcon] = React.useState<RoomIconId>('kitchen');
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = React.useState<string | null>(null);

  const nowMs = Date.now();
  const activeRooms = rooms.filter((r) => !r.deletedAt);
  const activeChores = chores.filter((c) => !c.deletedAt);
  const memberMap = new Map(members.filter((m) => !m.deletedAt).map((m) => [m.id, m]));
  const roomEvaluations = activeRooms.map((room) =>
    computeRoomCleanliness(room, activeChores, nowMs, pausedAtMs)
  );
  const selectedRoomEval = selectedRoomId
    ? roomEvaluations.find((r) => r.room.id === selectedRoomId) ?? null
    : null;
  const selectedRoomChores = selectedRoomId
    ? activeChores.filter((c) => c.roomId === selectedRoomId)
    : [];

  const handleCreateRoom = () => {
    const trimmed = newRoomName.trim();
    if (!trimmed) return;
    onAddRoom(trimmed, newRoomIcon);
    setNewRoomName('');
    setNewRoomIcon('kitchen');
    setAddRoomOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="font-display text-[1.375rem] font-extrabold tracking-tight text-[var(--jeffs-text)]">
            My Rooms · Bahay
          </h1>
          <p className="text-[0.78125rem] text-[var(--jeffs-text-muted)] tabular-nums">
            {activeRooms.length} {activeRooms.length === 1 ? 'room' : 'rooms'} ·{' '}
            {activeChores.length} chores
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setAddRoomOpen(true)}
          className="shrink-0 linis-cta-teal"
        >
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>

      {/* Add Room & Quick Presets Row Card */}
      <button
        type="button"
        onClick={() => setAddRoomOpen(true)}
        className="linis-card flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:border-[var(--linis-teal)]/40 active:scale-[0.99] cursor-pointer"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--jeffs-surface-muted)] text-[var(--linis-teal)]">
          <Plus className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[0.90625rem] font-bold text-[var(--jeffs-text)]">Add Room</p>
          <p className="text-[0.75rem] text-[var(--jeffs-text-muted)] truncate">
            Presets: Studio, 1BR, Family Home, Condo
          </p>
        </div>
      </button>

      {/* Room Cards */}
      {roomEvaluations.length === 0 ? (
        <div className="linis-card flex flex-col items-center gap-3 px-5 py-8 text-center">
          <Sparkles className="h-7 w-7 text-[var(--linis-teal)]" />
          <p className="font-display text-base font-bold text-[var(--jeffs-text)]">
            Set up your home in 30 seconds
          </p>
          <p className="text-xs text-[var(--jeffs-text-muted)] max-w-xs">
            Pick a preset below to start with balanced rooms and chores right away.
          </p>
          <div className="grid w-full grid-cols-2 gap-2 pt-1">
            {HOME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id, true)}
                className="min-h-11 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3 text-sm font-semibold text-[var(--jeffs-text)] cursor-pointer hover:border-[var(--linis-teal)]/50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {roomEvaluations.map(({ room, cleanlinessPct, taskCount, statusLabel, tone }) => (
            <button
              key={room.id}
              type="button"
              onClick={() => setSelectedRoomId(room.id)}
              className="linis-card block w-full p-4 text-left transition hover:border-[var(--linis-teal)]/40 active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <RoomIconTile icon={room.icon} tone={tone} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[0.96875rem] font-bold text-[var(--jeffs-text)] leading-snug line-clamp-2 break-words">
                      {room.name}
                    </p>
                    <p className="text-[0.75rem] font-medium text-[var(--jeffs-text-muted)] tabular-nums">
                      {cleanlinessPct}% Clean · {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                    </p>
                  </div>
                </div>
                <Badge tone={tone === 'warning' ? 'warning' : 'accent'} className="shrink-0 whitespace-nowrap">
                  {statusLabel}
                </Badge>
              </div>
              <div className="mt-3 linis-progress-track">
                <div
                  className="linis-progress-fill"
                  style={{
                    width: `${cleanlinessPct}%`,
                    background:
                      tone === 'warning'
                        ? 'linear-gradient(90deg, #D98B2B 0%, #E7A955 100%)'
                        : undefined,
                  }}
                />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Quick Clean Room CTA */}
      {activeRooms.length > 0 && (
        <button
          type="button"
          onClick={() => setQuickCleanOpen(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 text-[0.84375rem] font-semibold text-[var(--jeffs-text)] shadow-xs transition hover:border-[var(--linis-teal)]/40 active:scale-[0.99] cursor-pointer"
        >
          <Check className="h-4 w-4 text-[var(--linis-teal)]" />
          <span>Quick Clean Room</span>
        </button>
      )}

      {/* Add Room / Preset Sheet */}
      <Sheet
        open={addRoomOpen}
        title="Add Room or Apply Preset"
        subtitle="Create a custom room or load a ready-made home setup."
        onClose={() => setAddRoomOpen(false)}
        footer={
          <Button
            fullWidth
            className="linis-cta-teal"
            disabled={!newRoomName.trim()}
            onClick={handleCreateRoom}
          >
            Add Room
          </Button>
        }
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <label htmlFor="linis-room-name" className="block text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
              New Room Name
            </label>
            <input
              id="linis-room-name"
              type="text"
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="e.g., Guest Room, Laundry Area, Patio"
              className="linis-input"
            />
            <div className="grid grid-cols-4 gap-2 pt-1">
              {ROOM_ICON_OPTIONS.map((opt) => {
                const selected = newRoomIcon === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setNewRoomIcon(opt.value)}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl border p-2 text-[0.65625rem] font-semibold transition cursor-pointer',
                      selected
                        ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
                        : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)]'
                    )}
                  >
                    <RoomIconTile icon={opt.value} size="sm" tone="accent" />
                    <span className="truncate max-w-full">{opt.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[var(--jeffs-border)] pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
              30-Second Home Presets
            </p>
            <p className="text-xs text-[var(--jeffs-text-muted)]">
              Tap a preset to replace your current rooms and chores with a balanced starter list.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {HOME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onApplyPreset(preset.id, true);
                    setAddRoomOpen(false);
                  }}
                  className="rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] p-3 text-left transition hover:border-[var(--linis-teal)]/50 cursor-pointer active:scale-[0.98]"
                >
                  <p className="text-sm font-bold text-[var(--jeffs-text)]">{preset.label}</p>
                  <p className="mt-0.5 text-[0.6875rem] text-[var(--jeffs-text-muted)] leading-snug">
                    {preset.rooms.length} rooms
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </Sheet>

      {/* Quick Clean Room Sheet */}
      <Sheet
        open={quickCleanOpen}
        title="Quick Clean a Room"
        subtitle="Mark the room’s unfinished chores done for today."
        onClose={() => setQuickCleanOpen(false)}
      >
        <div className="space-y-2">
          {roomEvaluations.map(({ room, cleanlinessPct, taskCount, tone }) => (
            <button
              key={room.id}
              type="button"
              onClick={() => {
                onQuickCleanRoom(room.id);
                setQuickCleanOpen(false);
              }}
              className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3.5 py-2.5 text-left transition hover:border-[var(--linis-teal)]/50 cursor-pointer active:scale-[0.99]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <RoomIconTile icon={room.icon} tone={tone} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--jeffs-text)] truncate">{room.name}</p>
                  <p className="text-xs text-[var(--jeffs-text-muted)] tabular-nums">
                    {cleanlinessPct}% clean · {taskCount} {taskCount === 1 ? 'task' : 'tasks'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--linis-mint-soft)] px-3 py-1 text-xs font-bold text-[var(--linis-teal)]">
                Sweep
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      {/* Room Detail Sheet */}
      <Sheet
        open={Boolean(selectedRoomEval)}
        title={selectedRoomEval?.room.name ?? 'Room'}
        subtitle={
          selectedRoomEval
            ? `${selectedRoomEval.cleanlinessPct}% clean · ${selectedRoomEval.taskCount} tasks`
            : undefined
        }
        onClose={() => {
          setSelectedRoomId(null);
          setConfirmDeleteRoomId(null);
        }}
        footer={
          selectedRoomEval ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const id = selectedRoomEval.room.id;
                  setSelectedRoomId(null);
                  onAddChoreForRoom(id);
                }}
                className="flex-1"
              >
                <Plus className="h-4 w-4" />
                Add Chore
              </Button>
              <Button
                onClick={() => {
                  onQuickCleanRoom(selectedRoomEval.room.id);
                  setSelectedRoomId(null);
                }}
                className="flex-1 linis-cta-teal"
              >
                <Check className="h-4 w-4" />
                Quick Clean
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedRoomEval && (
          <div className="space-y-3">
            {selectedRoomChores.length === 0 ? (
              <p className="rounded-xl bg-[var(--jeffs-bg)] p-4 text-center text-sm text-[var(--jeffs-text-muted)]">
                No chores in this room yet. Tap Add Chore below to create one.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--jeffs-border)]">
                {selectedRoomChores.map((chore) => {
                  const f = computeChoreFreshness(chore, nowMs, pausedAtMs);
                  const assignee = chore.assignedMemberId
                    ? memberMap.get(chore.assignedMemberId)
                    : null;
                  const schedLabel =
                    chore.scheduleMode === 'weekdays' && chore.weekdays?.length
                      ? formatWeekdaysShort(chore.weekdays)
                      : `Every ${chore.frequencyDays}d`;
                  return (
                    <li key={chore.id} className="flex items-center gap-3 py-3 first:pt-0">
                      <button
                        type="button"
                        aria-label={f.isDoneToday ? `Undo ${chore.title}` : `Mark ${chore.title} done`}
                        onClick={() => onToggleChoreDone(chore)}
                        className={cn(
                          'linis-complete-target flex shrink-0 items-center justify-center cursor-pointer transition',
                          f.isDoneToday
                            ? 'linis-complete-selected text-white dark:text-[#0E1A17]'
                            : ''
                        )}
                      >
                        {f.isDoneToday && <Check className="h-4 w-4 stroke-[2.6]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRoomId(null);
                          onEditChore(chore);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p
                          className={cn(
                            'text-sm font-semibold line-clamp-2 break-words',
                            f.isDoneToday
                              ? 'text-[var(--jeffs-text-subtle)] line-through'
                              : 'text-[var(--jeffs-text)]'
                          )}
                        >
                          {chore.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--jeffs-text-muted)] tabular-nums">
                          <span>{chore.estimatedMinutes} min</span>
                          <span>·</span>
                          <span>{schedLabel}</span>
                          <span>·</span>
                          <span className={f.freshnessPct < 45 ? 'text-[var(--linis-amber)] font-semibold' : ''}>
                            {f.freshnessPct}% fresh
                          </span>
                          {assignee && <MemberAvatar member={assignee} size="xs" />}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="border-t border-[var(--jeffs-border)] pt-3">
              {confirmDeleteRoomId === selectedRoomEval.room.id ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--jeffs-danger-soft)] p-3">
                  <span className="text-xs font-semibold text-[var(--jeffs-danger)]">
                    Remove room &amp; its {selectedRoomChores.length} chores?
                  </span>
                  <div className="flex gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmDeleteRoomId(null)}
                    >
                      Keep
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        onDeleteRoom(selectedRoomEval.room.id);
                        setConfirmDeleteRoomId(null);
                        setSelectedRoomId(null);
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteRoomId(selectedRoomEval.room.id)}
                  className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--jeffs-text-muted)] hover:text-[var(--jeffs-danger)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete room
                </button>
              )}
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
