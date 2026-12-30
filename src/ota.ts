import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

declare const __LINIS_WEB_VERSION__: string;
declare const __LINIS_MIN_NATIVE_VERSION__: string;

const OTA_META_URL = import.meta.env.VITE_OTA_META_URL?.trim() || '';
const OTA_BUNDLE_URL = import.meta.env.VITE_OTA_BUNDLE_URL?.trim() || '';

interface OtaMeta {
  version?: string;
  minNativeVersion?: string;
}

export type OtaCheckResult =
  | { status: 'update_ready'; version: string }
  | { status: 'up_to_date'; version: string }
  | { status: 'offline' }
  | { status: 'web'; version: string };

export function getCurrentWebVersion(): string {
  return typeof __LINIS_WEB_VERSION__ !== 'undefined' ? __LINIS_WEB_VERSION__ : '0.1.0';
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('-')[0].split('.').map(Number);
  const pb = b.split('-')[0].split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function markOtaAppReady(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // ignore
  }
}

export async function checkForOtaUpdate(): Promise<OtaCheckResult> {
  const currentVersion = getCurrentWebVersion();

  if (!Capacitor.isNativePlatform()) {
    return { status: 'web', version: currentVersion };
  }

  if (!OTA_META_URL || !OTA_BUNDLE_URL) {
    return { status: 'up_to_date', version: currentVersion };
  }

  try {
    const res = await fetch(`${OTA_META_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { status: 'offline' };
    const meta = (await res.json()) as OtaMeta;
    if (!meta.version) return { status: 'up_to_date', version: currentVersion };

    const nativeVersion =
      typeof __LINIS_MIN_NATIVE_VERSION__ !== 'undefined'
        ? __LINIS_MIN_NATIVE_VERSION__
        : '0.1.0';

    if (meta.version === currentVersion) {
      return { status: 'up_to_date', version: currentVersion };
    }
    if (meta.minNativeVersion && compareSemver(nativeVersion, meta.minNativeVersion) < 0) {
      return { status: 'up_to_date', version: currentVersion };
    }

    const bundle = await CapacitorUpdater.download({
      url: OTA_BUNDLE_URL,
      version: meta.version,
    });
    await CapacitorUpdater.next({ id: bundle.id });
    return { status: 'update_ready', version: meta.version };
  } catch {
    return { status: 'offline' };
  }
}

export async function applyOtaUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.reload();
  } catch {
    // Falls back to applying automatically on next restart
  }
}

export async function initOtaUpdater(): Promise<void> {
  await markOtaAppReady();
}
