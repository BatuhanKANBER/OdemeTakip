import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { sharedStyles } from '../../theme/styles';
import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import type { IoniconName } from './IconButton';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'ghostDanger';

export interface ButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly icon?: IoniconName;
  readonly size?: 'md' | 'lg';
  readonly shape?: 'rounded' | 'pill';
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}

interface VariantColors {
  readonly background: string;
  readonly foreground: string;
  readonly ripple: string;
}

function getVariantColors(theme: Theme, variant: ButtonVariant): VariantColors {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return { background: colors.primary, foreground: colors.onPrimary, ripple: colors.rippleOnPrimary };
    case 'secondary':
      return { background: colors.surfaceMuted, foreground: colors.textPrimary, ripple: colors.ripple };
    case 'danger':
      return { background: colors.danger, foreground: colors.onDanger, ripple: colors.rippleOnPrimary };
    case 'ghost':
      return { background: 'transparent', foreground: colors.primary, ripple: colors.ripple };
    case 'ghostDanger':
      return { background: 'transparent', foreground: colors.danger, ripple: colors.ripple };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  size = 'md',
  shape = 'rounded',
  loading = false,
  disabled = false,
  style,
}: ButtonProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const colors = getVariantColors(theme, variant);
  const isInactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      android_ripple={{ color: colors.ripple }}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' ? styles.large : styles.medium,
        shape === 'pill' ? styles.pill : styles.rounded,
        { backgroundColor: colors.background },
        (pressed || loading) && sharedStyles.pressed,
        disabled && sharedStyles.disabled,
        style,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={colors.foreground} />
      ) : (
        <>
          {icon === undefined ? null : <Ionicons name={icon} size={20} color={colors.foreground} />}
          <Text style={[styles.label, { color: colors.foreground }]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 18,
      overflow: 'hidden',
    },
    medium: {
      minHeight: 48,
    },
    large: {
      minHeight: 54,
    },
    rounded: {
      borderRadius: theme.radius.lg,
    },
    pill: {
      borderRadius: theme.radius.pill,
    },
    label: {
      fontSize: 16,
      fontWeight: '700',
    },
  });
