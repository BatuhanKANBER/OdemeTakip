import type { AppearanceSettings } from '../entities/Appearance';

export interface IAppearanceRepository {
  /** Kayıtlı ayar yoksa veya okunamazsa `null`. */
  get(): Promise<AppearanceSettings | null>;
  set(settings: AppearanceSettings): Promise<void>;
  /** Kayıtlı ayarı siler; uygulama varsayılan görünüme döner. */
  clear(): Promise<void>;
}
