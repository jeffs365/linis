import React from 'react';
import {
  Check,
  ChevronDown,
  Heart,
  ListChecks,
  PauseCircle,
  Play,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { cn } from '@jeffs/ui';
import { formatShortDate, type DailyPlan } from '../choreEngine';
import {
  ENERGY_CONFIG,
  formatWeekdaysShort,
  type Chore,
  type EnergyMode,
  type Member,
} from '../types';
import { MemberAvatar } from './RoomIcon';

interface ActiveTimer {
  choreId: string;
  choreTitle: string;
  remainingSec: number;
  totalSec: number;
}

interface TodayViewProps {
  userName: string;
  energyMode: EnergyMode;
  onChangeEnergy: (mode: EnergyMode) => void;
  plan: DailyPlan;
  members: Member[];
  vacationPausedAt: string | null;
  onResumeVacation: () => void;
  onToggleDone: (chore: Chore) => void;
  onToggleSubstep: (choreId: string, substepId: string) => void;
  onStartTimer: (chore: Chore) => void;
  activeTimer: ActiveTimer | null;
  onStopTimer: () => void;
  onOpenRecovery: () => void;
  onEditChore: (chore: Chore) => void;
  onQuickAdd: () => void;
  hasRooms: boolean;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TodayView({
  userName,
  energyMode,
  onChangeEnergy,
  plan,
  members,
  vacationPausedAt,
  onResumeVacation,
  onToggleDone,
  onToggleSubstep,
  onStartTimer,
  activeTimer,
  onStopTimer,
  onOpenRecovery,
  onEditChore,
  onQuickAdd,
  hasRooms,
}: TodayViewProps) {
  const [showExtra, setShowExtra] = React.useState(false);
  const [expandedStepsIds, setExpandedStepsIds] = React.useState<Record<string, boolean>>({});
  const memberMap = new Map(members.filter((m) => !m.deletedAt).map((m) => [m.id, m]));
  const progressPct =
    plan.totalCount > 0 ? Math.round((plan.completedCount / plan.totalCount) * 100) : 100;
  const allComplete = plan.totalCount > 0 && plan.completedCount === plan.totalCount;

  const modes: EnergyMode[] = ['low', 'normal', 'deep'];

  const toggleStepsPanel = (choreId: string) => {
    setExpandedStepsIds((prev) => ({ ...prev, [choreId]: !prev[choreId] }));
  };

  return (
    <div className="space-y-4">
      {/* Greeting */}
      <div className="space-y-0.5 pt-0.5">
        <h1 className="font-display text-[1.625rem] font-extrabold tracking-tight text-[var(--jeffs-text)] leading-tight">
          Mabuhay, {userName || 'friend'}!
        </h1>
        <p className="text-[0.8125rem] font-medium text-[var(--jeffs-text-muted)] tabular-nums">
          Today · {formatShortDate(Date.now())}
          {plan.totalMinutes > 0 && !vacationPausedAt && (
            <span> · ~{plan.totalMinutes} min left</span>
          )}
        </p>
      </div>

      {/* Vacation / Pause Banner */}
      {vacationPausedAt && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--linis-teal)]/25 bg-[var(--linis-mint-soft)] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <PauseCircle className="h-5 w-5 shrink-0 text-[var(--linis-teal)]" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--jeffs-text)]">Vacation Mode is On</p>
              <p className="text-xs text-[var(--jeffs-text-muted)]">
                Chore decay is frozen while you rest or travel.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResumeVacation}
            className="shrink-0 min-h-9 rounded-full bg-[var(--linis-teal)] px-3.5 text-xs font-bold text-white cursor-pointer active:scale-95"
          >
            Resume
          </button>
        </div>
      )}

      {/* Active Mini Focus Timer */}
      {activeTimer && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 shadow-sm linis-pop-in',
            activeTimer.remainingSec === 0
              ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)]'
              : 'border-[var(--linis-teal)]/35 bg-[var(--jeffs-surface)]'
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
              <Timer className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--jeffs-text-muted)]">
                {activeTimer.remainingSec === 0
                  ? `Time's up — tap Finish`
                  : `Focusing on ${activeTimer.choreTitle}`}
              </p>
              <p className="font-display text-lg font-extrabold text-[var(--linis-teal)] tabular-nums leading-tight">
                {activeTimer.remainingSec === 0 ? 'Done!' : formatTimer(activeTimer.remainingSec)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const target = plan.tasks
                  .concat(plan.extraDueTasks)
                  .find((t) => t.chore.id === activeTimer.choreId)?.chore;
                if (target) onToggleDone(target);
              }}
              className="min-h-9 rounded-xl linis-cta-teal px-3 text-xs font-bold cursor-pointer active:scale-95"
            >
              Finish
            </button>
            <button
              type="button"
              onClick={onStopTimer}
              aria-label="Stop timer"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Calm Daily Completion Celebration */}
      {allComplete && (
        <div className="linis-recovery-hero flex items-center gap-3.5 px-4 py-3.5 linis-pop-in">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-[0.96875rem] font-extrabold text-[var(--jeffs-text)] leading-snug">
              All done for today!
            </p>
            <p className="text-xs text-[var(--jeffs-text-muted)] leading-snug">
              Your home is cared for. Take a breath and enjoy the rest of your day.
            </p>
          </div>
        </div>
      )}

      {/* 3-Pill Energy Budget Selector */}
      <div
        role="tablist"
        aria-label="Daily energy budget"
        className="grid grid-cols-3 gap-2"
      >
        {modes.map((mode) => {
          const active = mode === energyMode;
          return (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeEnergy(mode)}
              className={cn(
                'min-h-10 min-w-0 rounded-2xl px-1.5 py-1 text-xs leading-tight font-bold transition-all cursor-pointer active:scale-[0.98] tabular-nums',
                active
                  ? 'bg-[var(--linis-teal)] text-white shadow-[0_4px_12px_rgba(15,138,120,0.28)] dark:text-[#0E1A17]'
                  : 'border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] text-[var(--jeffs-text-muted)] hover:border-[var(--linis-teal)]/40'
              )}
            >
              <span>{mode[0].toUpperCase() + mode.slice(1)}</span>{' '}
              <span className="whitespace-nowrap">({ENERGY_CONFIG[mode].shortLabel})</span>
            </button>
          );
        })}
      </div>

      {/* Main Realistic Task List Card */}
      <section className="linis-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-[0.9375rem] font-bold text-[var(--jeffs-text)]">
              Today&apos;s realistic task list
            </h2>
            <p className="text-[0.75rem] text-[var(--jeffs-text-muted)]">
              {ENERGY_CONFIG[energyMode].hint}
            </p>
          </div>
          {plan.overdueCount > 0 && (
            <span className="shrink-0 rounded-full bg-[var(--linis-amber-soft)] px-2.5 py-1 text-[0.6875rem] font-semibold text-[var(--linis-amber)] tabular-nums">
              {plan.overdueCount} gently due
            </span>
          )}
        </div>

        {plan.tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-[var(--linis-mint-soft)]/60 px-5 py-7 text-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="font-display text-[0.9375rem] font-bold text-[var(--jeffs-text)]">
              {hasRooms ? 'Your home looks fresh today!' : 'Set up your first room'}
            </p>
            <p className="text-xs text-[var(--jeffs-text-muted)] max-w-[260px]">
              {hasRooms ? 'Nothing urgent is waiting. Add a chore whenever you like.' : 'Add a room to start organizing chores.'}
            </p>
            <button
              type="button"
              onClick={onQuickAdd}
              className="mt-1 min-h-9 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 text-xs font-semibold text-[var(--linis-teal)] cursor-pointer"
            >
              {hasRooms ? '+ Add a Chore' : '+ Add a Room'}
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--jeffs-border)]">
            {plan.tasks.map(({ chore, roomName, freshness }) => {
              const done = freshness.isDoneToday;
              const isTimerActive = activeTimer?.choreId === chore.id;
              const assignee = chore.assignedMemberId ? memberMap.get(chore.assignedMemberId) : null;
              const substeps = chore.substeps ?? [];
              const stepsOpen = Boolean(expandedStepsIds[chore.id]);
              const doneSteps = substeps.filter((s) => s.done).length;
              const hasWeekdaySchedule =
                chore.scheduleMode === 'weekdays' && chore.weekdays && chore.weekdays.length > 0;

              return (
                <li
                  key={chore.id}
                  className="py-3 first:pt-1 last:pb-1 transition-all linis-pop-in"
                >
                  <div className="flex items-center gap-3">
                    {/* One-tap circular check toggle */}
                    <button
                      type="button"
                      aria-label={done ? `Undo ${chore.title}` : `Mark ${chore.title} done`}
                      onClick={() => onToggleDone(chore)}
                      className={cn(
                        'linis-complete-target flex shrink-0 items-center justify-center transition-all cursor-pointer active:scale-90',
                        done
                          ? 'linis-complete-selected text-white dark:text-[#0E1A17]'
                          : ''
                      )}
                    >
                      {done && <Check className="h-4 w-4 stroke-[2.8]" />}
                    </button>

                    {/* Title & metadata (opens edit sheet on tap) */}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onEditChore(chore)}
                        className="block w-full text-left cursor-pointer"
                      >
                        <p
                          className={cn(
                            'text-[0.90625rem] font-semibold leading-snug line-clamp-2 break-words',
                            done
                              ? 'text-[var(--jeffs-text-subtle)] line-through'
                              : 'text-[var(--jeffs-text)]'
                          )}
                        >
                          {chore.title}
                        </p>
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.75rem] text-[var(--jeffs-text-muted)] tabular-nums">
                        <span className="whitespace-nowrap">{chore.estimatedMinutes} min</span>
                        <span>·</span>
                        <span className="truncate">{roomName}</span>
                        {hasWeekdaySchedule && (
                          <>
                            <span>·</span>
                            <span className="whitespace-nowrap text-[var(--linis-teal)] font-medium">
                              {formatWeekdaysShort(chore.weekdays)}
                            </span>
                          </>
                        )}
                        {freshness.isOverdue && !done && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[var(--linis-amber)] whitespace-nowrap">
                              due {freshness.overdueDays > 0 ? `${freshness.overdueDays}d ago` : 'today'}
                            </span>
                          </>
                        )}
                        {substeps.length > 0 && !done && (
                          <button
                            type="button"
                            onClick={() => toggleStepsPanel(chore.id)}
                            className="inline-flex items-center gap-0.5 rounded-full bg-[var(--jeffs-surface-muted)] px-1.5 py-0.5 text-[0.65625rem] font-bold text-[var(--jeffs-text-muted)] cursor-pointer hover:text-[var(--linis-teal)]"
                          >
                            <ListChecks className="h-3 w-3" />
                            {doneSteps}/{substeps.length} steps
                          </button>
                        )}
                        {assignee && (
                          <MemberAvatar member={assignee} size="xs" className="ml-0.5" />
                        )}
                      </div>
                    </div>

                    {/* Right action pill */}
                    {done ? (
                      <button
                        type="button"
                        onClick={() => onToggleDone(chore)}
                        className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-[var(--linis-mint-soft)] px-2.5 text-[0.75rem] font-bold text-[var(--linis-teal)] cursor-pointer active:scale-95"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        Done
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartTimer(chore)}
                        disabled={isTimerActive}
                        className={cn(
                          'inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-3.5 text-[0.78125rem] font-bold transition cursor-pointer active:scale-95',
                          isTimerActive
                            ? 'bg-[var(--linis-mint-soft)] text-[var(--linis-teal)] ring-1 ring-[var(--linis-teal)]/40'
                            : 'linis-cta-teal'
                        )}
                      >
                        {isTimerActive ? (
                          <>
                            <Timer className="h-3.5 w-3.5" />
                            Active
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            Start
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Expanded inline sub-steps & notes */}
                  {stepsOpen && !done && (substeps.length > 0 || chore.notes) && (
                    <div className="mt-2.5 ml-10 space-y-1.5 rounded-xl bg-[var(--jeffs-bg)] p-2.5">
                      {chore.notes && (
                        <p className="text-xs italic text-[var(--jeffs-text-muted)]">
                          {chore.notes}
                        </p>
                      )}
                      {substeps.map((step) => (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => onToggleSubstep(chore.id, step.id)}
                          className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left text-xs cursor-pointer hover:bg-[var(--jeffs-surface)]"
                        >
                          <span
                            className={cn(
                              'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                              step.done
                                ? 'border-[var(--linis-teal)] bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                                : 'border-[var(--jeffs-text-subtle)]/50'
                            )}
                          >
                            {step.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                          <span
                            className={cn(
                              'min-w-0 flex-1 break-words',
                              step.done
                                ? 'text-[var(--jeffs-text-subtle)] line-through'
                                : 'text-[var(--jeffs-text)] font-medium'
                            )}
                          >
                            {step.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Calm Progress Footer */}
        {plan.totalCount > 0 && (
          <div className="space-y-2 border-t border-[var(--jeffs-border)] pt-3">
            <div className="flex items-center justify-between text-[0.75rem] font-medium">
              <span className="text-[var(--jeffs-text-muted)] tabular-nums">
                {allComplete
                  ? `All ${plan.totalCount} done — nice and calm!`
                  : `${plan.completedCount} of ${plan.totalCount} completed — keep it up!`}
              </span>
              <span className="font-bold text-[var(--linis-teal)] tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="linis-progress-track">
              <div className="linis-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {/* Optional extra due tasks disclosure */}
        {plan.extraDueTasks.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowExtra((prev) => !prev)}
              className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--jeffs-surface-muted)]/70 px-3 text-[0.75rem] font-semibold text-[var(--jeffs-text-muted)] cursor-pointer hover:text-[var(--jeffs-text)]"
            >
              <span>
                {showExtra
                  ? 'Hide extra chores'
                  : `Show ${plan.extraDueTasks.length} more due later`}
              </span>
              <ChevronDown
                className={cn('h-3.5 w-3.5 transition-transform', showExtra && 'rotate-180')}
              />
            </button>
            {showExtra && (
              <ul className="mt-2 divide-y divide-[var(--jeffs-border)]">
                {plan.extraDueTasks.map(({ chore, roomName }) => (
                  <li key={chore.id} className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      aria-label={`Mark ${chore.title} done`}
                      onClick={() => onToggleDone(chore)}
                      className="linis-complete-target flex shrink-0 items-center justify-center cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => onEditChore(chore)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-[0.84375rem] font-medium text-[var(--jeffs-text)] line-clamp-2 break-words">
                        {chore.title}
                      </p>
                      <p className="text-[0.71875rem] text-[var(--jeffs-text-muted)] tabular-nums">
                        {chore.estimatedMinutes} min · {roomName}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartTimer(chore)}
                      className="min-h-8 shrink-0 rounded-lg border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-2.5 text-[0.71875rem] font-semibold text-[var(--linis-teal)] cursor-pointer"
                    >
                      Start
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Calm Guilt-Free Recovery Button */}
      <button
        type="button"
        onClick={onOpenRecovery}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] px-4 text-[0.84375rem] font-semibold text-[var(--jeffs-text)] shadow-xs transition hover:border-[var(--linis-teal)]/40 active:scale-[0.99] cursor-pointer"
      >
        <Heart className="h-4 w-4 text-[var(--linis-teal)]" />
        <span>Forgive Overdue &amp; Reset Today</span>
      </button>
    </div>
  );
}
