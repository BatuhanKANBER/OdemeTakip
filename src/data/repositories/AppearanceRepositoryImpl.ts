import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  DEFAULT_APPEARANCE,
  isThemeAccent,
  isThemeMode,
  type AppearanceSettings,
} from '../../domain/entities/Appearance';
import type { IAppearanceRepository } from '../../domain/repositories/IAppearanceRepository';
import type { KeyValueStorage } from '../storage/KeyValueStorage';
import { VersionedJsonStore } from '../storage/VersionedJsonStore';

export interface AppearanceRepositoryOptions {
  readonly storage?: KeyValueStorage;
  readonly storageKey?: string;
}

export class AppearanceRepositoryImpl implements IAppearanceRepository {
  private readonly store: VersionedJsonStore<AppearanceSettings>;

  constructor(options: AppearanceRepositoryOptions = {}) {
    this.store = new VersionedJsonStore<AppearanceSettings>({
      storage: options.storage ?? AsyncStorage,
      // Önceki sürümler yalnızca modu düz metin olarak bu anahtarda tutuyordu.
      key: options.storageKey ?? '@odemetakip/theme-preference',
      version: 1,
      decodeLegacy: (raw) => (isThemeMode(raw) ? { ...DEFAULT_APPEARANCE, mode: raw } : null),
      decode: ({ mode, accent }) => ({
        mode: isThemeMode(mode) ? mode : DEFAULT_APPEARANCE.mode,
        accent: isThemeAccent(accent) ? accent : DEFAULT_APPEARANCE.accent,
      }),
      encode: ({ mode, accent }) => ({ mode, accent }),
    });
  }

  async get(): Promise<AppearanceSettings | null> {
    try {
      return await this.store.read();
    } catch {
      return null;
    }
  }

  set(settings: AppearanceSettings): Promise<void> {
    return this.store.write(settings);
  }

  clear(): Promise<void> {
    return this.store.clear();
  }
}
