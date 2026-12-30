import { Clock, Leaf, PauseCircle, RotateCcw } from 'lucide-react';
import { Button, Toggle } from '@jeffs/ui';
import { Sheet } from './Sheet';

interface RecoverySheetProps {
  open: boolean;
  overdueCount: number;
  vacationPausedAt: string | null;
  onClose: () => void;
  onForgiveAndReset: () => void;
  onToggleVacation: (enabled: boolean) => void;
  onSnoozeOverdue: () => void;
}

export function RecoverySheet({
  open,
  overdueCount,
  vacationPausedAt,
  onClose,
  onForgiveAndReset,
  onToggleVacation,
  onSnoozeOverdue,
}: RecoverySheetProps) {
  const paused = vacationPausedAt !== null;

  return (
    <Sheet
      open={open}
      title="Recovery & Pause"
      subtitle="Zero guilt, zero red shame screens."
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Soft Sage Wash Hero */}
        <div className="linis-recovery-hero p-5 space-y-2.5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
            <Leaf className="h-5 w-5" />
          </div>
          <h2 className="font-display text-[1.375rem] font-extrabold tracking-tight text-[var(--jeffs-text)] leading-tight">
            Feeling Overwhelmed?
          </h2>
          <p className="text-[0.84375rem] text-[var(--jeffs-text-muted)] leading-relaxed">
            It&apos;s okay to take a break. No guilt, no red shame screens.
            {overdueCount > 0 && (
              <span className="font-semibold text-[var(--jeffs-text)]">
                {' '}
                {overdueCount} {overdueCount === 1 ? 'chore is' : 'chores are'} waiting gently.
              </span>
            )}
          </p>
        </div>

        {/* Forgive & Reset Action */}
        <div className="space-y-2">
          <Button
            fullWidth
            size="lg"
            className="linis-cta-teal"
            onClick={() => {
              onForgiveAndReset();
              onClose();
            }}
          >
            <RotateCcw className="h-4 w-4" />
            Forgive &amp; Reset
          </Button>
          <p className="px-1 text-center text-[0.75rem] text-[var(--jeffs-text-muted)] leading-relaxed">
            Reset all overdue chores to clean and restart with a gentle 10-minute day.
          </p>
        </div>

        {/* Vacation / Pause Mode Toggle Card */}
        <div className="linis-card flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
              <PauseCircle className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[0.90625rem] font-bold text-[var(--jeffs-text)]">
                Vacation / Pause Mode
              </p>
              <p className="mt-0.5 text-[0.75rem] text-[var(--jeffs-text-muted)] leading-snug">
                Freeze all chore decay while you are away or resting.
              </p>
            </div>
          </div>
          <Toggle
            checked={paused}
            onChange={onToggleVacation}
            label="Vacation or Pause Mode"
          />
        </div>

        {/* Snooze Overdue by 3 Days */}
        <Button
          fullWidth
          variant="outline"
          size="lg"
          onClick={() => {
            onSnoozeOverdue();
            onClose();
          }}
        >
          <Clock className="h-4 w-4 text-[var(--jeffs-text-muted)]" />
          Snooze Overdue by 3 Days
        </Button>

        {/* Grounding Quote Card */}
        <div className="rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-4 py-4 text-center">
          <p className="font-display text-[0.875rem] font-semibold italic text-[var(--jeffs-text-muted)] leading-relaxed">
            &ldquo;Your home serves you, not the other way around.&rdquo;
          </p>
        </div>
      </div>
    </Sheet>
  );
}
