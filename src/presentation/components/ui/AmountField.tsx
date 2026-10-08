import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useInputColors } from '../../theme/styles';
import { useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import { InlineMessage } from './InlineMessage';

export interface AmountFieldProps
  extends Pick<TextInputProps, 'autoFocus' | 'editable' | 'returnKeyType' | 'onSubmitEditing' | 'submitBehavior'> {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly accessibilityLabel: string;
  readonly label?: string;
  readonly placeholder?: string;
  readonly error?: string | undefined;
  /** `card`: sayfa üstünde kart; `inset`: yüzey içinde gömülü kutu. */
  readonly variant?: 'card' | 'inset';
  readonly ref?: React.Ref<TextInput>;
}

/** Ortalanmış büyük tutar girişi (₺). */
export function AmountField({
  ref,
  value,
  onChangeText,
  accessibilityLabel,
  label,
  placeholder = '0,00',
  error,
  variant = 'card',
  ...inputProps
}: AmountFieldProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  const inputColors = useInputColors();

  return (
    <View style={[styles.box, variant === 'inset' && styles.inset, error !== undefined && styles.boxError]}>
      {label === undefined ? null : <Text style={styles.label}>{label}</Text>}
      <View style={styles.row}>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          keyboardType="decimal-pad"
          style={styles.input}
          accessibilityLabel={accessibilityLabel}
          {...inputColors}
          {...inputProps}
        />
        <Text style={styles.currency}>₺</Text>
      </View>
      {error === undefined ? null : <InlineMessage tone="error">{error}</InlineMessage>}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    box: {
      alignItems: 'center',
      gap: 4,
      paddingVertical: 18,
      paddingHorizontal: 16,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    inset: {
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background,
    },
    boxError: {
      borderColor: theme.colors.danger,
    },
    label: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    input: {
      minWidth: 60,
      maxWidth: '85%',
      paddingVertical: 2,
      textAlign: 'center',
      fontSize: 38,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: theme.colors.textPrimary,
    },
    currency: {
      marginLeft: 6,
      fontSize: 30,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
  });
