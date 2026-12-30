import React from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Link2,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  Share2,
  Trash2,
} from 'lucide-react';
import { Badge, Button } from '@jeffs/ui';
import { computeHouseholdFairness } from '../choreEngine';
import { buildJoinInviteUrl } from '../syncClient';
import { normalizeHouseholdKey } from '../syncEngine';
import {
  MEMBER_COLORS,
  type Chore,
  type CompletionLog,
  type HouseholdSyncState,
  type Member,
} from '../types';
import { MemberAvatar } from './RoomIcon';
import { Sheet } from './Sheet';

interface HouseholdViewProps {
  chores: Chore[];
  members: Member[];
  logs: CompletionLog[];
  syncState: HouseholdSyncState;
  onAddMember: (name: string, role: string, color: string) => void;
  onUpdateMember: (id: string, name: string, role: string, color: string) => void;
  onRemoveMember: (id: string) => void;
  onSelectSelf: (id: string) => void;
  onAutoBalance: () => void;
  onEnableLiveSync: () => Promise<string | null>;
  onJoinLiveSync: (key: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
  onDisconnectSync: (deleteCloud: boolean) => Promise<void>;
  onNotify: (message: string) => void;
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function HouseholdView({
  chores,
  members,
  logs,
  syncState,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onSelectSelf,
  onAutoBalance,
  onEnableLiveSync,
  onJoinLiveSync,
  onSyncNow,
  onDisconnectSync,
  onNotify,
}: HouseholdViewProps) {
  const activeMembers = members.filter((m) => !m.deletedAt);
  const activeChores = chores.filter((c) => !c.deletedAt);

  const [memberSheetOpen, setMemberSheetOpen] = React.useState(false);
  const [editingMember, setEditingMember] = React.useState<Member | null>(null);
  const [nameInput, setNameInput] = React.useState('');
  const [roleInput, setRoleInput] = React.useState('Partner');
  const [colorInput, setColorInput] = React.useState(MEMBER_COLORS[1]);

  const [inviteSheetOpen, setInviteSheetOpen] = React.useState(false);
  const [joinSheetOpen, setJoinSheetOpen] = React.useState(false);
  const [leaveSheetOpen, setLeaveSheetOpen] = React.useState(false);
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('');
  const [joinInput, setJoinInput] = React.useState('');
  const [joinError, setJoinError] = React.useState('');
  const [busyAction, setBusyAction] = React.useState(false);
  const [copiedType, setCopiedType] = React.useState<'code' | 'link' | null>(null);

  const fairness = computeHouseholdFairness(activeMembers, logs, activeChores);
  const householdKey = syncState.householdKey ?? '';
  const hasIdentity = activeMembers.some((member) => member.isSelf);
  const inviteUrl = householdKey ? buildJoinInviteUrl(householdKey) : '';

  React.useEffect(() => {
    if (!inviteSheetOpen || !inviteUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#152C26', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [inviteSheetOpen, inviteUrl]);

  const openAddMember = () => {
    setEditingMember(null);
    setNameInput('');
    setRoleInput('Roommate');
    setColorInput(MEMBER_COLORS[activeMembers.length % MEMBER_COLORS.length]);
    setMemberSheetOpen(true);
  };

  const openEditMember = (member: Member) => {
    setEditingMember(member);
    setNameInput(member.name);
    setRoleInput(member.role);
    setColorInput(member.color);
    setMemberSheetOpen(true);
  };

  const handleSaveMember = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    if (editingMember) {
      onUpdateMember(editingMember.id, trimmed, roleInput.trim() || 'Member', colorInput);
    } else {
      onAddMember(trimmed, roleInput.trim() || 'Member', colorInput);
    }
    setMemberSheetOpen(false);
  };

  const handleEnableSync = async () => {
    setBusyAction(true);
    try {
      const key = await onEnableLiveSync();
      if (key) {
        setInviteSheetOpen(true);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinSubmit = async () => {
    const normalized = normalizeHouseholdKey(joinInput);
    if (!normalized) {
      setJoinError('Enter a valid LINIS-XXXX-XXXX-XXXX-XXXX code.');
      return;
    }
    setJoinError('');
    setBusyAction(true);
    try {
      await onJoinLiveSync(normalized);
      setJoinInput('');
      setJoinSheetOpen(false);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join household.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopy = async (value: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
      onNotify(type === 'code' ? 'Household key copied' : 'Invite link copied');
    } catch {
      onNotify('Select the text to copy manually');
    }
  };

  const handleNativeShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Join our household in Linis',
          text: `Join our synced cleaning schedule in Linis!\n\nCode: ${householdKey}\nLink: ${inviteUrl}`,
        });
      } else {
        await handleCopy(inviteUrl, 'link');
      }
    } catch {
      // cancelled
    }
  };

  const statusTone =
    !syncState.enabled
      ? 'neutral'
      : syncState.status === 'synced'
        ? 'accent'
        : syncState.status === 'syncing'
          ? 'accent'
          : 'warning';

  const statusLabel = !syncState.enabled
    ? 'Local-Only · On this device'
    : syncState.status === 'syncing'
      ? 'Syncing…'
      : syncState.status === 'offline'
        ? 'Offline · Will sync when online'
        : syncState.status === 'error'
          ? 'Sync paused · Retry'
          : `Live Sync · ${formatRelativeTime(syncState.lastSyncedAt)}`;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <h1 className="font-display text-[1.375rem] font-extrabold tracking-tight text-[var(--jeffs-text)]">
            Household &amp; Sharing
          </h1>
          <p className="text-[0.78125rem] text-[var(--jeffs-text-muted)] tabular-nums">
            {activeMembers.length} {activeMembers.length === 1 ? 'Member' : 'Members'}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={openAddMember} className="shrink-0">
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>

      {/* Member Avatar Strip */}
      <section className="linis-card p-4">
        <div className="flex items-start justify-around gap-2 overflow-x-auto no-scrollbar">
          {activeMembers.map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() => openEditMember(member)}
              className="flex min-w-[74px] flex-col items-center gap-1.5 rounded-2xl p-2 transition hover:bg-[var(--jeffs-surface-muted)]/60 cursor-pointer active:scale-95"
            >
              <MemberAvatar member={member} size="lg" />
              <div className="text-center">
                <p className="text-[0.8125rem] font-bold text-[var(--jeffs-text)] leading-tight truncate max-w-[82px]">
                  {member.name}
                </p>
                <p className="text-[0.6875rem] text-[var(--jeffs-text-muted)] leading-tight truncate max-w-[82px]">
                  {member.isSelf ? 'You' : member.role === 'You' ? 'Member' : member.role}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
      {!hasIdentity && activeMembers.length > 0 && (
        <p className="text-sm text-[var(--jeffs-text-muted)]">Select your name above and choose “Use as my profile” to receive completion credit.</p>
      )}

      {/* Contribution & Fairness Stats */}
      <section className="linis-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[0.9375rem] font-bold text-[var(--jeffs-text)]">
            Chore contribution &amp; fairness stats
          </h2>
          <button
            type="button"
            onClick={onAutoBalance}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-[var(--linis-mint-soft)] px-2.5 text-[0.6875rem] font-bold text-[var(--linis-teal)] cursor-pointer active:scale-95"
          >
            <Scale className="h-3 w-3" />
            Balance
          </button>
        </div>

        <div className="space-y-4">
          {fairness.map(({ member, completedCount, sharePct, nextTurnHint }) => (
            <div key={member.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <MemberAvatar member={member} size="sm" />
                  <div className="min-w-0">
                    <p className="text-[0.875rem] font-bold text-[var(--jeffs-text)] leading-tight truncate">
                      {member.name}
                    </p>
                    <p className="text-[0.71875rem] text-[var(--jeffs-text-muted)] tabular-nums">
                      {completedCount} {completedCount === 1 ? 'chore' : 'chores'} completed
                    </p>
                  </div>
                </div>
                <span className="font-display text-[0.9375rem] font-extrabold text-[var(--jeffs-text)] tabular-nums shrink-0">
                  {sharePct}%
                </span>
              </div>
              <div className="linis-progress-track">
                <div className="linis-progress-fill" style={{ width: `${sharePct}%` }} />
              </div>
              {nextTurnHint && (
                <p className="text-[0.71875rem] font-medium text-[var(--linis-amber)] line-clamp-1">
                  {nextTurnHint}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* REAL Live Household Sync Card */}
      <section className="linis-card p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {syncState.enabled ? (
              <Cloud className="h-4 w-4 shrink-0 text-[var(--linis-teal)]" />
            ) : (
              <CloudOff className="h-4 w-4 shrink-0 text-[var(--jeffs-text-subtle)]" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--jeffs-text)]">
                {syncState.enabled ? 'Live Household Sync' : 'Local-Only Household'}
              </p>
              <p className="text-[0.71875rem] text-[var(--jeffs-text-muted)]">
                {syncState.enabled
                  ? 'Changes merge automatically across devices — no login needed.'
                  : 'Sync rooms, chores & done logs live with a private invite key.'}
              </p>
            </div>
          </div>
          <Badge tone={statusTone} className="shrink-0 whitespace-nowrap text-[0.65625rem]">
            {statusLabel.split(' · ')[0]}
          </Badge>
        </div>

        {!syncState.enabled ? (
          <>
            {syncState.lastError && <p role="status" className="text-xs text-[var(--jeffs-text-muted)]">{syncState.lastError}</p>}
            <Button
              fullWidth
              className="linis-cta-teal"
              disabled={busyAction}
              onClick={() => void handleEnableSync()}
            >
              <Cloud className="h-4 w-4" />
              {busyAction ? 'Starting Sync…' : 'Enable Live Household Sync'}
            </Button>
            <Button
              fullWidth
              variant="outline"
              onClick={() => {
                setJoinError('');
                setJoinSheetOpen(true);
              }}
            >
              <QrCode className="h-4 w-4" />
              Join Synced Household
            </Button>
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-xl bg-[var(--jeffs-bg)] px-3 py-2 text-xs">
              <span className="font-mono font-semibold text-[var(--jeffs-text)] truncate">
                {householdKey}
              </span>
              <span className="ml-2 shrink-0 text-[var(--jeffs-text-muted)] tabular-nums">
                {formatRelativeTime(syncState.lastSyncedAt)}
              </span>
            </div>

            {syncState.lastError && syncState.status === 'error' && (
              <p className="text-xs font-medium text-[var(--linis-amber)]">{syncState.lastError}</p>
            )}

            <Button
              fullWidth
              className="linis-cta-teal"
              onClick={() => setInviteSheetOpen(true)}
            >
              <QrCode className="h-4 w-4" />
              Invite / Show QR Code
            </Button>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={syncState.status === 'syncing'}
                onClick={() => void onSyncNow()}
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`}
                />
                Sync Now
              </Button>
              <Button variant="outline" onClick={() => setLeaveSheetOpen(true)}>
                <LogOut className="h-4 w-4" />
                Leave Sync
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Add / Edit Member Sheet */}
      <Sheet
        open={memberSheetOpen}
        title={editingMember ? 'Edit Member' : 'Add Household Member'}
        subtitle="Track fair turns with zero forced accounts."
        onClose={() => setMemberSheetOpen(false)}
        footer={
          <Button
            fullWidth
            className="linis-cta-teal"
            disabled={!nameInput.trim()}
            onClick={handleSaveMember}
          >
            {editingMember ? 'Save Member' : 'Add Member'}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="linis-member-name" className="text-xs font-bold text-[var(--jeffs-text)]">Name</label>
            <input
              id="linis-member-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g., Maria, Ate Ana, Lucas"
              className="linis-input"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="linis-member-role" className="text-xs font-bold text-[var(--jeffs-text)]">Role</label>
            <input
              id="linis-member-role"
              type="text"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="e.g., Partner, Roommate, Helper"
              className="linis-input"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--jeffs-text)]">Badge Color</label>
            <div className="flex flex-wrap gap-2.5">
              {MEMBER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  onClick={() => setColorInput(color)}
                  className="flex h-9 w-9 items-center justify-center rounded-full cursor-pointer transition active:scale-95"
                  style={{
                    backgroundColor: color,
                    outline: colorInput === color ? '3px solid var(--linis-teal)' : 'none',
                    outlineOffset: '2px',
                  }}
                >
                  {colorInput === color && <Check className="h-4 w-4 text-white stroke-[3]" />}
                </button>
              ))}
            </div>
          </div>

          {editingMember && !editingMember.isSelf && (
            <Button variant="outline" onClick={() => {
              onSelectSelf(editingMember.id);
              setMemberSheetOpen(false);
            }}>Use as my profile</Button>
          )}
          {editingMember && !editingMember.isSelf && activeMembers.length > 1 && (
            <button
              type="button"
              onClick={() => {
                onRemoveMember(editingMember.id);
                setMemberSheetOpen(false);
              }}
              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-[var(--jeffs-text-muted)] hover:text-[var(--jeffs-danger)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove member
            </button>
          )}
        </div>
      </Sheet>

      {/* Invite / QR Code Sheet */}
      <Sheet
        open={inviteSheetOpen}
        title="Invite to Your Household"
        subtitle="Scan the QR or share the private key. No login required."
        onClose={() => setInviteSheetOpen(false)}
        footer={
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => void handleCopy(inviteUrl, 'link')}
            >
              {copiedType === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              {copiedType === 'link' ? 'Copied' : 'Copy Link'}
            </Button>
            <Button className="flex-1 linis-cta-teal" onClick={() => void handleNativeShare()}>
              <Share2 className="h-4 w-4" />
              Share
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {qrDataUrl && (
            <div className="flex justify-center">
              <div className="rounded-2xl border border-[var(--jeffs-border)] bg-white p-3 shadow-xs">
                <img
                  src={qrDataUrl}
                  alt="Household sync QR code"
                  className="h-48 w-48"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[var(--jeffs-text-muted)]">
              Private Household Key
            </label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={householdKey}
                onFocus={(e) => e.currentTarget.select()}
                className="linis-input min-w-0 flex-1 font-mono text-xs tracking-wide"
              />
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                onClick={() => void handleCopy(householdKey, 'code')}
              >
                {copiedType === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-[0.71875rem] text-[var(--jeffs-text-muted)] leading-relaxed">
              Anyone with this key can view and update your shared chores. Keep it private to your household.
            </p>
          </div>
        </div>
      </Sheet>

      {/* Join Synced Household Sheet */}
      <Sheet
        open={joinSheetOpen}
        title="Join Synced Household"
        subtitle="Paste the LINIS-... key shared by your partner or roommate."
        onClose={() => setJoinSheetOpen(false)}
        footer={
          <Button
            fullWidth
            className="linis-cta-teal"
            disabled={busyAction || !joinInput.trim()}
            onClick={() => void handleJoinSubmit()}
          >
            {busyAction ? 'Connecting…' : 'Join & Sync Now'}
          </Button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[var(--jeffs-text-muted)] leading-relaxed">
            Joining pulls the household&apos;s rooms, chores, members, and activity history and keeps this device synced automatically.
          </p>
          <input
            type="text"
            aria-label="Household invite code"
            value={joinInput}
            onChange={(e) => {
              setJoinInput(e.target.value);
              if (joinError) setJoinError('');
            }}
            placeholder="LINIS-XXXX-XXXX-XXXX-XXXX"
            className="linis-input font-mono text-xs uppercase tracking-wide"
          />
          {joinError && (
            <p className="text-xs font-semibold text-[var(--jeffs-danger)]">{joinError}</p>
          )}
        </div>
      </Sheet>

      {/* Leave / Delete Cloud Copy Sheet */}
      <Sheet
        open={leaveSheetOpen}
        title="Stop Live Sync?"
        subtitle="Choose whether to keep the cloud copy for other members or delete it."
        onClose={() => setLeaveSheetOpen(false)}
      >
        <div className="space-y-3">
          <Button
            fullWidth
            variant="outline"
            onClick={() => {
              void onDisconnectSync(false);
              setLeaveSheetOpen(false);
            }}
          >
            Keep local data &amp; disconnect
          </Button>
          <Button
            fullWidth
            variant="danger"
            onClick={() => {
              void onDisconnectSync(true);
              setLeaveSheetOpen(false);
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete cloud copy &amp; disconnect
          </Button>
          <p className="text-center text-[0.71875rem] text-[var(--jeffs-text-muted)]">
            Deleting the cloud copy erases the shared copy on our server immediately while keeping your local data on this device.
          </p>
        </div>
      </Sheet>
    </div>
  );
}
