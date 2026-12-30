import React from 'react';
import { ChevronDown, Plus, Star, Trash2 } from 'lucide-react';
import { Button, PickerField, Toggle, cn } from '@jeffs/ui';
import { makeId } from '../presets';
import {
  EFFORT_LABELS,
  FREQUENCY_OPTIONS,
  WEEKDAY_LABELS,
  type Chore,
  type ChoreSubstep,
  type EffortLevel,
  type Member,
  type Room,
  type ScheduleMode,
} from '../types';
import { MemberAvatar } from './RoomIcon';
import { Sheet } from './Sheet';

export interface ChoreDraft {
  id?: string;
  title: string;
  roomId: string;
  estimatedMinutes: number;
  frequencyDays: number;
  scheduleMode: ScheduleMode;
  weekdays: number[];
  notes: string;
  substeps: ChoreSubstep[];
  effort: EffortLevel;
  assignedMemberId: string | null;
  rotateAssignment: boolean;
  reminderEnabled: boolean;
}

interface ChoreEditorSheetProps {
  open: boolean;
  editingChore: Chore | null;
  defaultRoomId?: string | null;
  rooms: Room[];
  members: Member[];
  onClose: () => void;
  onSave: (draft: ChoreDraft) => void;
  onDelete?: (choreId: string) => void;
}

const MINUTE_PRESETS = [5, 10, 15, 20, 30, 45, 60];

