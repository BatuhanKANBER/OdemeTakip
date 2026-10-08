import { StyleSheet, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from './ThemeContext';
import type { Theme } from './theme';

/** Kenarlıklı yüzey kartı. */
export function cardStyle(theme: Theme): ViewStyle {
  return {
    borderRadius: theme.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  };
}

export const sharedStyles = StyleSheet.create({
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.45,
  },
});

type InputColorProps = Pick<
  TextInputProps,
  'placeholderTextColor' | 'selectionColor' | 'cursorColor' | 'keyboardAppearance'
>;

/** Metin alanlarının temaya uyan imleç, seçim ve yer tutucu renkleri. */
export function useInputColors(): InputColorProps {
  const { theme } = useTheme();
  return {
    placeholderTextColor: theme.colors.textMuted,
    selectionColor: theme.colors.primarySoft,
    cursorColor: theme.colors.primary,
    keyboardAppearance: theme.scheme,
  };
}
