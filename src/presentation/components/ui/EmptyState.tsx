import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import { Button } from './Button';
import { IconBadge } from './IconBadge';
import type { IoniconName } from './IconButton';

export interface EmptyStateAction {
  readonly label: string;
  readonly icon?: IoniconName;
  readonly onPress: () => void;
}

export interface EmptyStateProps {
  readonly icon: IoniconName;
  readonly title: string;
  readonly message?: string;
  readonly action?: EmptyStateAction;
}

export function EmptyState({ icon, title, message, action }: EmptyStateProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container}>
      <IconBadge icon={icon} size={72} shape="circle" color={theme.colors.primary} backgroundColor={theme.colors.primarySoft} />
      <Text style={styles.title}>{title}</Text>
      {message === undefined ? null : <Text style={styles.message}>{message}</Text>}
      {action === undefined ? null : (
        <Button
          label={action.label}
          onPress={action.onPress}
          shape="pill"
          style={styles.action}
          {...(action.icon === undefined ? {} : { icon: action.icon })}
        />
      )}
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
    action: {
      marginTop: 20,
    },
  });
