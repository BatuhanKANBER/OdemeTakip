import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { THEME_MODES } from '../../domain/entities/Appearance';
import { filterPayments, formatMoney } from '../../domain/entities/Payment';
import { AccentPicker } from '../components/AccentPicker';
import { BrandLogo } from '../components/BrandLogo';
import { SettingsRow, SettingsSection } from '../components/SettingsList';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { ScreenOverlay } from '../components/ui/ScreenOverlay';
import { useDialog } from '../context/DialogContext';
import { usePaymentState } from '../context/PaymentContext';
import { useSalary } from '../context/SalaryContext';
import { useSnackbar } from '../context/SnackbarContext';
import { useAppReset } from '../hooks/useAppReset';
import { usePaymentRemoval } from '../hooks/usePaymentRemoval';
import { THEME_MODE_META } from '../theme/appearanceMeta';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatMonthLabel } from '../utils/format';
import { SalaryModal } from './SalaryModal';

export interface SettingsScreenProps {
  readonly visible: boolean;
  readonly onClose: () => void;
}

export function SettingsScreen({ visible, onClose }: SettingsScreenProps): React.JSX.Element | null {
  return (
    <ScreenOverlay visible={visible} onClose={onClose} from="right">
      <SettingsContent onClose={onClose} />
    </ScreenOverlay>
  );
}

const countLabel = (count: number): string => (count === 0 ? 'Ödeme yok' : `${count} ödeme`);

function SettingsContent({ onClose }: { readonly onClose: () => void }): React.JSX.Element {
  const { theme, mode, accent, setMode, setAccent } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { salary } = useSalary();
  const { payments, selectedMonth, summary } = usePaymentState();
  const { confirm, showError } = useDialog();
  const snackbar = useSnackbar();
  const removePayments = usePaymentRemoval();
  const resetApp = useAppReset();

  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);

  const monthLabel = formatMonthLabel(selectedMonth);
  const monthPayments = useMemo(
    () => filterPayments(payments, { month: selectedMonth, status: 'ALL' }),
    [payments, selectedMonth],
  );

  const deleteMonth = useCallback(() => {
    void removePayments({
      payments: monthPayments,
      title: `${monthLabel} ödemeleri silinsin mi?`,
      message: `${monthPayments.length} ödeme silinecek. Bildirimden geri alabilirsin.`,
      successText: `${monthLabel} ödemeleri silindi`,
    });
  }, [removePayments, monthPayments, monthLabel]);

  const deleteAll = useCallback(() => {
    void removePayments({
      payments,
      title: 'Tüm ödemeler silinsin mi?',
      message: `${payments.length} ödeme silinecek. Maaş ve ayarlar kalır.`,
      confirmLabel: 'Tümünü Sil',
      successText: 'Tüm ödemeler silindi',
    });
  }, [removePayments, payments]);

  const reset = useCallback(() => {
    const run = async (): Promise<void> => {
      const confirmed = await confirm({
        title: 'Uygulama sıfırlansın mı?',
        message: 'Ödemeler, maaş ve ayarlar kalıcı olarak silinir.',
        tone: 'danger',
        confirmLabel: 'Sıfırla',
      });
      if (!confirmed) return;
      try {
        await resetApp();
      } catch (error) {
        await showError('Sıfırlanamadı', error);
        return;
      }
      onClose();
      snackbar.show('Uygulama sıfırlandı');
    };
    void run();
  }, [confirm, resetApp, showError, onClose, snackbar]);

  const openSalaryModal = useCallback(() => setIsSalaryModalVisible(true), []);
  const closeSalaryModal = useCallback(() => setIsSalaryModalVisible(false), []);

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
        <ScreenHeader title="Ayarlar" onBack={onClose} />

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <SettingsSection title="Maaş">
            <SettingsRow
              icon="wallet-outline"
              title="Aylık net maaş"
              subtitle={salary === null ? 'Eklenmedi' : undefined}
              value={salary === null ? undefined : formatMoney(salary.monthlyAmount)}
              onPress={openSalaryModal}
            />
          </SettingsSection>

          <SettingsSection title="Tema rengi">
            <AccentPicker value={accent} onChange={setAccent} />
          </SettingsSection>

          <SettingsSection title="Görünüm">
            {THEME_MODES.map((option) => {
              const meta = THEME_MODE_META[option];
              return (
                <SettingsRow
                  key={option}
                  icon={meta.icon}
                  title={meta.label}
                  subtitle={meta.description}
                  trailing="radio"
                  selected={option === mode}
                  onPress={() => setMode(option)}
                />
              );
            })}
          </SettingsSection>

          <SettingsSection title="Veri">
            <SettingsRow
              icon="calendar-clear-outline"
              title="Bu ayın ödemelerini sil"
              subtitle={`${monthLabel} · ${countLabel(monthPayments.length)}`}
              onPress={deleteMonth}
              disabled={monthPayments.length === 0}
              trailing="none"
              destructive
            />
            <SettingsRow
              icon="trash-outline"
              title="Tüm ödemeleri sil"
              subtitle={countLabel(payments.length)}
              onPress={deleteAll}
              disabled={payments.length === 0}
              trailing="none"
              destructive
            />
            <SettingsRow
              icon="refresh"
              title="Uygulamayı sıfırla"
              subtitle="Tüm veriler silinir"
              onPress={reset}
              trailing="none"
              destructive
            />
          </SettingsSection>

          <View style={styles.about}>
            <BrandLogo size={64} />
            <Text style={styles.appName}>OdemeTakip</Text>
            <View style={styles.privacy}>
              <Ionicons name="lock-closed-outline" size={14} color={theme.colors.textSecondary} />
              <Text style={styles.privacyText}>Veriler yalnızca bu cihazda.</Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>

      <SalaryModal visible={isSalaryModalVisible} monthTotal={summary.totalAmount} onClose={closeSalaryModal} />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      gap: 24,
      paddingHorizontal: 20,
      paddingTop: 4,
      paddingBottom: 32,
    },
    about: {
      alignItems: 'center',
      gap: 6,
      paddingTop: 8,
    },
    appName: {
      marginTop: 6,
      fontSize: 17,
      fontWeight: '800',
      color: theme.colors.textPrimary,
    },
    privacy: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    privacyText: {
      fontSize: 12,
      color: theme.colors.textSecondary,
    },
  });
