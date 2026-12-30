/// <reference types="vite/client" />

import { Capacitor } from '@capacitor/core';
import {
  extractSyncPayload,
  normalizeHouseholdKey,
} from './syncEngine';
import type { LinisState, SyncPayload } from './types';

function getSyncApiBase(): string {
  if (Capacitor.isNativePlatform()) {
    const origin = import.meta.env.VITE_LINIS_SYNC_ORIGIN?.trim() || '';
    if (!origin) {
      throw new SyncError(0, 'Cloud sync is not configured (set VITE_LINIS_SYNC_ORIGIN).');
    }
    return origin.replace(/\/$/, '');
  }
  return '';
}

export function buildJoinInviteUrl(key: string): string {
  const normalized = normalizeHouseholdKey(key) ?? key;
  const origin =
    Capacitor.isNativePlatform() || typeof window === 'undefined'
      ? 'https://linis.jeffs.ph'
      : window.location.origin;
  return `${origin}/?join=${encodeURIComponent(normalized)}`;
}

export interface SyncResponse {
  payload: SyncPayload;
  updatedAt: string;
}

export class SyncError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

async function checkSyncResponse(response: Response) {
  if (response.ok) return;
  const body = await response.json().catch(() => null) as { error?: string } | null;
  throw new SyncError(response.status, body?.error || `Sync failed (${response.status})`);
}

export async function pullHousehold(key: string): Promise<SyncResponse | null> {
  const normalized = normalizeHouseholdKey(key);
  if (!normalized) throw new Error('Invalid household key format');

  const res = await fetch(`${getSyncApiBase()}/api/sync/${encodeURIComponent(normalized)}`, {
    method: 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 404) return null;
  await checkSyncResponse(res);

  return (await res.json()) as SyncResponse;
}

export async function pushAndMergeHousehold(
  state: LinisState,
  key: string
): Promise<SyncResponse> {
  const normalized = normalizeHouseholdKey(key);
  if (!normalized) throw new Error('Invalid household key format');

  const localPayload = extractSyncPayload(state);
  const res = await fetch(`${getSyncApiBase()}/api/sync/${encodeURIComponent(normalized)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload: localPayload }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  await checkSyncResponse(res);
  return (await res.json()) as SyncResponse;
}

export async function deleteCloudHousehold(key: string): Promise<void> {
  const normalized = normalizeHouseholdKey(key);
  if (!normalized) throw new Error('Invalid household key format');

  const res = await fetch(`${getSyncApiBase()}/api/sync/${encodeURIComponent(normalized)}`, {
    method: 'DELETE',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  await checkSyncResponse(res);
}
