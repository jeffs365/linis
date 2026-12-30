import React from 'react';
import {
  ExternalLink,
  Heart,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Button, PickerField, Toggle, cn } from '@jeffs/ui';
import { HOME_PRESETS } from '../presets';
import { getCurrentWebVersion } from '../ota';
import type { HomePresetId, LinisSettings } from '../types';
import type { ReminderStatus } from '../notifications';
import { Sheet } from './Sheet';

interface SettingsSheetProps {
  open: boolean;
  settings: LinisSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<LinisSettings>) => void;
  onOpenRecovery: () => void;
  onApplyPreset: (presetId: HomePresetId, replace: boolean) => void;
  onReplayOnboarding: () => void;
  onResetAllData: () => void;
  reminderStatus: ReminderStatus;
  onReminderAction: () => void;
}

const REMINDER_TIME_OPTIONS = Array.from({ length: 16 }, (_, idx) => {
  const hour = 6 + idx;
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour > 12 ? hour - 12 : hour;
  return {
    value: String(hour),
    label: `${displayHour}:00 ${period}`,
  };
});

export function SettingsSheet({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onOpenRecovery,
  onApplyPreset,
  onReplayOnboarding,
  onResetAllData,
  reminderStatus,
  onReminderAction,
}: SettingsSheetProps) {
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [documentName, setDocumentName] = React.useState<'Privacy' | 'Support' | 'Terms' | null>(null);

  React.useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      setDocumentName(null);
    }
  }, [open]);

  const versionShort = getCurrentWebVersion().split('-')[0];

  return (
    <Sheet
      open={open}
      title="Settings"
      subtitle="Zero ads. Sync only when you choose."
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Display Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--jeffs-text)]">Your name</label>
          <input
            type="text"
            value={settings.userName}
            onChange={(e) => onUpdateSettings({ userName: e.target.value })}
            placeholder="Your name"
            className="linis-input"
          />
          <p className="text-[0.6875rem] text-[var(--jeffs-text-muted)]">
            Shown on your Today greeting: Mabuhay, {settings.userName || 'friend'}!
          </p>
        </div>

        {/* Appearance */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
            Appearance
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(['system', 'light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ theme: mode })}
                className={cn(
                  'min-h-10 rounded-xl border text-xs font-bold capitalize transition cursor-pointer',
                  settings.theme === mode
                    ? 'border-[var(--linis-teal)] bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]'
                    : 'border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-[var(--jeffs-text-muted)]'
                )}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3.5 py-3">
            <div>
              <p className="text-sm font-semibold text-[var(--jeffs-text)]">Large Text Size</p>
              <p className="text-xs text-[var(--jeffs-text-muted)]">
                Slightly larger typography for easy reading
              </p>
            </div>
            <Toggle
              checked={settings.largeText}
              onChange={(checked) => onUpdateSettings({ largeText: checked })}
              label="Large Text Size"
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <Volume2 className="h-4 w-4 text-[var(--linis-teal)]" />
              <div>
                <p className="text-sm font-semibold text-[var(--jeffs-text)]">Focus Timer Chime</p>
                <p className="text-xs text-[var(--jeffs-text-muted)]">
                  Soft sound when a chore timer finishes
                </p>
              </div>
            </div>
            <Toggle
              checked={settings.timerSoundEnabled}
              onChange={(checked) => onUpdateSettings({ timerSoundEnabled: checked })}
              label="Focus Timer Chime"
            />
          </div>
        </div>

        {/* Daily Reminder */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
            Gentle Check-In Reminder
          </p>
          <div className="rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3.5 py-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[var(--jeffs-text)]">Daily Reminder</p>
                <p className="text-xs text-[var(--jeffs-text-muted)]">
                    {reminderStatus === 'web' ? 'Available in the Android and iOS apps.' : {
                      off: 'Paused automatically during Vacation Mode.',
                      paused: 'Paused during Vacation Mode.',
                      checking: 'Checking Android and iOS reminder settings…',
                      permission: 'Blocked by device notification permissions.',
                      exact: 'Blocked until Android allows alarms and reminders.',
                      scheduled: 'Scheduled on this device.',
                      'no-chores': 'No upcoming chores with reminders enabled.',
                      error: 'Could not schedule reminders. Try again.',
                    }[reminderStatus]}
                </p>
              </div>
              <Toggle
                checked={settings.dailyReminderEnabled && reminderStatus !== 'web'}
                disabled={reminderStatus === 'web'}
                onChange={(checked) => {
                  onUpdateSettings({ dailyReminderEnabled: checked });
                  if (checked && reminderStatus === 'off') onReminderAction();
                }}
                label="Daily Reminder"
              />
            </div>

            {settings.dailyReminderEnabled && reminderStatus !== 'web' && (
              <div className="border-t border-[var(--jeffs-border)] pt-3">
                <label className="mb-1.5 block text-xs font-semibold text-[var(--jeffs-text-muted)]">
                  Reminder Time
                </label>
                <PickerField
                  value={String(settings.dailyReminderHour)}
                  onChange={(val) =>
                    onUpdateSettings({ dailyReminderHour: Number(val), dailyReminderMinute: 0 })
                  }
                  title="Daily reminder time"
                  columns={2}
                  options={REMINDER_TIME_OPTIONS}
                />
                {(reminderStatus === 'permission' || reminderStatus === 'exact' || reminderStatus === 'error') && (
                  <div className="mt-2 space-y-2">
                    {reminderStatus === 'permission' && (
                      <p className="text-xs text-[var(--jeffs-text-muted)]">
                        If you previously denied access, allow Linis notifications in your device settings.
                      </p>
                    )}
                    <Button size="sm" variant="outline" onClick={onReminderAction}>
                      {reminderStatus === 'exact' ? 'Open Android alarm settings' : reminderStatus === 'permission' ? 'Allow notifications' : 'Retry scheduling'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick Recovery Link */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenRecovery();
          }}
          className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-[var(--jeffs-border)] bg-[var(--linis-mint-soft)]/60 px-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Heart className="h-4 w-4 text-[var(--linis-teal)]" />
            <span className="text-sm font-bold text-[var(--jeffs-text)]">
              Recovery &amp; Vacation Mode
            </span>
          </div>
          <span className="text-xs font-semibold text-[var(--linis-teal)]">Open</span>
        </button>

        {/* Home Presets */}
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--jeffs-text-muted)]">
            Reset to Home Preset
          </p>
          <div className="grid grid-cols-2 gap-2">
            {HOME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyPreset(preset.id, true);
                  onClose();
                }}
                className="min-h-10 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-3 text-xs font-semibold text-[var(--jeffs-text)] cursor-pointer hover:border-[var(--linis-teal)]/50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Replay Setup / Onboarding */}
        <button
          type="button"
          onClick={() => {
            onClose();
            onReplayOnboarding();
          }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] text-xs font-semibold text-[var(--jeffs-text)] cursor-pointer hover:border-[var(--linis-teal)]/45"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--linis-teal)]" />
          Replay First-Run Setup
        </button>

        {/* More Free Tools by jeffs.ph */}
        <a
          href="https://jeffs.ph/#apps"
          target="_blank"
          rel="noreferrer"
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-[var(--jeffs-border)] bg-[var(--jeffs-bg)] px-4 py-3 text-left transition hover:border-[var(--linis-teal)]/45"
        >
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--jeffs-text)]">
              More Free Tools by jeffs.ph
            </p>
            <p className="text-xs text-[var(--jeffs-text-muted)]">
              Explore all offline-first, ad-free apps at jeffs.ph
            </p>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-[var(--linis-teal)]" />
        </a>

        {/* Privacy / Support / Terms */}
        <div className="flex items-center justify-center gap-4 text-xs font-semibold text-[var(--linis-teal)]">
          {(['Privacy', 'Support', 'Terms'] as const).map((name) => (
            <button key={name} type="button" onClick={() => setDocumentName(name)} className="min-h-11 hover:underline">
              {name}
            </button>
          ))}
        </div>
        {documentName && (
          <Sheet open title={documentName} onClose={() => setDocumentName(null)}>
            <iframe
              className="h-[65dvh] w-full rounded-xl bg-[#F6F5F0]"
              src={`/${documentName.toLowerCase()}/index.html`}
              title={`Linis ${documentName}`}
              sandbox="allow-top-navigation-by-user-activation"
            />
          </Sheet>
        )}

        {/* Reset All Local Data */}
        <div className="border-t border-[var(--jeffs-border)] pt-4">
          {confirmReset ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--jeffs-danger-soft)] p-3">
              <span className="text-xs font-semibold text-[var(--jeffs-danger)]">
                Reset all local data?
              </span>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                    onClose();
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--jeffs-border)] text-xs font-semibold text-[var(--jeffs-danger)] cursor-pointer hover:bg-[var(--jeffs-danger-soft)]/50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset all local data
            </button>
          )}
          <p className="mt-3 text-center text-[0.6875rem] text-[var(--jeffs-text-subtle)] tabular-nums">
            Linis · Version {versionShort} · jeffs.ph
          </p>
        </div>
      </div>
    </Sheet>
  );
}
