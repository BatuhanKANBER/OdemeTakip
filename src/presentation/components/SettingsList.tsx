import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { cardStyle, sharedStyles } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { IconBadge } from './ui/IconBadge';
import type { IoniconName } from './ui/IconButton';
import { Section } from './ui/Section';

export interface SettingsSectionProps {
  readonly title: string;
  readonly footnote?: string;
  readonly children: React.ReactNode;
}

/** Satırları ayırıcılarla tek kartta toplayan ayar bölümü. */
export function SettingsSection({ title, footnote, children }: SettingsSectionProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  const rows = React.Children.toArray(children);

  return (
    <Section title={title} {...(footnote === undefined ? {} : { footnote })}>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <React.Fragment key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </React.Fragment>
        ))}
      </View>
    </Section>
  );
}

export interface SettingsRowProps {
  readonly icon: IoniconName;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly value?: string | undefined;
  readonly onPress: () => void;
  readonly trailing?: 'chevron' | 'radio' | 'switch' | 'none';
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
  const isSwitch = trailing === 'switch';
  const accent = destructive ? theme.colors.danger : theme.colors.primary;
  const isFilled = selected && !destructive && !isSwitch;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: theme.colors.ripple }}
      style={({ pressed }) => [styles.row, pressed && sharedStyles.pressed, disabled && sharedStyles.disabled]}
      accessibilityRole={isRadio ? 'radio' : isSwitch ? 'switch' : 'button'}
      accessibilityState={isRadio ? { selected, disabled } : isSwitch ? { checked: selected, disabled } : { disabled }}
      accessibilityLabel={[title, value, subtitle].filter((part) => part !== undefined).join(', ')}
    >
      <IconBadge
        icon={icon}
        color={isFilled ? theme.colors.onPrimary : accent}
        backgroundColor={destructive ? theme.colors.dangerSoft : isFilled ? accent : theme.colors.primarySoft}
      />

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
      {isSwitch ? (
        <Switch
          value={selected}
          onValueChange={onPress}
          disabled={disabled}
          trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={theme.colors.border}
          importantForAccessibility="no"
        />
      ) : null}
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
    card: {
      ...cardStyle(theme),
      overflow: 'hidden',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 66,
      backgroundColor: theme.colors.border,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 60,
      paddingVertical: 12,
      paddingHorizontal: 14,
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
