import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import { IconButton } from './IconButton';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack: () => void;
  /** Alttan açılan ekranlar için `close`, sayfa geçişleri için `back`. */
  readonly backIcon?: 'back' | 'close';
  readonly trailing?: React.ReactNode;
}

export function ScreenHeader({ title, onBack, backIcon = 'back', trailing }: ScreenHeaderProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.header}>
      <IconButton
        icon={backIcon === 'close' ? 'close' : 'arrow-back'}
        onPress={onBack}
        accessibilityLabel={backIcon === 'close' ? 'Kapat' : 'Geri'}
        backgroundColor={theme.colors.surfaceMuted}
        size={40}
      />
      <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      {trailing}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 12,
    },
    title: {
      flex: 1,
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.colors.textPrimary,
    },
  });
