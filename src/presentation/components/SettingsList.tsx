import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import type { IoniconName } from './IconButton';

export interface SettingsSectionProps {
  readonly title: string;
  readonly footnote?: string;
  readonly children: React.ReactNode;
}

export function SettingsSection({ title, footnote, children }: SettingsSectionProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  const rows = React.Children.toArray(children);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <React.Fragment key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </React.Fragment>
        ))}
      </View>
      {footnote === undefined ? null : <Text style={styles.footnote}>{footnote}</Text>}
    </View>
  );
}

type Trailing = 'chevron' | 'radio' | 'none';

export interface SettingsRowProps {
  readonly icon: IoniconName;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly value?: string | undefined;
  readonly onPress: () => void;
  readonly trailing?: Trailing;
  readonly selected?: boolean;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
}

export function SettingsRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  trailing = 'chevron',
  selected = false,
  destructive = false,
  disabled = false,
}: SettingsRowProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isRadio = trailing === 'radio';
  const accent = destructive ? theme.colors.danger : theme.colors.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: theme.colors.ripple }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
      accessibilityRole={isRadio ? 'radio' : 'button'}
      accessibilityState={isRadio ? { selected, disabled } : { disabled }}
      accessibilityLabel={[title, value, subtitle].filter((part) => part !== undefined).join(', ')}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: destructive ? theme.colors.dangerSoft : selected ? accent : theme.colors.primarySoft },
        ]}
      >
        <Ionicons name={icon} size={20} color={selected && !destructive ? theme.colors.onPrimary : accent} />
      </View>

      <View style={styles.body}>
        <Text style={[styles.title, destructive && { color: theme.colors.danger }]}>{title}</Text>
        {subtitle === undefined ? null : <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>

      {value === undefined ? null : (
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
      )}
      {trailing === 'chevron' ? <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} /> : null}
      {isRadio ? (
        <Ionicons
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? theme.colors.primary : theme.colors.textMuted}
        />
      ) : null}
    </Pressable>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    section: {
      gap: 8,
    },
    sectionTitle: {
      marginLeft: 4,
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    card: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 66,
      backgroundColor: theme.colors.border,
    },
    footnote: {
      marginHorizontal: 4,
      fontSize: 12,
      lineHeight: 17,
      color: theme.colors.textSecondary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 60,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    pressed: {
      opacity: 0.85,
    },
    disabled: {
      opacity: 0.45,
    },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: {
      flex: 1,
    },
    title: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    subtitle: {
      marginTop: 2,
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    value: {
      maxWidth: '40%',
      fontSize: 15,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
  });
