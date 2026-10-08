import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { YearMonth } from '../../domain/entities/Payment';
import { cardStyle, sharedStyles } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatMonthLabel } from '../utils/format';
import { IconButton } from './ui/IconButton';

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
        {isCurrentMonth ? null : (
          <Pressable
            onPress={onReset}
            hitSlop={8}
            style={({ pressed }) => [styles.resetPill, pressed && sharedStyles.pressed]}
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
      ...cardStyle(theme),
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 8,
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
  });
