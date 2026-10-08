import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import type { IoniconName } from './IconButton';

export interface InlineMessageProps {
  readonly tone: 'error' | 'info';
  readonly icon?: IoniconName;
  readonly children: React.ReactNode;
}

/** Alan altı hata veya bilgi satırı. */
export function InlineMessage({ tone, icon, children }: InlineMessageProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isError = tone === 'error';

  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Ionicons
        name={icon ?? (isError ? 'alert-circle' : 'information-circle-outline')}
        size={16}
        color={isError ? theme.colors.danger : theme.colors.primary}
      />
      <Text style={[styles.text, isError && styles.error]}>{children}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    text: {
      flexShrink: 1,
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    error: {
      color: theme.colors.danger,
    },
  });
