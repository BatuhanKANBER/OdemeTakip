import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';

import {
  filterPayments,
  formatMoney,
  getCurrentYearMonth,
  getYearMonth,
  isPaymentOverdue,
  isSameYearMonth,
  type IsoDate,
  type MinorUnits,
  type Payment,
  type PaymentStatusFilter,
} from '../../domain/entities/Payment';
import { BrandLogo } from '../components/BrandLogo';
import { EmptyState, type EmptyStateProps } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { PaymentListItem } from '../components/PaymentListItem';
import { SalaryCard } from '../components/SalaryCard';
import { SegmentedControl, type SegmentOption } from '../components/SegmentedControl';
import { Snackbar, type SnackbarMessage } from '../components/Snackbar';
import { SummaryHero, type UpcomingHint } from '../components/SummaryHero';
import { useDialog } from '../context/DialogContext';
import { usePaymentActions, usePaymentState } from '../context/PaymentContext';
import { useSalary } from '../context/SalaryContext';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { getErrorMessage } from '../utils/errors';
import { describeDue, formatMonthLabel, formatTodayLabel, type Tone } from '../utils/format';
import { AddEditPaymentModal, type PaymentSaveResult } from './AddEditPaymentModal';
import { SalaryModal, type SalarySaveResult } from './SalaryModal';
import { SettingsScreen, type NotifyAction } from './SettingsScreen';

type SectionKey = 'overdue' | 'upcoming' | 'paid';

interface SectionMeta {
  readonly key: SectionKey;
  readonly title: string;
  readonly tone: Tone;
  readonly total: MinorUnits;
}

type PaymentSection = SectionListData<Payment, SectionMeta>;

interface ModalState {
  readonly visible: boolean;
  readonly payment: Payment | null;
}

const SECTION_META: Readonly<Record<SectionKey, Omit<SectionMeta, 'total'>>> = {
  overdue: { key: 'overdue', title: 'Gecikmiş', tone: 'danger' },
  upcoming: { key: 'upcoming', title: 'Bekleyen', tone: 'warning' },
  paid: { key: 'paid', title: 'Ödenen', tone: 'success' },
};

const EMPTY_STATES: Readonly<Record<PaymentStatusFilter, Pick<EmptyStateProps, 'icon' | 'title' | 'message'>>> = {
  ALL: {
    icon: 'wallet-outline',
    title: 'Bu ay için ödeme yok',
    message: 'Faturalarını, kiranı ve taksitlerini “Ödeme Ekle” ile ekleyerek takibe başla.',
  },
  PENDING: {
    icon: 'checkmark-done-outline',
    title: 'Bekleyen ödeme yok',
    message: 'Bu ayın tüm ödemeleri tamamlandı. Harika!',
  },
  PAID: {
    icon: 'hourglass-outline',
    title: 'Henüz ödenen yok',
    message: 'Ödediğin kalemleri listedeki ✓ düğmesiyle işaretleyebilirsin.',
  },
};

const FAB_HEIGHT = 56;
const FAB_MARGIN = 20;

function buildSections(payments: ReadonlyArray<Payment>, today: IsoDate): ReadonlyArray<PaymentSection> {
  const groups: Record<SectionKey, Payment[]> = { overdue: [], upcoming: [], paid: [] };
  for (const payment of payments) {
    if (payment.status === 'PAID') groups.paid.push(payment);
    else if (isPaymentOverdue(payment, today)) groups.overdue.push(payment);
    else groups.upcoming.push(payment);
  }

  const order: ReadonlyArray<SectionKey> = ['overdue', 'upcoming', 'paid'];
  return order
    .filter((key) => groups[key].length > 0)
    .map((key) => ({
      ...SECTION_META[key],
      total: groups[key].reduce((sum, payment) => sum + payment.amount, 0),
      data: groups[key],
    }));
}

const keyExtractor = (payment: Payment): string => payment.id;

