import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { activeCompletionLogs } from './completions.ts';
import type { LinisState } from './types.ts';

export { parseBackup } from './backup.ts';

/**
 * Escapes CSV cells and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR, LF).
 */
export function csvCell(value: unknown): string {
  const str = value === undefined || value === null ? '' : String(value);
  const literal =
    /^[\s\uFEFF]*[=+\-@]/.test(str) || /^[\t\r\n]/.test(str) ? `'${str}` : str;
  return `"${literal.replaceAll('"', '""')}"`;
}

export function buildChoresCsv(state: LinisState): string {
  const roomMap = new Map(state.rooms.map((r) => [r.id, r.name]));
  const memberMap = new Map(state.members.map((m) => [m.id, m.name]));

  const rows: string[] = [
    [
      'Record Type',
      'Date',
      'Room',
      'Chore',
      'Minutes',
      'Effort',
      'Schedule',
      'Member',
      'Kind',
      'Notes',
    ]
      .map(csvCell)
      .join(','),
  ];

  for (const chore of state.chores.filter((c) => !c.deletedAt)) {
    const scheduleDesc =
      chore.scheduleMode === 'weekdays' && chore.weekdays?.length
        ? `Weekdays (${chore.weekdays.join(',')})`
        : `Every ${chore.frequencyDays}d`;
    rows.push(
      [
        'Schedule',
        chore.lastDoneAt ? chore.lastDoneAt.slice(0, 10) : '',
        roomMap.get(chore.roomId) ?? 'Home',
        chore.title,
        chore.estimatedMinutes,
        chore.effort,
        scheduleDesc,
        chore.assignedMemberId ? memberMap.get(chore.assignedMemberId) ?? '' : 'Anyone',
        chore.reminderEnabled ? 'Reminder On' : 'Reminder Off',
        chore.notes ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  for (const log of activeCompletionLogs(state.logs)) {
    rows.push(
      [
        'Completion',
        log.completedAt.slice(0, 10),
        roomMap.get(log.roomId) ?? 'Home',
        log.choreTitle,
        log.estimatedMinutes,
        log.effort,
        '',
        log.memberId ? memberMap.get(log.memberId) ?? '' : '',
        log.kind,
        '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

export async function exportFile(
  name: string,
  content: string,
  type: string
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const path = `exports/${name}`;
    const { uri } = await Filesystem.writeFile({
      path,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    try {
      await Share.share({ files: [uri] });
    } catch (error) {
      if ((error as { message?: string })?.message === 'Share canceled') return false;
      throw error;
    }
    return true;
  }

  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
