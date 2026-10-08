import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_REMINDER_SETTINGS, isValidReminderTime, type ReminderSettings } from '../../domain/entities/Reminder';
import type { IReminderSettingsRepository } from '../../domain/repositories/IReminderSettingsRepository';
import type { KeyValueStorage } from '../storage/KeyValueStorage';
import { VersionedJsonStore } from '../storage/VersionedJsonStore';

export interface ReminderSettingsRepositoryOptions {
  readonly storage?: KeyValueStorage;
  readonly storageKey?: string;
}

export class ReminderSettingsRepositoryImpl implements IReminderSettingsRepository {
  private readonly store: VersionedJsonStore<ReminderSettings>;

  constructor(options: ReminderSettingsRepositoryOptions = {}) {
    this.store = new VersionedJsonStore<ReminderSettings>({
      storage: options.storage ?? AsyncStorage,
      key: options.storageKey ?? '@odemetakip/reminders',
      version: 1,
      decode: ({ enabled, hour, minute, permissionPrompted }) => {
        const time =
          typeof hour === 'number' && typeof minute === 'number' && isValidReminderTime({ hour, minute })
            ? { hour, minute }
            : { hour: DEFAULT_REMINDER_SETTINGS.hour, minute: DEFAULT_REMINDER_SETTINGS.minute };
        return {
          ...time,
          enabled: typeof enabled === 'boolean' ? enabled : DEFAULT_REMINDER_SETTINGS.enabled,
          permissionPrompted: typeof permissionPrompted === 'boolean' ? permissionPrompted : false,
        };
      },
      encode: ({ enabled, hour, minute, permissionPrompted }) => ({ enabled, hour, minute, permissionPrompted }),
    });
  }

  async get(): Promise<ReminderSettings | null> {
    try {
      return await this.store.read();
    } catch {
      return null;
    }
  }

  set(settings: ReminderSettings): Promise<void> {
    return this.store.write(settings);
  }

  clear(): Promise<void> {
    return this.store.clear();
  }
}
