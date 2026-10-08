import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatMoneyInput, parseMoney, type MinorUnits } from '../../domain/entities/Payment';
import { SalaryValidationError, shareOfSalary, validateSalaryInput } from '../../domain/entities/Salary';
import { AmountField } from '../components/ui/AmountField';
import { Button } from '../components/ui/Button';
import { InlineMessage } from '../components/ui/InlineMessage';
import { SheetModal } from '../components/ui/SheetModal';
import { useDialog } from '../context/DialogContext';
import { useSalary } from '../context/SalaryContext';
import { useSnackbar } from '../context/SnackbarContext';
import { useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatPercentPossessive } from '../utils/format';

export interface SalaryModalProps {
  readonly visible: boolean;
  /** Önizleme için seçili ayın toplam ödemesi. */
  readonly monthTotal: MinorUnits;
  readonly onClose: () => void;
}

export function SalaryModal({ visible, monthTotal, onClose }: SalaryModalProps): React.JSX.Element | null {
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <SalaryForm monthTotal={monthTotal} onClose={onClose} />
    </SheetModal>
  );
}

interface SalaryFormProps {
  readonly monthTotal: MinorUnits;
  readonly onClose: () => void;
}

function getAmountError(text: string, amount: MinorUnits | null): string | null {
  if (amount === null) return text.trim().length === 0 ? 'Maaş gerekli.' : 'Geçerli bir tutar gir (ör. 45.000).';
  return validateSalaryInput({ monthlyAmount: amount });
}

function SalaryForm({ monthTotal, onClose }: SalaryFormProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  const { salary, saveSalary, clearSalary } = useSalary();
  const { confirm, showError } = useDialog();
  const snackbar = useSnackbar();

  const [amountText, setAmountText] = useState(() => (salary === null ? '' : formatMoneyInput(salary.monthlyAmount)));
  const [error, setError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedAmount = parseMoney(amountText);
  const preview =
    parsedAmount !== null && parsedAmount > 0 && monthTotal > 0
      ? formatPercentPossessive(shareOfSalary(monthTotal, parsedAmount))
      : null;

  const handleChange = useCallback((text: string) => {
    setAmountText(text);
    setError(undefined);
  }, []);

  const handleSubmit = useCallback(() => {
    if (isSubmitting) return;
    const validationError = getAmountError(amountText, parsedAmount);
    if (validationError !== null || parsedAmount === null) {
      setError(validationError ?? undefined);
      return;
    }

    const run = async (): Promise<void> => {
      setIsSubmitting(true);
      try {
        await saveSalary(parsedAmount);
      } catch (saveError) {
        setIsSubmitting(false);
        if (saveError instanceof SalaryValidationError) setError(saveError.message);
        else await showError('Kaydedilemedi', saveError);
        return;
      }
      setIsSubmitting(false);
      onClose();
      snackbar.show('Maaş kaydedildi');
    };
    void run();
  }, [isSubmitting, amountText, parsedAmount, saveSalary, showError, onClose, snackbar]);

  const handleRemove = useCallback(() => {
    const run = async (): Promise<void> => {
      const confirmed = await confirm({
        title: 'Maaş silinsin mi?',
        message: 'Maaşa oranlar artık gösterilmez.',
        tone: 'danger',
        confirmLabel: 'Sil',
      });
      if (!confirmed) return;
      try {
        await clearSalary();
      } catch (removeError) {
        await showError('Silinemedi', removeError);
        return;
      }
      onClose();
      snackbar.show('Maaş silindi');
    };
    void run();
  }, [confirm, clearSalary, showError, onClose, snackbar]);

  return (
    <View style={styles.form}>
      <Text style={styles.title} accessibilityRole="header">
        Aylık net maaş
      </Text>

      <AmountField
        value={amountText}
        onChangeText={handleChange}
        placeholder="0"
        variant="inset"
        error={error}
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        autoFocus
        editable={!isSubmitting}
        accessibilityLabel="Aylık net maaş, Türk lirası"
      />

      {preview === null ? null : (
        <InlineMessage tone="info" icon="pie-chart-outline">
          Bu ayın ödemeleri maaşının <Text style={styles.strong}>{preview}</Text>
        </InlineMessage>
      )}
      <InlineMessage tone="info" icon="lock-closed-outline">
        Yalnızca bu cihazda saklanır.
      </InlineMessage>

      <Button label="Kaydet" onPress={handleSubmit} loading={isSubmitting} style={styles.submit} />
      {salary === null ? null : (
        <Button label="Maaşı sil" onPress={handleRemove} variant="ghostDanger" disabled={isSubmitting} />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    form: {
      gap: 12,
    },
    title: {
      marginBottom: 4,
      fontSize: 20,
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    strong: {
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    submit: {
      marginTop: 8,
    },
  });
