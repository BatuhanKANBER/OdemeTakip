import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { YearMonth } from '../../domain/entities/Payment';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatMonthLabel } from '../utils/format';
import { IconButton } from './IconButton';

export interface MonthSwitcherProps {
  readonly month: YearMonth;
  readonly isCurrentMonth: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onReset: () => void;
}

export const MonthSwitcher = memo(function MonthSwitcher({
  month,
  isCurrentMonth,
  onPrevious,
  onNext,
  onReset,
}: MonthSwitcherProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const label = formatMonthLabel(month);

  return (
    <View style={styles.container}>
      <IconButton
        icon="chevron-back"
        onPress={onPrevious}
        accessibilityLabel="Önceki ay"
        color={theme.colors.primary}
        backgroundColor={theme.colors.primarySoft}
        size={40}
      />

      <View style={styles.center}>
        <Text style={styles.label} accessibilityRole="header">
          {label}
        </Text>
        {isCurrentMonth ? (
          <Text style={styles.caption}>Bu ay</Text>
        ) : (
          <Pressable
            onPress={onReset}
            hitSlop={8}
            style={({ pressed }) => [styles.resetPill, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Bu aya dön"
          >
            <Text style={styles.resetText}>Bu aya dön</Text>
          </Pressable>
        )}
      </View>

      <IconButton
        icon="chevron-forward"
        onPress={onNext}
        accessibilityLabel="Sonraki ay"
        color={theme.colors.primary}
        backgroundColor={theme.colors.primarySoft}
        size={40}
      />
    </View>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 8,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
    },
    center: {
      flex: 1,
      alignItems: 'center',
    },
    label: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    caption: {
      marginTop: 2,
      fontSize: 12,
      color: theme.colors.textSecondary,
    },
    resetPill: {
      marginTop: 4,
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primarySoft,
    },
    resetText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.colors.primary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
