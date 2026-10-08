import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';

import { sharedStyles } from '../../theme/styles';
import { useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';

export interface SnackbarMessage {
  readonly id: number;
  readonly text: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export interface SnackbarProps {
  readonly message: SnackbarMessage | null;
  readonly onDismiss: () => void;
  readonly bottomOffset: number;
}

const VISIBLE_DURATION_MS = 4500;
/** Geri alınabilir işlemlerde kullanıcıya daha uzun süre tanınır. */
const ACTION_DURATION_MS = 8000;

export function Snackbar({ message, onDismiss, bottomOffset }: SnackbarProps): React.JSX.Element | null {
  const styles = useThemedStyles(createStyles);
  const [progress] = useState(() => new Animated.Value(0));
  const [rendered, setRendered] = useState<SnackbarMessage | null>(message);

  if (message !== null && message !== rendered) setRendered(message);

  useEffect(() => {
    if (message === null) {
      const exit = Animated.timing(progress, { toValue: 0, duration: 160, useNativeDriver: true });
      exit.start(({ finished }) => {
        if (finished) setRendered(null);
      });
      return () => exit.stop();
    }

    Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }).start();
    const duration = message.onAction === undefined ? VISIBLE_DURATION_MS : ACTION_DURATION_MS;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, onDismiss, progress]);

  if (rendered === null) return null;

  const handleAction = (): void => {
    rendered.onAction?.();
    onDismiss();
  };

  return (
    <Animated.View
      style={[
        styles.container,
        {
          bottom: bottomOffset,
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
        },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text style={styles.text} numberOfLines={2}>
        {rendered.text}
      </Text>
      {rendered.actionLabel !== undefined && rendered.onAction !== undefined ? (
        <Pressable
          onPress={handleAction}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && sharedStyles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>{rendered.actionLabel}</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      left: 16,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
      paddingLeft: 16,
      paddingRight: 8,
      paddingVertical: 8,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.snackbar,
      elevation: 8,
      shadowColor: '#000000',
      shadowOpacity: 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },
    text: {
      flex: 1,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.onSnackbar,
    },
    action: {
      marginLeft: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: theme.radius.sm,
    },
    actionText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.snackbarAction,
    },
  });
