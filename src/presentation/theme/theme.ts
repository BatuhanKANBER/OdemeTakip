import type { ThemeAccent } from '../../domain/entities/Appearance';
import type { PaymentCategory } from '../../domain/entities/Payment';

export type ColorScheme = 'light' | 'dark';

export interface ThemeColors {
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly border: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly primary: string;
  readonly primarySoft: string;
  readonly onPrimary: string;
  readonly success: string;
  readonly successSoft: string;
  readonly onSuccess: string;
  readonly warning: string;
  readonly warningSoft: string;
  readonly danger: string;
  readonly dangerSoft: string;
  readonly onDanger: string;
  readonly hero: string;
  readonly onHero: string;
  readonly onHeroMuted: string;
  readonly heroTrack: string;
  readonly heroFill: string;
  readonly snackbar: string;
  readonly onSnackbar: string;
  readonly snackbarAction: string;
  readonly backdrop: string;
  readonly ripple: string;
  readonly rippleOnPrimary: string;
  readonly shadow: string;
}

export interface Theme {
  readonly scheme: ColorScheme;
  readonly accent: ThemeAccent;
  readonly colors: ThemeColors;
  readonly categoryColors: Readonly<Record<PaymentCategory, string>>;
  readonly radius: {
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly xl: number;
    readonly pill: number;
  };
}

/** Vurgu paletine göre değişen renkler; geri kalanı tüm paletlerde ortaktır. */
type AccentColorKey = 'primary' | 'primarySoft' | 'onPrimary' | 'hero' | 'snackbarAction' | 'rippleOnPrimary';
type AccentColors = Pick<ThemeColors, AccentColorKey>;
type NeutralColors = Omit<ThemeColors, AccentColorKey>;

const RADIUS: Theme['radius'] = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };

// Sıcak kâğıt zemin ve safran vurgu tüm paletlerde ortak.
const LIGHT_NEUTRALS: NeutralColors = {
  background: '#F4F1EA',
  surface: '#FFFDF8',
  surfaceMuted: '#ECE7DD',
  border: '#E0D9CC',
  textPrimary: '#1E1C19',
  textSecondary: '#5C564C',
  textMuted: '#8A8378',
  success: '#3F6E1E',
  successSoft: '#E3ECD3',
  onSuccess: '#FFFFFF',
  warning: '#9A5B0C',
  warningSoft: '#F5E5C8',
  danger: '#A93522',
  dangerSoft: '#F6DDD5',
  onDanger: '#FFFFFF',
  onHero: '#F4F1EA',
  onHeroMuted: 'rgba(244, 241, 234, 0.74)',
  heroTrack: 'rgba(244, 241, 234, 0.18)',
  heroFill: '#E3B062',
  snackbar: '#2B2824',
  onSnackbar: '#F4F1EA',
  backdrop: 'rgba(30, 28, 25, 0.45)',
  ripple: 'rgba(30, 28, 25, 0.08)',
  shadow: '#3A2F22',
};

const DARK_NEUTRALS: NeutralColors = {
  background: '#121413',
  surface: '#1B1E1C',
  surfaceMuted: '#252926',
  border: '#30352F',
  textPrimary: '#ECE8E0',
  textSecondary: '#A9A399',
  textMuted: '#7A756C',
  success: '#9CC46E',
  successSoft: 'rgba(156, 196, 110, 0.14)',
  onSuccess: '#14200A',
  warning: '#E5AB59',
  warningSoft: 'rgba(229, 171, 89, 0.14)',
  danger: '#F29A85',
  dangerSoft: 'rgba(242, 154, 133, 0.13)',
  onDanger: '#2A0E08',
  onHero: '#ECE8E0',
  onHeroMuted: 'rgba(236, 232, 224, 0.72)',
  heroTrack: 'rgba(236, 232, 224, 0.14)',
  heroFill: '#E3B062',
  snackbar: '#ECE8E0',
  onSnackbar: '#1E1C19',
  backdrop: 'rgba(0, 0, 0, 0.6)',
  ripple: 'rgba(236, 232, 224, 0.08)',
  shadow: '#000000',
};

interface AccentPaletteSpec {
  readonly light: { readonly primary: string; readonly primarySoft: string; readonly hero: string };
  readonly dark: {
    readonly primary: string;
    readonly primarySoft: string;
    readonly onPrimary: string;
    readonly hero: string;
  };
}

