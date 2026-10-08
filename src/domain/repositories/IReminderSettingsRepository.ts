import type { ReminderSettings } from '../entities/Reminder';

export interface IReminderSettingsRepository {
  /** Kayıt yoksa veya okunamazsa `null`. */
  get(): Promise<ReminderSettings | null>;
  set(settings: ReminderSettings): Promise<void>;
  clear(): Promise<void>;
}
