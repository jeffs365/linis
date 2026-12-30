import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

/**
 * Native-safe key-value storage wrapper.
 * Uses Capacitor Preferences (UserDefaults / SharedPreferences) on iOS/Android
 * so WebView cache eviction can never wipe user data. Falls back to localStorage on web.
 */
export async function getStoredValue<T>(key: string, fallback: T, fallbackOnError = true): Promise<T> {
  try {
    let raw: string | null = null;
    if (Capacitor.isNativePlatform()) {
      const result = await Preferences.get({ key });
      raw = result.value;
    } else if (typeof window !== 'undefined') {
      raw = window.localStorage.getItem(key);
    }
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (error) {
    if (!fallbackOnError) throw error;
    return fallback;
  }
}

export async function setStoredValue<T>(key: string, value: T): Promise<void> {
  const raw = JSON.stringify(value);
  if (Capacitor.isNativePlatform()) {
    await Preferences.set({ key, value: raw });
  } else if (typeof window !== 'undefined') {
    window.localStorage.setItem(key, raw);
  }
}

export async function removeStoredValue(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.remove({ key });
  } else if (typeof window !== 'undefined') {
    window.localStorage.removeItem(key);
  }
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function getPlatformName(): 'ios' | 'android' | 'web' {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios' || platform === 'android') return platform;
  return 'web';
}
