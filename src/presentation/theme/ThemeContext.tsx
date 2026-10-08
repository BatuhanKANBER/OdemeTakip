import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Appearance, useColorScheme, View } from 'react-native';
import * as SystemUI from 'expo-system-ui';

import {
  DEFAULT_APPEARANCE,
  type AppearanceSettings,
  type ThemeAccent,
  type ThemeMode,
} from '../../domain/entities/Appearance';
import type { IAppearanceRepository } from '../../domain/repositories/IAppearanceRepository';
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
  const [appearance, setAppearance] = useState<AppearanceSettings>(DEFAULT_APPEARANCE);
  const [isLoaded, setIsLoaded] = useState(false);
  const shouldPersistRef = useRef(false);
  const systemScheme = useColorScheme();

  useEffect(() => {
    let isActive = true;
    void repository.get().then((stored) => {
      if (!isActive) return;
      if (stored !== null) setAppearance(stored);
      setIsLoaded(true);
    });
    return () => {
      isActive = false;
    };
  }, [repository]);

  // Yalnızca kullanıcı değişikliklerini kaydet; ilk yükleme ve sıfırlama yazmaz.
  useEffect(() => {
    if (!shouldPersistRef.current) return;
    repository.set(appearance).catch(() => {
      // Kaydedilemezse ayar oturum boyunca geçerli kalır.
    });
  }, [appearance, repository]);

  const { mode, accent } = appearance;

  useEffect(() => {
    // Yerel diyaloglar (Alert, tarih seçici) uygulamanın açık/koyu seçimini izlesin.
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
  }, [mode]);

  const scheme = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const theme = getTheme(scheme, accent);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.background);
  }, [theme]);

  const setMode = useCallback((next: ThemeMode) => {
    shouldPersistRef.current = true;
    setAppearance((current) => (current.mode === next ? current : { ...current, mode: next }));
  }, []);

  const setAccent = useCallback((next: ThemeAccent) => {
    shouldPersistRef.current = true;
    setAppearance((current) => (current.accent === next ? current : { ...current, accent: next }));
  }, []);

  const resetAppearance = useCallback(async () => {
    shouldPersistRef.current = false;
    setAppearance(DEFAULT_APPEARANCE);
    await repository.clear();
  }, [repository]);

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
