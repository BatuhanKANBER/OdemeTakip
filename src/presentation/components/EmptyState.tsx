import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import type { IoniconName } from './IconButton';

export interface EmptyStateProps {
  readonly icon: IoniconName;
  readonly title: string;
  readonly message: string;
  readonly actionLabel?: string;
  readonly actionIcon?: IoniconName;
  readonly onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  actionIcon = 'add',
  onAction,
}: EmptyStateProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={34} color={theme.colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionLabel !== undefined && onAction !== undefined ? (
        <Pressable
          onPress={onAction}
          android_ripple={{ color: theme.colors.rippleOnPrimary }}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Ionicons name={actionIcon} size={20} color={theme.colors.onPrimary} />
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      paddingVertical: 40,
      paddingHorizontal: 24,
    },
    iconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primarySoft,
    },
    title: {
      marginTop: 16,
      fontSize: 17,
      fontWeight: '700',
      textAlign: 'center',
      color: theme.colors.textPrimary,
    },
    message: {
      marginTop: 6,
      fontSize: 14,
      lineHeight: 20,
      textAlign: 'center',
      color: theme.colors.textSecondary,
    },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 20,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
      overflow: 'hidden',
    },
    buttonText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.colors.onPrimary,
    },
    pressed: {
      opacity: 0.85,
    },
  });