export function HomeScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { payments, visiblePayments, summary, selectedMonth, statusFilter, loadStatus, loadError, today } =
    usePaymentState();
  const {
    reload,
    shiftMonth,
    selectMonth,
    setStatusFilter,
    deletePayment,
    restorePayments,
    togglePaymentStatus,
  } = usePaymentActions();
  const { salary, status: salaryStatus } = useSalary();
  const salaryAmount = salary?.monthlyAmount ?? null;

  const [modal, setModal] = useState<ModalState>({ visible: false, payment: null });
  const [isSettingsVisible, setIsSettingsVisible] = useState(false);
  const [isSalaryModalVisible, setIsSalaryModalVisible] = useState(false);
  const [snackbar, setSnackbar] = useState<SnackbarMessage | null>(null);
  const snackbarIdRef = useRef(0);
  const togglingIdsRef = useRef<Set<string>>(new Set());

  const currentMonth = useMemo(() => getYearMonth(today) ?? getCurrentYearMonth(), [today]);
  const isCurrentMonth = isSameYearMonth(selectedMonth, currentMonth);

  const sections = useMemo(() => buildSections(visiblePayments, today), [visiblePayments, today]);

  const upcoming = useMemo<UpcomingHint | null>(() => {
    const next = filterPayments(payments, { month: selectedMonth, status: 'PENDING' }).find(
      (payment) => !isPaymentOverdue(payment, today),
    );
    return next === undefined ? null : { name: next.name, dueLabel: describeDue(next, today).label };
  }, [payments, selectedMonth, today]);

  const filterOptions = useMemo<ReadonlyArray<SegmentOption<PaymentStatusFilter>>>(
    () => [
      { value: 'ALL', label: 'Tümü', badge: summary.totalCount },
      { value: 'PENDING', label: 'Bekleyen', badge: summary.pendingCount },
      { value: 'PAID', label: 'Ödenen', badge: summary.paidCount },
    ],
    [summary.totalCount, summary.pendingCount, summary.paidCount],
  );

  const toneColor = useMemo<Readonly<Record<Tone, string>>>(
    () => ({
      neutral: theme.colors.textSecondary,
      success: theme.colors.success,
      warning: theme.colors.warning,
      danger: theme.colors.danger,
    }),
    [theme],
  );

  // --- Snackbar -------------------------------------------------------------

  const showSnackbar = useCallback((text: string, action?: NotifyAction) => {
    snackbarIdRef.current += 1;
    const id = snackbarIdRef.current;
    setSnackbar(
      action === undefined
        ? { id, text }
        : { id, text, actionLabel: action.label, onAction: action.onPress },
    );
  }, []);

  const dismissSnackbar = useCallback(() => setSnackbar(null), []);

  const { confirm, showError } = useDialog();

  // --- Navigation -------------------------------------------------------------

  const goToPreviousMonth = useCallback(() => shiftMonth(-1), [shiftMonth]);
  const goToNextMonth = useCallback(() => shiftMonth(1), [shiftMonth]);
  const goToCurrentMonth = useCallback(() => selectMonth(currentMonth), [selectMonth, currentMonth]);

  const openCreateModal = useCallback(() => {
    setSnackbar(null);
    setModal({ visible: true, payment: null });
  }, []);
  const openEditModal = useCallback((payment: Payment) => {
    setSnackbar(null);
    setModal({ visible: true, payment });
  }, []);
  const closeModal = useCallback(
    () => setModal((previous) => (previous.visible ? { ...previous, visible: false } : previous)),
    [],
  );

  const openSettings = useCallback(() => {
    setSnackbar(null);
    setIsSettingsVisible(true);
  }, []);
  const closeSettings = useCallback(() => setIsSettingsVisible(false), []);

  const openSalaryModal = useCallback(() => {
    setSnackbar(null);
    setIsSalaryModalVisible(true);
  }, []);
  const closeSalaryModal = useCallback(() => setIsSalaryModalVisible(false), []);

  const isOverlayOpen = modal.visible || isSettingsVisible || isSalaryModalVisible;

  // --- Payment actions --------------------------------------------------------

  const handleToggleStatus = useCallback(
    (payment: Payment) => {
      const togglingIds = togglingIdsRef.current;
      if (togglingIds.has(payment.id)) return;
      togglingIds.add(payment.id);

      void togglePaymentStatus(payment)
        .then((updated) => {
          const text =
            updated.status === 'PAID'
              ? `“${updated.name}” ödendi olarak işaretlendi`
              : `“${updated.name}” bekliyor olarak işaretlendi`;
          showSnackbar(text, {
            label: 'Geri Al',
            onPress: () => {
              togglePaymentStatus(updated).catch((error: unknown) => showError('Geri alınamadı', error));
            },
          });
        })
        .catch((error: unknown) => showError('İşlem başarısız', error))
        .finally(() => togglingIds.delete(payment.id));
    },
    [togglePaymentStatus, showSnackbar, showError],
  );

  const confirmDelete = useCallback(
    (payment: Payment) => {
      const run = async (): Promise<void> => {
        const confirmed = await confirm({
          title: 'Ödeme silinsin mi?',
          message: `“${payment.name}” listeden kaldırılacak. Bildirimdeki “Geri\u00A0Al” ile geri getirebilirsin.`,
          tone: 'danger',
          confirmLabel: 'Sil',
        });
        if (!confirmed) return;
        closeModal();
        try {
          await deletePayment(payment.id);
        } catch (error) {
          await showError('Silinemedi', error);
          return;
        }
        showSnackbar(`“${payment.name}” silindi`, {
          label: 'Geri Al',
          onPress: () => {
            restorePayments([payment]).catch((error: unknown) => showError('Geri alınamadı', error));
          },
        });
      };
      void run();
    },
    [confirm, closeModal, deletePayment, restorePayments, showSnackbar, showError],
  );

  const handleSaved = useCallback(
    ({ payment, mode }: PaymentSaveResult) => {
      const month = getYearMonth(payment.dueDate);
      if (month !== null && !isSameYearMonth(month, selectedMonth)) {
        showSnackbar(`Ödeme ${formatMonthLabel(month)} ayına kaydedildi`, {
          label: 'Göster',
          onPress: () => selectMonth(month),
        });
        return;
      }
      showSnackbar(mode === 'created' ? 'Ödeme eklendi' : 'Değişiklikler kaydedildi');
    },
    [selectedMonth, selectMonth, showSnackbar],
  );

  const handleSalarySaved = useCallback(
    (result: SalarySaveResult) => {
      showSnackbar(result === 'saved' ? 'Maaş bilgisi kaydedildi' : 'Maaş bilgisi silindi');
    },
    [showSnackbar],
  );

  const handleRetry = useCallback(() => {
    void reload();
  }, [reload]);

  // --- Rendering --------------------------------------------------------------

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<Payment, SectionMeta>) => (
      <PaymentListItem
        payment={item}
        today={today}
        salaryAmount={salaryAmount}
        onPress={openEditModal}
        onLongPress={confirmDelete}
        onToggleStatus={handleToggleStatus}
      />
    ),
    [today, salaryAmount, openEditModal, confirmDelete, handleToggleStatus],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: PaymentSection }) => (
      <View style={styles.sectionHeader} accessibilityRole="header">
        <View style={[styles.sectionDot, { backgroundColor: toneColor[section.tone] }]} />
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <Text style={styles.sectionCount}>{section.data.length}</Text>
        <Text style={styles.sectionTotal}>{formatMoney(section.total)}</Text>
      </View>
    ),
    [styles, toneColor],
  );

  const listHeader = (
    <View style={styles.listHeader}>
      <SummaryHero summary={summary} upcoming={upcoming} />
      {salaryStatus === 'loading' ? null : (
        <SalaryCard salary={salary} summary={summary} onEdit={openSalaryModal} />
      )}
      <SegmentedControl
        options={filterOptions}
        value={statusFilter}
        onChange={setStatusFilter}
        accessibilityLabel="Ödeme durumu filtresi"
      />
    </View>
  );

  const listEmpty = <EmptyState {...EMPTY_STATES[statusFilter]} />;

  let content: React.JSX.Element;
  if (loadStatus === 'idle' || loadStatus === 'loading') {
    content = (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  } else if (loadStatus === 'error') {
    content = (
      <View style={styles.centered}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Veriler yüklenemedi"
          message={loadError ?? getErrorMessage(null)}
          actionLabel="Tekrar Dene"
          actionIcon="refresh"
          onAction={handleRetry}
        />
      </View>
    );
  } else {
    content = (
      <SectionList<Payment, SectionMeta>
        sections={sections}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ItemSeparatorComponent={ItemSeparator}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + FAB_HEIGHT + FAB_MARGIN * 2 }]}
        showsVerticalScrollIndicator={false}
      />
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <SafeAreaView
        style={styles.safeArea}
        edges={['top', 'left', 'right']}
        importantForAccessibility={isOverlayOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={isOverlayOpen}
      >
        <View style={styles.header}>
          <BrandLogo size={52} />
          <View style={styles.headerText}>
            <Text style={styles.today}>{formatTodayLabel(today)}</Text>
            <Text style={styles.title} accessibilityRole="header">
              Ödemelerim
            </Text>
          </View>
          <IconButton
            icon="settings-outline"
            onPress={openSettings}
            accessibilityLabel="Ayarlar"
            backgroundColor={theme.colors.surface}
            color={theme.colors.textPrimary}
          />
        </View>

        <View style={styles.monthSwitcher}>
          <MonthSwitcher
            month={selectedMonth}
            isCurrentMonth={isCurrentMonth}
            onPrevious={goToPreviousMonth}
            onNext={goToNextMonth}
            onReset={goToCurrentMonth}
          />
        </View>

        {content}

        {loadStatus === 'success' ? (
          <Pressable
            onPress={openCreateModal}
            android_ripple={{ color: theme.colors.rippleOnPrimary }}
            style={({ pressed }) => [styles.fab, { bottom: insets.bottom + FAB_MARGIN }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Yeni ödeme ekle"
          >
            <Ionicons name="add" size={24} color={theme.colors.onPrimary} />
            <Text style={styles.fabText}>Ödeme Ekle</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>

      <AddEditPaymentModal
        visible={modal.visible}
        payment={modal.payment}
        defaultMonth={selectedMonth}
        onClose={closeModal}
        onSaved={handleSaved}
        onRequestDelete={confirmDelete}
      />

      <SalaryModal
        visible={isSalaryModalVisible}
        monthTotal={summary.totalAmount}
        onClose={closeSalaryModal}
        onSaved={handleSalarySaved}
      />

      <SettingsScreen visible={isSettingsVisible} onClose={closeSettings} onNotify={showSnackbar} />

      <Snackbar
        message={snackbar}
        onDismiss={dismissSnackbar}
        bottomOffset={isSettingsVisible ? insets.bottom + 16 : insets.bottom + FAB_MARGIN + FAB_HEIGHT + 12}
      />
    </View>
  );
}

function ItemSeparator(): React.JSX.Element {
  return <View style={separatorStyle} />;
}

const separatorStyle = { height: 10 } as const;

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
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    headerText: {
      flex: 1,
    },
    today: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    title: {
      marginTop: 2,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: theme.colors.textPrimary,
    },
    monthSwitcher: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 6,
    },
    listContent: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    listHeader: {
      gap: 16,
      marginBottom: 4,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 18,
      paddingBottom: 10,
    },
    sectionDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    sectionCount: {
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
      overflow: 'hidden',
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      backgroundColor: theme.colors.surfaceMuted,
    },
    sectionTotal: {
      flex: 1,
      textAlign: 'right',
      fontSize: 14,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fab: {
      position: 'absolute',
      right: FAB_MARGIN,
      height: FAB_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 18,
      paddingRight: 22,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
      overflow: 'hidden',
      elevation: 6,
      shadowColor: theme.colors.shadow,
      shadowOpacity: 0.25,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
    },
    fabText: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.onPrimary,
    },
    pressed: {
      opacity: 0.85,
    },
  });
