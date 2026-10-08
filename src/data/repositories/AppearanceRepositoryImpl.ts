import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_APPEARANCE,
  isThemeAccent,
  isThemeMode,
  type AppearanceSettings,
  type ThemeAccent,
  type ThemeMode,
} from '../../domain/entities/Appearance';
import type { IAppearanceRepository } from '../../domain/repositories/IAppearanceRepository';
import type { KeyValueStorage } from '../storage/KeyValueStorage';

const STORE_VERSION = 1;
// Önceki sürümler yalnızca mod bilgisini düz metin olarak bu anahtarda tutuyordu.
const DEFAULT_STORAGE_KEY = '@odemetakip/theme-preference';

interface AppearanceStoreV1 {
  readonly version: typeof STORE_VERSION;
  readonly mode: ThemeMode;
  readonly accent: ThemeAccent;
}

export interface AppearanceRepositoryOptions {
  readonly storage?: KeyValueStorage;
  readonly storageKey?: string;
}

function parseAppearance(raw: string): AppearanceSettings | null {
  if (isThemeMode(raw)) return { ...DEFAULT_APPEARANCE, mode: raw };

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;

  const record: Record<string, unknown> = { ...data };
  if (record.version !== STORE_VERSION) return null;
  return {
    mode: isThemeMode(record.mode) ? record.mode : DEFAULT_APPEARANCE.mode,
    accent: isThemeAccent(record.accent) ? record.accent : DEFAULT_APPEARANCE.accent,
  };
}

export class AppearanceRepositoryImpl implements IAppearanceRepository {
  private readonly storage: KeyValueStorage;
  private readonly storageKey: string;

  constructor(options: AppearanceRepositoryOptions = {}) {
    this.storage = options.storage ?? AsyncStorage;
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
  }

  async get(): Promise<AppearanceSettings | null> {
    try {
      const raw = await this.storage.getItem(this.storageKey);
      return raw === null ? null : parseAppearance(raw);
    } catch {
      return null;
    }
  }

  set({ mode, accent }: AppearanceSettings): Promise<void> {
    const store: AppearanceStoreV1 = { version: STORE_VERSION, mode, accent };
    return this.storage.setItem(this.storageKey, JSON.stringify(store));
  }

  clear(): Promise<void> {
    return this.storage.removeItem(this.storageKey);
  }
}
