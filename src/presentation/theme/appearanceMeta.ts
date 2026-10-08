import type { ThemeAccent, ThemeMode } from '../../domain/entities/Appearance';
import type { IoniconName } from '../components/IconButton';

export interface ThemeModeMeta {
  readonly label: string;
  readonly description: string;
  readonly icon: IoniconName;
}

export const THEME_MODE_META: Readonly<Record<ThemeMode, ThemeModeMeta>> = {
  system: { label: 'Sistem', description: 'Telefonun ayarını takip eder', icon: 'contrast-outline' },
  light: { label: 'Açık', description: 'Her zaman açık tema', icon: 'sunny-outline' },
  dark: { label: 'Gece modu', description: 'Her zaman koyu tema', icon: 'moon-outline' },
};

export const THEME_ACCENT_LABELS: Readonly<Record<ThemeAccent, string>> = {
  petrol: 'Petrol',
  lacivert: 'Lacivert',
  murdum: 'Mürdüm',
  kahve: 'Kahve',
  grafit: 'Grafit',
};
