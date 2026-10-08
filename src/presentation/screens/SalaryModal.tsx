import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { formatMoneyInput, parseMoney, type MinorUnits } from '../../domain/entities/Payment';
import { SalaryValidationError, shareOfSalary, validateSalaryInput } from '../../domain/entities/Salary';
import { SheetModal } from '../components/SheetModal';
import { useDialog } from '../context/DialogContext';
import { useSalary } from '../context/SalaryContext';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatPercentPossessive } from '../utils/format';

export type SalarySaveResult = 'saved' | 'removed';

export interface SalaryModalProps {
  readonly visible: boolean;
  /** Önizleme için seçili ayın toplam ödemesi. */
  readonly monthTotal: MinorUnits;
  readonly onClose: () => void;
  readonly onSaved: (result: SalarySaveResult) => void;
}

export function SalaryModal({ visible, monthTotal, onClose, onSaved }: SalaryModalProps): React.JSX.Element | null {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <SalaryForm monthTotal={monthTotal} onClose={onClose} onSaved={onSaved} />
    </SheetModal>
  );
}

interface SalaryFormProps {
  readonly monthTotal: MinorUnits;
  readonly onClose: () => void;
  readonly onSaved: (result: SalarySaveResult) => void;
}

function SalaryForm({ monthTotal, onClose, onSaved }: SalaryFormProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { salary, saveSalary, clearSalary } = useSalary();
  const { confirm, showError } = useDialog();

  const [amountText, setAmountText] = useState(() => (salary === null ? '' : formatMoneyInput(salary.monthlyAmount)));
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedAmount = parseMoney(amountText);
  const preview =
    parsedAmount !== null && parsedAmount > 0 && monthTotal > 0
      ? formatPercentPossessive(shareOfSalary(monthTotal, parsedAmount))
      : null;

  const handleChange = useCallback((text: string) => {
    setAmountText(text);
    setError(null);
  }, []);

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;
    if (parsedAmount === null) {
      setError(amountText.trim().length === 0 ? 'Maaş tutarı zorunludur.' : 'Geçerli bir tutar girin (örn. 45.000).');
      return;
    }
    const validationError = validateSalaryInput({ monthlyAmount: parsedAmount });
    if (validationError !== null) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    saveSalary(parsedAmount)
      .then(() => {
        setIsSubmitting(false);
        onClose();
        onSaved('saved');
      })
      .catch((saveError: unknown) => {
        setIsSubmitting(false);
        if (saveError instanceof SalaryValidationError) setError(saveError.message);
        else void showError('Kaydedilemedi', saveError);
      });
  }, [isSubmitting, parsedAmount, amountText, saveSalary, onClose, onSaved, showError]);

  const handleRemove = useCallback(() => {
    const run = async (): Promise<void> => {
      const confirmed = await confirm({
        title: 'Maaş bilgisi silinsin mi?',
        message: 'Ödemelerin maaşa oranı artık gösterilmeyecek.',
        tone: 'danger',
        confirmLabel: 'Sil',
      });
      if (!confirmed) return;
      try {
        await clearSalary();
      } catch (error) {
        await showError('Silinemedi', error);
        return;
      }
      onClose();
      onSaved('removed');
    };
    void run();
  }, [confirm, clearSalary, showError, onClose, onSaved]);

  return (
    <View>
      <Text style={styles.title} accessibilityRole="header">
        Aylık net maaşın
      </Text>
      <Text style={styles.description}>
        Ödemelerinin maaşının yüzde kaçı olduğunu hesaplamak için kullanılır.
      </Text>

      <View style={[styles.amountBox, error !== null && styles.amountBoxError]}>
        <TextInput
          value={amountText}
          onChangeText={handleChange}
          placeholder="0"
          placeholderTextColor={theme.colors.textMuted}
          selectionColor={theme.colors.primarySoft}
          cursorColor={theme.colors.primary}
          keyboardAppearance={theme.scheme}
          keyboardType="decimal-pad"
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          autoFocus
          editable={!isSubmitting}
          style={styles.amountInput}
          accessibilityLabel="Aylık net maaş, Türk lirası"
        />
        <Text style={styles.currency}>₺</Text>
      </View>

      {error !== null ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={16} color={theme.colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : preview !== null ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Ionicons name="pie-chart-outline" size={16} color={theme.colors.primary} />
          <Text style={styles.previewText}>
            Bu ayki ödemeler maaşının <Text style={styles.previewStrong}>{preview}</Text> olur.
          </Text>
        </View>
      ) : null}

      <View style={styles.privacyRow}>
        <Ionicons name="lock-closed-outline" size={14} color={theme.colors.textSecondary} />
        <Text style={styles.privacyText}>Bu bilgi yalnızca bu cihazda saklanır.</Text>
      </View>

      <Pressable
        onPress={handleSubmit}
        disabled={isSubmitting}
        android_ripple={{ color: theme.colors.rippleOnPrimary }}
        style={({ pressed }) => [styles.primaryButton, (pressed || isSubmitting) && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
      >
        {isSubmitting ? (
          <ActivityIndicator color={theme.colors.onPrimary} />
        ) : (
          <Text style={styles.primaryButtonText}>Kaydet</Text>
        )}
      </Pressable>

      {salary !== null ? (
        <Pressable
          onPress={handleRemove}
          disabled={isSubmitting}
          style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.removeButtonText}>Maaş bilgisini sil</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    description: {
      marginTop: 6,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.textSecondary,
    },
    amountBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 20,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
    amountBoxError: {
      borderColor: theme.colors.danger,
    },
    amountInput: {
      minWidth: 60,
      maxWidth: '85%',
      paddingVertical: 2,
      textAlign: 'center',
      fontSize: 34,
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    currency: {
      marginLeft: 6,
      fontSize: 28,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    messageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
    },
    errorText: {
      flexShrink: 1,
      fontSize: 13,
      color: theme.colors.danger,
    },
    previewText: {
      flexShrink: 1,
      fontSize: 14,
      color: theme.colors.textSecondary,
    },
    previewStrong: {
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    privacyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 14,
    },
    privacyText: {
      fontSize: 12,
      color: theme.colors.textSecondary,
    },
    primaryButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
      marginTop: 20,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.primary,
      overflow: 'hidden',
    },
    primaryButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.onPrimary,
    },
    removeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 44,
      marginTop: 8,
    },
    removeButtonText: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.colors.danger,
    },
    pressed: {
      opacity: 0.8,
    },
  });
