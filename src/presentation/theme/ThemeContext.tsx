import React, { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, useColorScheme, View } from 'react-native';
import * as SystemUI from 'expo-system-ui';

import {
  DEFAULT_APPEARANCE,
  type AppearanceSettings,
  type ThemeAccent,
  type ThemeMode,
} from '../../domain/entities/Appearance';
import type { IAppearanceRepository } from '../../domain/repositories/IAppearanceRepository';
import { usePersistedState } from '../hooks/usePersistedState';
import { getTheme, type Theme } from './theme';

export interface ThemeContextValue {
  readonly theme: Theme;
  readonly mode: ThemeMode;
  readonly accent: ThemeAccent;
  readonly setMode: (mode: ThemeMode) => void;
  readonly setAccent: (accent: ThemeAccent) => void;
  /** Kayıtlı görünüm ayarını siler ve varsayılana döner. */
  readonly resetAppearance: () => Promise<void>;
}

export interface ThemeProviderProps {
  readonly repository: IAppearanceRepository;
  readonly children: ReactNode;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
ThemeContext.displayName = 'ThemeContext';

export function ThemeProvider({ repository, children }: ThemeProviderProps): React.JSX.Element {
  const {
    value: { mode, accent },
    isLoaded,
    update,
    reset: resetAppearance,
  } = usePersistedState<AppearanceSettings>(repository, DEFAULT_APPEARANCE);
  const systemScheme = useColorScheme();

  useEffect(() => {
    // Yerel diyaloglar (Alert, tarih seçici) uygulamanın açık/koyu seçimini izlesin.
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
  }, [mode]);

  const scheme = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const theme = getTheme(scheme, accent);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.background);
  }, [theme]);

  const setMode = useCallback(
    (next: ThemeMode) => update((current) => (current.mode === next ? current : { ...current, mode: next })),
    [update],
  );

  const setAccent = useCallback(
    (next: ThemeAccent) => update((current) => (current.accent === next ? current : { ...current, accent: next })),
    [update],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, mode, accent, setMode, setAccent, resetAppearance }),
    [theme, mode, accent, setMode, setAccent, resetAppearance],
  );

  if (!isLoaded) return <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (value === null) throw new Error('useTheme must be used within a ThemeProvider.');
  return value;
}

/** Temaya bağlı StyleSheet'i yalnızca tema değiştiğinde yeniden üretir. */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const { theme } = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
