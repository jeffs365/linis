import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppFrame, Button, cn } from '@jeffs/ui';
import { HOME_PRESETS } from '../presets';
import { normalizeHouseholdKey } from '../syncEngine';
import {
  ENERGY_CONFIG,
  type EnergyMode,
  type HomePresetId,
} from '../types';
import { LinisLogo } from './LinisLogo';

interface OnboardingFlowProps {
  initialJoinKey?: string | null;
  onExitPreview?: () => void;
  onComplete: (params: {
    userName: string;
    presetId: HomePresetId | 'blank';
    extraMembers: { name: string; role: string }[];
    energyMode: EnergyMode;
  }) => void;
  onJoinSyncedHousehold: (params: { userName: string; householdKey: string }) => Promise<void>;
}

export function OnboardingFlow({
  initialJoinKey,
  onExitPreview,
  onComplete,
  onJoinSyncedHousehold,
}: OnboardingFlowProps) {
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [userName, setUserName] = React.useState('');
  const [presetId, setPresetId] = React.useState<HomePresetId | 'blank'>('1br');
  const [energyMode, setEnergyMode] = React.useState<EnergyMode>('normal');
  const [extraMembers, setExtraMembers] = React.useState<{ name: string; role: string }[]>([]);
  const [newMemberName, setNewMemberName] = React.useState('');
  const [newMemberRole, setNewMemberRole] = React.useState('Partner');

  const [showJoin, setShowJoin] = React.useState(Boolean(initialJoinKey));
  const [joinKeyInput, setJoinKeyInput] = React.useState(initialJoinKey ?? '');
  const [joinBusy, setJoinBusy] = React.useState(false);
  const [joinError, setJoinError] = React.useState('');

  React.useEffect(() => {
    if (initialJoinKey) {
      setShowJoin(true);
      setJoinKeyInput(initialJoinKey);
    }
  }, [initialJoinKey]);

  const handleJoin = async () => {
    const normalized = normalizeHouseholdKey(joinKeyInput);
    if (!normalized) {
      setJoinError('Enter a valid LINIS-XXXX-XXXX-XXXX-XXXX code.');
      return;
    }
    setJoinError('');
    setJoinBusy(true);
    try {
      await onJoinSyncedHousehold({
        userName: userName.trim() || 'Member',
        householdKey: normalized,
      });
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join household right now.');
    } finally {
      setJoinBusy(false);
    }
  };

  const handleAddMember = () => {
    const trimmed = newMemberName.trim();
    if (!trimmed) return;
    setExtraMembers((prev) => [...prev, { name: trimmed, role: newMemberRole }]);
    setNewMemberName('');
    setNewMemberRole('Roommate');
  };

  return (
    <AppFrame>
      <div className="safe-top flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-y-contain px-5 pt-6 pb-safe-6">
        {/* Progress Dots */}
        <div className="mb-6 flex items-center justify-between">
          <LinisLogo size="sm" />
          {onExitPreview && <Button size="sm" variant="outline" onClick={onExitPreview}>Close preview</Button>}
          <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  s === step
                    ? 'w-6 bg-[var(--linis-teal)]'
                    : s < step
                      ? 'w-3 bg-[var(--linis-teal)]/45'
                      : 'w-3 bg-[var(--jeffs-border)]'
                )}
              />
            ))}
          </div>
        </div>
        {onExitPreview && <p className="mb-3 text-xs text-[var(--jeffs-text-muted)]">Setup preview · Your household data is kept.</p>}

        {/* STEP 1 — Welcome + Name + Optional Join */}
        {step === 1 && (
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-2 pt-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--linis-mint-soft)] px-3 py-1 text-xs font-bold text-[var(--linis-teal)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Zero ads · Zero guilt
                </span>
                <h1 className="font-display text-[1.875rem] font-extrabold tracking-tight text-[var(--jeffs-text)] leading-[1.12]">
                  A calmer way to care for your home.
                </h1>
                <p className="text-[0.90625rem] text-[var(--jeffs-text-muted)] leading-relaxed">
                  Realistic daily plans, gentle resets when life gets busy, and optional live sync for your household.
                </p>
              </div>

              <div className="linis-card p-4 space-y-2">
                <label htmlFor="linis-onboarding-name" className="text-xs font-bold text-[var(--jeffs-text)]">
                  What should we call you?
                </label>
                <input
                  id="linis-onboarding-name"
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="e.g., Jeff, Maria, Alex"
                  className="linis-input"
                />
              </div>

              {/* Optional Join Synced Household Card */}
              {!onExitPreview && <div className="linis-card p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowJoin((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
                      <Cloud className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--jeffs-text)]">
                        Joining a synced household?
                      </p>
                      <p className="text-xs text-[var(--jeffs-text-muted)]">
                        Paste a LINIS-... code from your partner
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[var(--linis-teal)]">
                    {showJoin ? 'Hide' : 'Join'}
                  </span>
                </button>

                {showJoin && (
                  <div className="space-y-2.5 border-t border-[var(--jeffs-border)] pt-3">
                    <input
                      type="text"
                      aria-label="Household invite code"
                      value={joinKeyInput}
                      onChange={(e) => {
                        setJoinKeyInput(e.target.value);
                        if (joinError) setJoinError('');
                      }}
                      placeholder="LINIS-XXXX-XXXX-XXXX-XXXX"
                      className="linis-input font-mono text-xs uppercase tracking-wide"
                    />
                    {joinError && (
                      <p className="text-xs font-semibold text-[var(--jeffs-danger)]">{joinError}</p>
                    )}
                    <Button
                      fullWidth
                      variant="secondary"
                      disabled={joinBusy || !joinKeyInput.trim()}
                      onClick={() => void handleJoin()}
                    >
                      {joinBusy ? 'Connecting…' : 'Join Synced Household'}
                    </Button>
                  </div>
                )}
              </div>}
            </div>

            <Button
              fullWidth
              size="lg"
              className="linis-cta-teal"
              onClick={() => setStep(2)}
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* STEP 2 — Pick Home Preset */}
        {step === 2 && (
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-display text-[1.5rem] font-extrabold tracking-tight text-[var(--jeffs-text)] leading-tight">
                  Pick your home setup
                </h1>
                <p className="text-[0.84375rem] text-[var(--jeffs-text-muted)]">
                  Start with realistic rooms and chores in one tap—edit anything anytime.
                </p>
              </div>

              <div className="space-y-2.5">
                {HOME_PRESETS.map((preset) => {
                  const selected = presetId === preset.id;
                  const choreCount = preset.rooms.reduce((sum, r) => sum + r.chores.length, 0);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPresetId(preset.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer active:scale-[0.99]',
                        selected
                          ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)]/70 shadow-xs'
                          : 'border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] hover:border-[var(--linis-teal)]/40'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-[0.96875rem] font-bold text-[var(--jeffs-text)]">
                          {preset.label}
                        </p>
                        <p className="text-xs text-[var(--jeffs-text-muted)] leading-snug">
                          {preset.description}
                        </p>
                        <p className="mt-1 text-[0.6875rem] font-semibold text-[var(--linis-teal)] tabular-nums">
                          {preset.rooms.length} rooms · {choreCount} chores
                        </p>
                      </div>
                      <span
                        className={cn(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                          selected
                            ? 'border-[var(--linis-teal)] bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                            : 'border-[var(--jeffs-border)]'
                        )}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setPresetId('blank')}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition cursor-pointer active:scale-[0.99]',
                    presetId === 'blank'
                      ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)]/70'
                      : 'border-[var(--jeffs-border)] bg-[var(--jeffs-surface)]'
                  )}
                >
                  <div>
                    <p className="font-display text-[0.96875rem] font-bold text-[var(--jeffs-text)]">
                      Start Blank
                    </p>
                    <p className="text-xs text-[var(--jeffs-text-muted)]">
                      Build your own custom rooms from scratch.
                    </p>
                  </div>
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                      presetId === 'blank'
                        ? 'border-[var(--linis-teal)] bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                        : 'border-[var(--jeffs-border)]'
                    )}
                  >
                    {presetId === 'blank' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Button variant="outline" size="lg" aria-label="Back to welcome" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button
                fullWidth
                size="lg"
                className="linis-cta-teal"
                onClick={() => setStep(3)}
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3 — Rhythm + Optional Household Members */}
        {step === 3 && (
          <div className="flex flex-1 flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="font-display text-[1.5rem] font-extrabold tracking-tight text-[var(--jeffs-text)] leading-tight">
                  Your daily rhythm
                </h1>
                <p className="text-[0.84375rem] text-[var(--jeffs-text-muted)]">
                  Pick your default pace and add anyone sharing chores (optional).
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
                  Default Energy Budget
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'normal', 'deep'] as EnergyMode[]).map((mode) => {
                    const active = energyMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setEnergyMode(mode)}
                        className={cn(
                          'min-h-12 rounded-2xl border px-2 text-xs font-bold transition cursor-pointer tabular-nums',
                          active
                            ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
                            : 'border-[var(--jeffs-border)] bg-[var(--jeffs-surface)] text-[var(--jeffs-text-muted)]'
                        )}
                      >
                        {ENERGY_CONFIG[mode].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="linis-card p-4 space-y-3">
                <div>
                  <p className="text-sm font-bold text-[var(--jeffs-text)]">
                    Sharing your home? (optional)
                  </p>
                  <p className="text-xs text-[var(--jeffs-text-muted)]">
                    Stay solo, or add a partner or roommate. You can turn on live sync anytime in Household.
                  </p>
                </div>

                {extraMembers.length > 0 && (
                  <ul className="space-y-1.5">
                    {extraMembers.map((m, idx) => (
                      <li
                        key={`${m.name}-${idx}`}
                        className="flex items-center justify-between rounded-xl bg-[var(--jeffs-bg)] px-3 py-2 text-sm"
                      >
                        <span>
                          <span className="font-semibold text-[var(--jeffs-text)]">{m.name}</span>
                          <span className="ml-1.5 text-xs text-[var(--jeffs-text-muted)]">
                            {m.role}
                          </span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${m.name}`}
                          onClick={() =>
                            setExtraMembers((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[var(--jeffs-text-subtle)] hover:text-[var(--jeffs-danger)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Household member name"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddMember();
                      }
                    }}
                    placeholder="Name (e.g., Maria)"
                    className="linis-input min-w-0 flex-1"
                  />
                  <Button
                    variant="secondary"
                    onClick={handleAddMember}
                    disabled={!newMemberName.trim()}
                    className="shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Button variant="outline" size="lg" aria-label="Back to home setup" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button
                fullWidth
                size="lg"
                className="linis-cta-teal"
                onClick={() =>
                  onComplete({
                    userName: userName.trim() || 'Friend',
                    presetId,
                    extraMembers,
                    energyMode,
                  })
                }
              >
                {onExitPreview ? 'Finish preview' : 'Start Calm Cleaning'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppFrame>
  );
}