// Kırmızı/yeşil/turuncu tonlar bilinçli olarak yok: sil, ödendi ve yaklaşıyor renkleriyle karışmasınlar.
const ACCENT_PALETTES: Readonly<Record<ThemeAccent, AccentPaletteSpec>> = {
  petrol: {
    light: { primary: '#145C5A', primarySoft: '#DAE9E5', hero: '#173F3D' },
    dark: { primary: '#72B8AE', primarySoft: '#1F3532', onPrimary: '#0C1C1B', hero: '#1C3533' },
  },
  lacivert: {
    light: { primary: '#22476E', primarySoft: '#DCE5F0', hero: '#1B3350' },
    dark: { primary: '#8DB0D8', primarySoft: '#1D2B3B', onPrimary: '#0D1724', hero: '#1A2A3D' },
  },
  murdum: {
    light: { primary: '#6B2D57', primarySoft: '#EFDDE8', hero: '#4A1F3C' },
    dark: { primary: '#D29BC0', primarySoft: '#34202E', onPrimary: '#24101D', hero: '#2E1C29' },
  },
  kahve: {
    light: { primary: '#6E4A2C', primarySoft: '#EEE2D4', hero: '#3E2A1A' },
    dark: { primary: '#D4AE86', primarySoft: '#33281E', onPrimary: '#21170D', hero: '#2D2219' },
  },
  grafit: {
    light: { primary: '#353C41', primarySoft: '#E3E4E3', hero: '#262B2F' },
    dark: { primary: '#C9CDD0', primarySoft: '#2A2E31', onPrimary: '#16191B', hero: '#23272A' },
  },
};

function resolveAccentColors(accent: ThemeAccent, scheme: ColorScheme): AccentColors {
  const palette = ACCENT_PALETTES[accent];
  if (scheme === 'light') {
    return {
      ...palette.light,
      onPrimary: '#FFFFFF',
      snackbarAction: LIGHT_NEUTRALS.heroFill,
      rippleOnPrimary: 'rgba(255, 253, 248, 0.22)',
    };
  }
  return {
    ...palette.dark,
    // Koyu temada bildirim çubuğu açık renkli; eylem metni paletin koyu tonunu kullanır.
    snackbarAction: palette.light.primary,
    rippleOnPrimary: withAlpha(palette.dark.onPrimary, 0.16),
  };
}

// Toprak tonları: safran, terakota, patlıcan, orman, denim, petrol, zeytin, bordo, taş.
const LIGHT_CATEGORY_COLORS: Theme['categoryColors'] = {
  UTILITY: '#A3650F',
  RENT: '#AC4528',
  CREDIT_CARD: '#7A3C62',
  LOAN: '#3D6A39',
  SUBSCRIPTION: '#3B5E8B',
  INSURANCE: '#1E6966',
  EDUCATION: '#66651C',
  TAX: '#8C2E39',
  OTHER: '#6C645A',
};

const DARK_CATEGORY_COLORS: Theme['categoryColors'] = {
  UTILITY: '#E2A955',
  RENT: '#E88B6B',
  CREDIT_CARD: '#D596BA',
  LOAN: '#94C08B',
  SUBSCRIPTION: '#90B1DB',
  INSURANCE: '#75BDB5',
  EDUCATION: '#C6C36D',
  TAX: '#E3868F',
  OTHER: '#B6AEA3',
};

function buildTheme(scheme: ColorScheme, accent: ThemeAccent): Theme {
  const neutrals = scheme === 'light' ? LIGHT_NEUTRALS : DARK_NEUTRALS;
  return {
    scheme,
    accent,
    colors: { ...neutrals, ...resolveAccentColors(accent, scheme) },
    categoryColors: scheme === 'light' ? LIGHT_CATEGORY_COLORS : DARK_CATEGORY_COLORS,
    radius: RADIUS,
  };
}

// Tema nesneleri sabit kalsın diye tüm kombinasyonlar bir kez üretilir (memo'lu stiller kimliğe bağlıdır).
const THEMES: Readonly<Record<ThemeAccent, Readonly<Record<ColorScheme, Theme>>>> = {
  petrol: { light: buildTheme('light', 'petrol'), dark: buildTheme('dark', 'petrol') },
  lacivert: { light: buildTheme('light', 'lacivert'), dark: buildTheme('dark', 'lacivert') },
  murdum: { light: buildTheme('light', 'murdum'), dark: buildTheme('dark', 'murdum') },
  kahve: { light: buildTheme('light', 'kahve'), dark: buildTheme('dark', 'kahve') },
  grafit: { light: buildTheme('light', 'grafit'), dark: buildTheme('dark', 'grafit') },
};

export function getTheme(scheme: ColorScheme, accent: ThemeAccent): Theme {
  return THEMES[accent][scheme];
}

/** `#RRGGBB` → `rgba(r, g, b, alpha)` */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (match === null) return hex;
  const [r, g, b] = [match[1], match[2], match[3]].map((channel) => parseInt(channel ?? '0', 16));
  return `rgba(${r ?? 0}, ${g ?? 0}, ${b ?? 0}, ${alpha})`;
}

/** Anlamsal renk tonu: durum etiketleri, bölüm noktaları vb. */
export type Tone = 'neutral' | 'success' | 'warning' | 'danger';

export function toneColor(theme: Theme, tone: Tone): string {
  switch (tone) {
    case 'neutral':
      return theme.colors.textSecondary;
    case 'success':
      return theme.colors.success;
    case 'warning':
      return theme.colors.warning;
    case 'danger':
      return theme.colors.danger;
  }
}
