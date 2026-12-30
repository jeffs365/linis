import React from 'react';
import { CalendarDays, CheckCircle2, Clock, Download, Upload } from 'lucide-react';
import { Button, cn } from '@jeffs/ui';
import { computeWeeklyCleanlinessTrend, getLocalDayKey } from '../choreEngine';
import type { Chore, CompletionLog, Member, Room } from '../types';
import { MemberAvatar } from './RoomIcon';

interface StatsViewProps {
  rooms: Room[];
  chores: Chore[];
  members: Member[];
  logs: CompletionLog[];
  dailyCleanlinessHistory: Record<string, number>;
  pausedAtMs: number | null;
  onExportCsv: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onRecoverPreviousHome?: () => void;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function formatActivityTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const now = Date.now();
  const diffMin = Math.floor((now - ms) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && getLocalDayKey(ms) === getLocalDayKey(now)) return `${diffHr}h ago`;
  const yest = getLocalDayKey(now - 86_400_000);
  if (getLocalDayKey(ms) === yest) return 'Yesterday';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function StatsView({
  rooms,
  chores,
  members,
  logs,
  dailyCleanlinessHistory,
  pausedAtMs,
  onExportCsv,
  onExportBackup,
  onRestoreBackup,
  onRecoverPreviousHome,
}: StatsViewProps) {
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [memberFilter, setMemberFilter] = React.useState<string>('all');
  const [showAllLogs, setShowAllLogs] = React.useState(false);

  const stats = computeWeeklyCleanlinessTrend(
    rooms,
    chores,
    logs,
    dailyCleanlinessHistory,
    Date.now(),
    pausedAtMs
  );

  const activeMembers = members.filter((m) => !m.deletedAt);
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const roomMap = new Map(rooms.map((r) => [r.id, r.name]));

  const sortedLogs = React.useMemo(
    () =>
      [...logs]
        .filter((l) => memberFilter === 'all' || l.memberId === memberFilter)
        .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
    [logs, memberFilter]
  );
  const visibleLogs = showAllLogs ? sortedLogs.slice(0, 40) : sortedLogs.slice(0, 6);

  // Build SVG smooth area chart coordinates
  const svgW = 320;
  const svgH = 128;
  const padX = 16;
  const padTop = 18;
  const padBottom = 14;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;

  const segments: { dayKey: string; x: number; y: number }[][] = [];
  stats.trend.forEach((point, index) => {
    if (point.pct === null) return;
    const coords = {
      dayKey: point.dayKey,
      x: padX + (index / (stats.trend.length - 1)) * plotW,
      y: padTop + (1 - point.pct / 100) * plotH,
    };
    if (index === 0 || stats.trend[index - 1].pct === null) segments.push([coords]);
    else segments.at(-1)?.push(coords);
  });
  const latestPct = stats.trend.at(-1)?.pct;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="pt-0.5">
        <h1 className="font-display text-[1.375rem] font-extrabold tracking-tight text-[var(--jeffs-text)]">
          Stats &amp; Consistency
        </h1>
        <p className="text-[0.78125rem] text-[var(--jeffs-text-muted)]">
          Calm progress — never punishing streaks.
        </p>
      </div>

      {/* Smooth Weekly Cleanliness Chart Card */}
      <section className="linis-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[0.9375rem] font-bold text-[var(--jeffs-text)]">
            Smooth weekly home cleanliness
          </h2>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--linis-mint-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--linis-teal)] tabular-nums">
              {latestPct == null ? 'No rooms tracked' : `${latestPct}% today`}
          </span>
        </div>

        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto overflow-visible"
            role="img"
            aria-label="Weekly home cleanliness trend"
          >
            <defs>
              <linearGradient id="linis-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F8A78" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#0F8A78" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map((t) => {
              const y = padTop + t * plotH;
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={svgW - padX}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeOpacity="0.08"
                  strokeDasharray="3 3"
                />
              );
            })}
            {segments.filter((segment) => segment.length > 1).map((segment) => {
              const line = buildSmoothPath(segment);
              const base = svgH - padBottom;
              return (
                <g key={segment[0].dayKey}>
                  <path d={`${line} L ${segment.at(-1)!.x} ${base} L ${segment[0].x} ${base} Z`} fill="url(#linis-area-grad)" />
                  <path d={line} fill="none" stroke="var(--linis-teal)" strokeWidth="3" strokeLinecap="round" />
                </g>
              );
            })}
            {segments.flat().map((pt) => (
              <circle
                key={pt.dayKey}
                cx={pt.x}
                cy={pt.y}
                r={pt.dayKey === stats.trend.at(-1)?.dayKey ? 5 : 3}
                fill="var(--linis-teal)"
                stroke="var(--linis-teal)"
                strokeWidth="2.2"
              />
            ))}
          </svg>
          <div className="mt-1 grid grid-cols-7 text-center text-[0.6875rem] font-medium text-[var(--jeffs-text-subtle)] tabular-nums">
            {stats.trend.map((pt, idx) => (
              <span
                key={pt.dayKey}
                className={idx === stats.trend.length - 1 ? 'font-bold text-[var(--linis-teal)]' : ''}
              >
                {pt.label}
              </span>
            ))}
          </div>
          {!stats.trend.slice(0, -1).some((point) => point.pct !== null) && (
            <p className="mt-2 text-center text-xs text-[var(--jeffs-text-muted)]">Earlier days will appear as you use Linis.</p>
          )}
        </div>

        {/* Per-room consistency bars */}
        <div className="space-y-3 border-t border-[var(--jeffs-border)] pt-3">
          {stats.roomConsistency.map(({ room, pct }) => (
            <div key={room.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[0.78125rem]">
                <span className="font-semibold text-[var(--jeffs-text)] truncate">{room.name}</span>
                <span className="text-[var(--jeffs-text-muted)] tabular-nums shrink-0">
                  {pct}% on track
                </span>
              </div>
              <div className="linis-progress-track">
                <div className="linis-progress-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2 KPI Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="linis-card flex flex-col items-center justify-center p-4 text-center gap-1">
          <CalendarDays className="h-4 w-4 text-[var(--linis-teal)] mb-0.5" />
          <p className="font-display text-[1.75rem] font-extrabold tracking-tight text-[var(--jeffs-text)] tabular-nums leading-none">
            {stats.daysActive}
          </p>
          <p className="text-[0.75rem] font-medium text-[var(--jeffs-text-muted)]">Days Active</p>
        </div>
        <div className="linis-card flex flex-col items-center justify-center p-4 text-center gap-1">
          <CheckCircle2 className="h-4 w-4 text-[var(--linis-teal)] mb-0.5" />
          <p className="font-display text-[1.75rem] font-extrabold tracking-tight text-[var(--jeffs-text)] tabular-nums leading-none">
            {stats.totalCompleted}
          </p>
          <p className="text-[0.75rem] font-medium text-[var(--jeffs-text-muted)]">
            Chores Completed
          </p>
        </div>
      </div>

      {/* Recent Activity Feed */}
      <section className="linis-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[0.9375rem] font-bold text-[var(--jeffs-text)]">
            Recent Activity
          </h2>
          <Clock className="h-4 w-4 text-[var(--jeffs-text-subtle)]" />
        </div>

        {activeMembers.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setMemberFilter('all')}
              className={cn(
                'min-h-8 shrink-0 rounded-full px-3 text-xs font-bold transition cursor-pointer',
                memberFilter === 'all'
                  ? 'bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                  : 'bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)]'
              )}
            >
              All
            </button>
            {activeMembers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMemberFilter(m.id)}
                className={cn(
                  'min-h-8 shrink-0 rounded-full px-3 text-xs font-bold transition cursor-pointer',
                  memberFilter === m.id
                    ? 'bg-[var(--linis-teal)] text-white dark:text-[#0E1A17]'
                    : 'bg-[var(--jeffs-surface-muted)] text-[var(--jeffs-text-muted)]'
                )}
              >
                {m.name}
              </button>
            ))}
          </div>
        )}

        {visibleLogs.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--jeffs-text-muted)]">
            Completed chores will appear here so your household stays in sync.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--jeffs-border)]">
            {visibleLogs.map((log) => {
              const member = log.memberId ? memberMap.get(log.memberId) : null;
              const roomName = roomMap.get(log.roomId) ?? 'Home';
              return (
                <li key={log.id} className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  {member ? (
                    <MemberAvatar member={member} size="sm" />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--linis-mint-soft)] text-[var(--linis-teal)]">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.8125rem] font-semibold text-[var(--jeffs-text)] truncate">
                      {log.choreTitle}
                    </p>
                    <p className="text-[0.6875rem] text-[var(--jeffs-text-muted)] tabular-nums truncate">
                      {member ? `${member.name} · ` : ''}
                      {roomName} · {log.estimatedMinutes}m
                    </p>
                  </div>
                  <span className="shrink-0 text-[0.6875rem] font-medium text-[var(--jeffs-text-subtle)] tabular-nums">
                    {formatActivityTime(log.completedAt)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {sortedLogs.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAllLogs((prev) => !prev)}
            className="min-h-9 w-full rounded-xl bg-[var(--jeffs-surface-muted)]/70 text-xs font-semibold text-[var(--jeffs-text-muted)] cursor-pointer hover:text-[var(--jeffs-text)]"
          >
            {showAllLogs ? 'Show less' : `Show more (${sortedLogs.length} total)`}
          </button>
        )}
      </section>

      {/* Data Ownership Buttons */}
      <section className="space-y-2.5">
        <Button fullWidth variant="outline" size="lg" onClick={onExportCsv}>
          <Download className="h-4 w-4 text-[var(--jeffs-text-muted)]" />
          Share Chore History (CSV)
        </Button>

        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={onExportBackup}>
            <Download className="h-4 w-4 text-[var(--jeffs-text-muted)]" />
            Save Backup Copy
          </Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4 text-[var(--jeffs-text-muted)]" />
            Restore Backup
          </Button>
        </div>
        {onRecoverPreviousHome && (
          <Button fullWidth variant="outline" onClick={onRecoverPreviousHome}>Recover previous household</Button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onRestoreBackup(file);
            e.currentTarget.value = '';
          }}
        />
      </section>
    </div>
  );
}
