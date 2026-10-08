/** Açık/koyu tema seçimi. */
export type ThemeMode = 'system' | 'light' | 'dark';

/** Uygulamanın vurgu rengi paleti. */
export type ThemeAccent = 'petrol' | 'lacivert' | 'murdum' | 'kahve' | 'grafit';

export interface AppearanceSettings {
  readonly mode: ThemeMode;
  readonly accent: ThemeAccent;
}

export const THEME_MODES: ReadonlyArray<ThemeMode> = ['system', 'light', 'dark'];

export const THEME_ACCENTS: ReadonlyArray<ThemeAccent> = ['petrol', 'lacivert', 'murdum', 'kahve', 'grafit'];

export const DEFAULT_APPEARANCE: AppearanceSettings = { mode: 'system', accent: 'petrol' };

export function isThemeMode(value: unknown): value is ThemeMode {
  return THEME_MODES.some((mode) => mode === value);
}

export function isThemeAccent(value: unknown): value is ThemeAccent {
  return THEME_ACCENTS.some((accent) => accent === value);
}
