import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { sharedStyles } from '../../theme/styles';
import { useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';

export interface ChipProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly selected?: boolean;
  readonly disabled?: boolean;
}

export function Chip({ label, onPress, selected = false, disabled = false }: ChipProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && sharedStyles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    chipSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    labelSelected: {
      color: theme.colors.primary,
    },
  });
