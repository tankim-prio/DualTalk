import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import { guessLanguage } from '@/localization/strings';
import type { LanguageCode } from '@/types/pipeline';

import type { WhisperSize } from './models/whisperModels';

/** Choices kept on this phone only. */
export interface Settings {
  engine: WhisperSize;
  /** Voice speed; 1 is normal. */
  rate: number;
  /** Off until the owner of the phone turns it on. */
  keepHistory: boolean;
  /** Language of all texts and buttons. */
  appLanguage: LanguageCode;
  /** Language of this phone's user in calls. */
  myLanguage: LanguageCode;
}

export const DEFAULT_SETTINGS: Settings = {
  engine: 'base',
  rate: 1,
  keepHistory: false,
  appLanguage: guessLanguage(),
  myLanguage: guessLanguage(),
};
const KEY = 'settings';

/** Keeps only valid stored values, so old or damaged data cannot break the app. */
export function readSettings(raw: string | null): Settings {
  let stored: Partial<Record<keyof Settings, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) stored = parsed;
  } catch {
    // Damaged data: use the defaults.
  }
  const { engine, rate, keepHistory, appLanguage, myLanguage } = stored;
  const language = (value: unknown, fallback: LanguageCode) => (value === 'en' || value === 'bn' ? value : fallback);
  return {
    engine: engine === 'tiny' || engine === 'base' ? engine : DEFAULT_SETTINGS.engine,
    rate: typeof rate === 'number' && rate >= 0.5 && rate <= 1.5 ? rate : DEFAULT_SETTINGS.rate,
    keepHistory: keepHistory === true,
    appLanguage: language(appLanguage, DEFAULT_SETTINGS.appLanguage),
    myLanguage: language(myLanguage, DEFAULT_SETTINGS.myLanguage),
  };
}

let current: Settings | null = null;
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  current ??= readSettings(Storage.getItemSync(KEY));
  return current;
}

export function updateSettings(change: Partial<Settings>): void {
  current = { ...getSettings(), ...change };
  Storage.setItemSync(KEY, JSON.stringify(current));
  listeners.forEach((listener) => listener());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSettings,
    getSettings,
  );
}
