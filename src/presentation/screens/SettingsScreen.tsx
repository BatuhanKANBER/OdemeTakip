import React, { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { filterPayments, formatMoney, type Payment } from '../../domain/entities/Payment';
import { THEME_MODES } from '../../domain/entities/Appearance';
import { AccentPicker } from '../components/AccentPicker';
import { IconButton } from '../components/IconButton';
import { ScreenOverlay } from '../components/ScreenOverlay';
import { SettingsRow, SettingsSection } from '../components/SettingsList';
import { usePaymentActions, usePaymentState } from '../context/PaymentContext';
import { useSalary } from '../context/SalaryContext';
import { useAppReset } from '../hooks/useAppReset';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { THEME_MODE_META } from '../theme/appearanceMeta';
import { getErrorMessage } from '../utils/errors';
import { formatMonthLabel } from '../utils/format';
import { SalaryModal, type SalarySaveResult } from './SalaryModal';

export interface NotifyAction {
  readonly label: string;
  readonly onPress: () => void;
}

export interface SettingsScreenProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Ana ekranın bildirim çubuğunda mesaj gösterir. */
  readonly onNotify: (text: string, action?: NotifyAction) => void;
}

export function SettingsScreen({ visible, onClose, onNotify }: SettingsScreenProps): React.JSX.Element | null {
  return (
    <ScreenOverlay visible={visible} onClose={onClose} from="right">
      <SettingsContent onClose={onClose} onNotify={onNotify} />
    </ScreenOverlay>
  );
}

interface SettingsContentProps {
  readonly onClose: () => void;
  readonly onNotify: (text: string, action?: NotifyAction) => void;
}

function SettingsContent({ onClose, onNotify }: SettingsContentProps): React.JSX.Element {
  const { theme, mode, accent, setMode, setAccent } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { salary } = useSalary();
  const { payments, selectedMonth, summary } = usePaymentState();
  const { deletePayments, restorePayments } = usePaymentActions();
  const resetApp = useAppReset();

  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);

  const monthLabel = formatMonthLabel(selectedMonth);
  const monthPayments = useMemo(
    () => filterPayments(payments, { month: selectedMonth, status: 'ALL' }),
    [payments, selectedMonth],
  );

  const showError = useCallback((title: string, error: unknown) => {
    Alert.alert(title, getErrorMessage(error));
  }, []);

  const deleteWithUndo = useCallback(
    (targets: ReadonlyArray<Payment>, successText: string) => {
      deletePayments(targets.map((payment) => payment.id))
        .then(() =>
          onNotify(successText, {
            label: 'Geri Al',
            onPress: () => {
              restorePayments(targets).catch((error: unknown) => showError('Geri alınamadı', error));
            },
          }),
        )
        .catch((error: unknown) => showError('Silinemedi', error));
    },
    [deletePayments, restorePayments, onNotify, showError],
  );

  const confirmDeleteMonth = useCallback(() => {
    if (monthPayments.length === 0) return;
    Alert.alert(`${monthLabel} ödemeleri silinsin mi?`, `Bu aya ait ${monthPayments.length} ödeme silinecek.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => deleteWithUndo(monthPayments, `${monthLabel} ödemeleri silindi`),
      },
    ]);
  }, [monthPayments, monthLabel, deleteWithUndo]);

  const confirmDeleteAll = useCallback(() => {
    if (payments.length === 0) return;
    Alert.alert(
      'Tüm ödemeler silinsin mi?',
      `Kayıtlı ${payments.length} ödemenin tamamı silinecek. Maaş bilgisi ve tema ayarları korunur.`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Tümünü Sil', style: 'destructive', onPress: () => deleteWithUndo(payments, 'Tüm ödemeler silindi') },
      ],
    );
  }, [payments, deleteWithUndo]);

  const confirmReset = useCallback(() => {
    Alert.alert(
      'Uygulama sıfırlansın mı?',
      'Tüm ödemeler, maaş bilgisi, tema rengi ve görünüm ayarı kalıcı olarak silinecek. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sıfırla',
          style: 'destructive',
          onPress: () => {
            resetApp()
              .then(() => {
                onClose();
                onNotify('Uygulama sıfırlandı');
              })
              .catch((error: unknown) => showError('Sıfırlama tamamlanamadı', error));
          },
        },
      ],
    );
  }, [resetApp, onClose, onNotify, showError]);

  const openSalaryModal = useCallback(() => setIsSalaryModalVisible(true), []);
  const closeSalaryModal = useCallback(() => setIsSalaryModalVisible(false), []);
  const handleSalarySaved = useCallback(
    (result: SalarySaveResult) => onNotify(result === 'saved' ? 'Maaş bilgisi kaydedildi' : 'Maaş bilgisi silindi'),
    [onNotify],
  );

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            onPress={onClose}
            accessibilityLabel="Geri"
            backgroundColor={theme.colors.surface}
            size={40}
          />
          <Text style={styles.headerTitle} accessibilityRole="header">
            Ayarlar
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <SettingsSection title="Maaş" footnote="Ödemelerinin maaşının yüzde kaçı olduğunu hesaplamak için kullanılır.">
            <SettingsRow
              icon="wallet-outline"
              title="Aylık net maaş"
              subtitle={salary === null ? 'Henüz eklenmedi' : undefined}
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

          <SettingsSection
            title="Veri ve sıfırlama"
            footnote="Ödeme silme işlemleri bildirimdeki “Geri Al” ile kısa süre içinde geri alınabilir."
          >
            <SettingsRow
              icon="calendar-clear-outline"
              title="Bu ayın ödemelerini sil"
              subtitle={
                monthPayments.length === 0 ? `${monthLabel} için ödeme yok` : `${monthLabel} · ${monthPayments.length} ödeme`
              }
              onPress={confirmDeleteMonth}
              disabled={monthPayments.length === 0}
              trailing="none"
              destructive
            />
            <SettingsRow
              icon="trash-outline"
              title="Tüm ödemeleri sil"
              subtitle={
                payments.length === 0 ? 'Kayıtlı ödeme yok' : `${payments.length} ödeme · maaş ve ayarlar korunur`
              }
              onPress={confirmDeleteAll}
              disabled={payments.length === 0}
              trailing="none"
              destructive
            />
            <SettingsRow
              icon="refresh"
              title="Uygulamayı sıfırla"
              subtitle="Ödemeler, maaş bilgisi ve tema ayarları silinir"
              onPress={confirmReset}
              trailing="none"
              destructive
            />
          </SettingsSection>

          <View style={styles.privacy}>
            <Ionicons name="lock-closed-outline" size={14} color={theme.colors.textSecondary} />
            <Text style={styles.privacyText}>Tüm veriler yalnızca bu cihazda saklanır.</Text>
          </View>
        </ScrollView>
      </SafeAreaView>

      <SalaryModal
        visible={isSalaryModalVisible}
        monthTotal={summary.totalAmount}
        onClose={closeSalaryModal}
        onSaved={handleSalarySaved}
      />
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    safeArea: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 12,
    },
    headerTitle: {
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.colors.textPrimary,
    },
    content: {
      gap: 24,
      paddingHorizontal: 20,
      paddingTop: 4,
      paddingBottom: 32,
    },
    privacy: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    privacyText: {
      fontSize: 12,
      color: theme.colors.textSecondary,
    },
  });