export function ChoreEditorSheet({
  open,
  editingChore,
  defaultRoomId,
  rooms,
  members,
  onClose,
  onSave,
  onDelete,
}: ChoreEditorSheetProps) {
  const activeRooms = React.useMemo(() => rooms.filter((r) => !r.deletedAt), [rooms]);
  const activeMembers = React.useMemo(() => members.filter((m) => !m.deletedAt), [members]);

  const [original] = React.useState(() => ({
    title: editingChore?.title ?? '',
    roomId: editingChore?.roomId ?? defaultRoomId ?? activeRooms[0]?.id ?? '',
    minutes: String(editingChore?.estimatedMinutes ?? 10),
    scheduleMode: editingChore?.scheduleMode ?? 'interval',
    frequencyDays: String(editingChore?.frequencyDays ?? 14),
    weekdays: editingChore?.weekdays?.length ? editingChore.weekdays : [2, 5],
    notes: editingChore?.notes ?? '',
    substeps: editingChore?.substeps ?? [],
    effort: editingChore?.effort ?? 2,
    assignedMemberId: editingChore ? editingChore.assignedMemberId : null,
    rotateAssignment: Boolean(editingChore?.rotateAssignment),
    reminderEnabled: editingChore?.reminderEnabled ?? true,
  }));

  const [title, setTitle] = React.useState(original.title);
  const [roomId, setRoomId] = React.useState(original.roomId);
  const [minutes, setMinutes] = React.useState(original.minutes);
  const [scheduleMode, setScheduleMode] = React.useState<ScheduleMode>(original.scheduleMode);
  const [frequencyDays, setFrequencyDays] = React.useState(original.frequencyDays);
  const [weekdays, setWeekdays] = React.useState(original.weekdays);
  const [notes, setNotes] = React.useState(original.notes);
  const [substeps, setSubsteps] = React.useState(original.substeps);
  const [newStepText, setNewStepText] = React.useState('');
  const [showDetails, setShowDetails] = React.useState(Boolean(original.notes || original.substeps.length));
  const [effort, setEffort] = React.useState<EffortLevel>(original.effort);
  const [assignedMemberId, setAssignedMemberId] = React.useState(original.assignedMemberId);
  const [rotateAssignment, setRotateAssignment] = React.useState(original.rotateAssignment);
  const [reminderEnabled, setReminderEnabled] = React.useState(original.reminderEnabled);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [confirmDiscard, setConfirmDiscard] = React.useState(false);
  const hasDraft = newStepText.trim() || JSON.stringify({
    title, roomId, minutes, scheduleMode, frequencyDays, weekdays, notes, substeps, effort,
    assignedMemberId, rotateAssignment, reminderEnabled,
  }) !== JSON.stringify(original);
  const requestClose = () => {
    if (hasDraft) setConfirmDiscard(true);
    else onClose();
  };

  const parsedMinutes = Math.max(1, Math.min(240, Math.round(Number(minutes) || 10)));
  const parsedFreq = Math.max(1, Math.round(Number(frequencyDays) || 7));
  const canSave = Boolean(
    title.trim() && activeRooms.some((room) => room.id === roomId) && (scheduleMode === 'interval' || weekdays.length > 0)
  );

  const toggleWeekday = (day: number) => {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length === 1 ? prev : prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleAddSubstep = () => {
    const text = newStepText.trim();
    if (!text) return;
    setSubsteps((prev) => [...prev, { id: makeId('step'), text, done: false }]);
    setNewStepText('');
  };

  const handleSubmit = () => {
    if (!canSave) return;
    onSave({
      id: editingChore?.id,
      title: title.trim(),
      roomId,
      estimatedMinutes: parsedMinutes,
      frequencyDays: parsedFreq,
      scheduleMode,
      weekdays: scheduleMode === 'weekdays' ? weekdays : [],
      notes: notes.trim(),
      substeps,
      effort,
      assignedMemberId,
      rotateAssignment,
      reminderEnabled,
    });
    onClose();
  };

  return (
    <Sheet
      open={open}
      title={editingChore ? 'Edit Chore' : 'Add Chore'}
      subtitle="Keep estimates gentle and realistic."
      onClose={requestClose}
      footer={
        <Button
          fullWidth
          className="linis-cta-teal tracking-wide"
          disabled={!canSave}
          onClick={handleSubmit}
        >
          SAVE CHORE
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Chore Name */}
        <div className="space-y-1.5">
          <label htmlFor="linis-chore-name" className="text-xs font-bold text-[var(--jeffs-text)]">Chore Name</label>
          <input
            id="linis-chore-name"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Deep Clean Stove"
            className="linis-input"
          />
        </div>

        {/* Room Picker */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--jeffs-text)]">Room</label>
          <PickerField
            value={roomId}
            onChange={setRoomId}
            title="Select Room"
            options={activeRooms.map((r) => ({ value: r.id, label: r.name }))}
            placeholder="Pick a room…"
          />
        </div>

        {/* Estimated Time */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="linis-chore-minutes" className="text-xs font-bold text-[var(--jeffs-text)]">Estimated Time</label>
            <span className="text-xs font-semibold text-[var(--linis-teal)] tabular-nums">
              {parsedMinutes} min
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MINUTE_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(String(m))}
                className={cn(
                  'min-h-8 rounded-full px-2.5 text-xs font-semibold tabular-nums transition cursor-pointer',
                  parsedMinutes === m
                    ? 'bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                    : 'bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)]'
                )}
              >
                {m}m
              </button>
            ))}
          </div>
          <input
            id="linis-chore-minutes"
            type="number"
            min={1}
            max={240}
            step={1}
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="Minutes"
            className="linis-input tabular-nums"
          />
        </div>

        {/* Schedule Mode & Frequency */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[var(--jeffs-text)]">
            Frequency / Schedule
          </label>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--jeffs-surface-muted)] p-1">
            {(['interval', 'weekdays'] as ScheduleMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setScheduleMode(mode)}
                className={cn(
                  'min-h-9 rounded-lg text-xs font-bold transition cursor-pointer',
                  scheduleMode === mode
                    ? 'bg-[var(--jeffs-surface)] text-[var(--linis-teal)] shadow-xs'
                    : 'text-[var(--jeffs-text-muted)]'
                )}
              >
                {mode === 'interval' ? 'Every N days' : 'Specific days'}
              </button>
            ))}
          </div>

          {scheduleMode === 'interval' ? (
            <PickerField
              value={String(parsedFreq)}
              onChange={(val) => setFrequencyDays(val)}
              title="How often?"
              options={FREQUENCY_OPTIONS.map((f) => ({
                value: f.value,
                label: f.label,
                description: f.description,
              }))}
            />
          ) : (
            <div className="grid grid-cols-7 gap-1.5 pt-0.5">
              {WEEKDAY_LABELS.map((wd) => {
                const selected = weekdays.includes(wd.day);
                return (
                  <button
                    key={wd.day}
                    type="button"
                    aria-label={wd.full}
                    aria-pressed={selected}
                    onClick={() => toggleWeekday(wd.day)}
                    className={cn(
                      'flex min-h-10 items-center justify-center rounded-xl border text-xs font-bold transition cursor-pointer active:scale-95',
                      selected
                        ? 'border-[var(--linis-teal)] bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                        : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)]'
                    )}
                  >
                    {wd.short}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Effort Level */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--jeffs-text)]">Effort Level</label>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as EffortLevel[]).map((level) => {
              const selected = effort === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setEffort(level)}
                  className={cn(
                    'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 transition cursor-pointer active:scale-[0.98]',
                    selected
                      ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--jeffs-text)]'
                      : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)]'
                  )}
                >
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={cn(
                          'h-3.5 w-3.5',
                          idx <= level
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-[var(--jeffs-text-subtle)]/35'
                        )}
                      />
                    ))}
                  </div>
                  <span className="text-[0.6875rem] font-semibold tabular-nums">
                    {EFFORT_LABELS[level]} ({level}/3)
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Assign To */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[var(--jeffs-text)]">Assign to</label>
          <div className="flex flex-wrap gap-2">
            {activeMembers.map((member) => {
              const selected = assignedMemberId === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setAssignedMemberId(member.id)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-full border pl-1.5 pr-3 text-xs font-semibold transition cursor-pointer',
                    selected
                      ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
                      : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text)]'
                  )}
                >
                  <MemberAvatar member={member} size="xs" />
                  <span>{member.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAssignedMemberId(null)}
              className={cn(
                'inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold transition cursor-pointer',
                assignedMemberId === null
                  ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
                  : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)]'
              )}
            >
              Anyone
            </button>
          </div>
        </div>

        {/* Progressive Disclosure: Notes & Checklist Sub-steps */}
        <div className="rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)]">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="flex min-h-12 w-full items-center justify-between px-3.5 text-left text-sm font-semibold text-[var(--jeffs-text)] cursor-pointer"
          >
            <span>
              Notes &amp; Checklist Steps
              {substeps.length > 0 && (
                <span className="ml-1.5 text-xs font-bold text-[var(--linis-teal)] tabular-nums">
                  ({substeps.length})
                </span>
              )}
            </span>
            <ChevronDown
              className={cn('h-4 w-4 text-[var(--jeffs-text-muted)] transition-transform', showDetails && 'rotate-180')}
            />
          </button>

          {showDetails && (
            <div className="space-y-3 border-t border-[var(--jeffs-border)] px-3.5 pb-3.5 pt-3">
              <div className="space-y-1">
                <label htmlFor="linis-chore-note" className="text-xs font-semibold text-[var(--jeffs-text-muted)]">
                  Quick Note (optional)
                </label>
                <textarea
                  id="linis-chore-note"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Use mild cleaner on glass cooktop"
                  className="linis-input resize-none"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="linis-chore-step" className="text-xs font-semibold text-[var(--jeffs-text-muted)]">
                  Checklist Sub-Steps
                </label>
                {substeps.length > 0 && (
                  <ul className="space-y-1.5">
                    {substeps.map((step) => (
                      <li
                        key={step.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-3 py-2 text-xs"
                      >
                        <span className="min-w-0 flex-1 break-words font-medium text-[var(--jeffs-text)]">
                          {step.text}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove step ${step.text}`}
                          onClick={() =>
                            setSubsteps((prev) => prev.filter((s) => s.id !== step.id))
                          }
                          className="shrink-0 text-[var(--jeffs-text-subtle)] hover:text-[var(--jeffs-danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    id="linis-chore-step"
                    type="text"
                    value={newStepText}
                    onChange={(e) => setNewStepText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubstep();
                      }
                    }}
                    placeholder="Add step (e.g., Empty liner)"
                    className="linis-input min-w-0 flex-1"
                  />
                  <Button
                    variant="secondary"
                    onClick={handleAddSubstep}
                    disabled={!newStepText.trim()}
                    className="shrink-0"
                    aria-label="Add checklist step"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Toggles */}
        <div className="divide-y divide-[var(--jeffs-border)] rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3.5">
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--jeffs-text)]">Rotate turns</p>
              <p className="text-xs text-[var(--jeffs-text-muted)]">
                Include in automatic fairness balancing
              </p>
            </div>
            <Toggle
              checked={rotateAssignment}
              onChange={setRotateAssignment}
              label="Rotate turns"
            />
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--jeffs-text)]">Reminders</p>
              <p className="text-xs text-[var(--jeffs-text-muted)]">
                Include in your calm daily check-in
              </p>
            </div>
            <Toggle
              checked={reminderEnabled}
              onChange={setReminderEnabled}
              label="Chore reminders"
            />
          </div>
        </div>

        {/* Delete confirmation when editing */}
        {editingChore && onDelete && (
          <div className="pt-1">
            {confirmDelete ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--jeffs-danger-soft)] p-3">
                <span className="text-xs font-semibold text-[var(--jeffs-danger)]">
                  Delete this chore?
                </span>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      onDelete(editingChore.id);
                      onClose();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--jeffs-text-muted)] hover:text-[var(--jeffs-danger)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete chore
              </button>
            )}
          </div>
        )}
      </div>
      {confirmDiscard && (
        <Sheet open title="Discard chore changes?" onClose={() => setConfirmDiscard(false)}>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setConfirmDiscard(false)}>Keep editing</Button>
            <Button variant="danger" onClick={onClose}>Discard changes</Button>
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}
