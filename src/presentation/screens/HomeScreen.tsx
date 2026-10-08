import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
  type SectionListRenderItemInfo,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import {
  formatMoney,
  getCurrentYearMonth,
  getYearMonth,
  getOccurrence,
  isOccurrenceOverdue,
  isSameYearMonth,
  type IsoDate,
  type MinorUnits,
  type PaymentOccurrence,
  type PaymentStatusFilter,
} from '../../domain/entities/Payment';
import { BrandLogo } from '../components/BrandLogo';
import { APP_NAME } from '../constants';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { PaymentListItem } from '../components/PaymentListItem';
import { SalaryCard } from '../components/SalaryCard';
import { SummaryHero, type UpcomingHint } from '../components/SummaryHero';
import { Button } from '../components/ui/Button';
import { EmptyState, type EmptyStateProps } from '../components/ui/EmptyState';
import { IconButton } from '../components/ui/IconButton';
import { SegmentedControl, type SegmentOption } from '../components/ui/SegmentedControl';
import { useDialog } from '../context/DialogContext';
import { usePaymentActions, usePaymentState } from '../context/PaymentContext';
import { useSalary } from '../context/SalaryContext';
import { useSnackbar, useSnackbarOffset } from '../context/SnackbarContext';
import { usePaymentRemoval } from '../hooks/usePaymentRemoval';
import { useReminderPrompt } from '../hooks/useReminderPrompt';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { toneColor, type Theme, type Tone } from '../theme/theme';
import { getErrorMessage } from '../utils/errors';
import { describeDue, formatMonthLabel, formatWeekdayDate } from '../utils/format';
import { AddEditPaymentModal, type PaymentSaveResult } from './AddEditPaymentModal';
import { SalaryModal } from './SalaryModal';
import { SettingsScreen } from './SettingsScreen';

type SectionKey = 'overdue' | 'upcoming' | 'paid';

interface SectionMeta {
  readonly key: SectionKey;
  readonly title: string;
  readonly tone: Tone;
  readonly total: MinorUnits;
}

type PaymentSection = SectionListData<PaymentOccurrence, SectionMeta>;

type Overlay = { readonly kind: 'none' } | { readonly kind: 'settings' } | { readonly kind: 'salary' };

interface FormState {
  readonly visible: boolean;
  /** Düzenlenen ayın örneği; yeni ödemede `null`. */
  readonly occurrence: PaymentOccurrence | null;
}

const SECTION_META: Readonly<Record<SectionKey, Omit<SectionMeta, 'total'>>> = {
  overdue: { key: 'overdue', title: 'Gecikmiş', tone: 'danger' },
  upcoming: { key: 'upcoming', title: 'Bekleyen', tone: 'warning' },
  paid: { key: 'paid', title: 'Ödenen', tone: 'success' },
};

const SECTION_ORDER: ReadonlyArray<SectionKey> = ['overdue', 'upcoming', 'paid'];

const EMPTY_STATES: Readonly<Record<PaymentStatusFilter, EmptyStateProps>> = {
  ALL: { icon: 'wallet-outline', title: 'Bu ay ödeme yok', message: '“Ödeme Ekle” ile başla.' },
  PENDING: { icon: 'checkmark-done-outline', title: 'Bekleyen ödeme yok', message: 'Hepsi ödendi.' },
  PAID: { icon: 'hourglass-outline', title: 'Henüz ödenen yok', message: 'Ödediklerini ✓ ile işaretle.' },
};

const FAB_HEIGHT = 56;
const FAB_MARGIN = 20;

function buildSections(
  occurrences: ReadonlyArray<PaymentOccurrence>,
  today: IsoDate,
): ReadonlyArray<PaymentSection> {
  const groups: Record<SectionKey, PaymentOccurrence[]> = { overdue: [], upcoming: [], paid: [] };
  for (const occurrence of occurrences) {
    if (occurrence.status === 'PAID') groups.paid.push(occurrence);
    else if (isOccurrenceOverdue(occurrence, today)) groups.overdue.push(occurrence);
    else groups.upcoming.push(occurrence);
  }

  return SECTION_ORDER.filter((key) => groups[key].length > 0).map((key) => ({
    ...SECTION_META[key],
    total: groups[key].reduce((sum, occurrence) => sum + occurrence.payment.amount, 0),
    data: groups[key],
  }));
}

const keyExtractor = (occurrence: PaymentOccurrence): string => occurrence.key;

export function HomeScreen(): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const { occurrences, visibleOccurrences, summary, selectedMonth, statusFilter, loadStatus, loadError, today } =
    usePaymentState();
  const { reload, shiftMonth, selectMonth, setStatusFilter, togglePaid } = usePaymentActions();
  const { salary, status: salaryStatus } = useSalary();
  const { showError } = useDialog();
  const snackbar = useSnackbar();
  const removePayments = usePaymentRemoval();
  const promptReminders = useReminderPrompt();

  const [form, setForm] = useState<FormState>({ visible: false, occurrence: null });
  const [overlay, setOverlay] = useState<Overlay>({ kind: 'none' });
  const togglingIdsRef = useRef<Set<string>>(new Set());

  const isOverlayOpen = form.visible || overlay.kind !== 'none';
  const showFab = loadStatus === 'success';
  useSnackbarOffset(showFab && !isOverlayOpen ? FAB_HEIGHT + FAB_MARGIN : 0);

  const currentMonth = useMemo(() => getYearMonth(today) ?? getCurrentYearMonth(), [today]);
  const sections = useMemo(() => buildSections(visibleOccurrences, today), [visibleOccurrences, today]);
  const salaryAmount = salary?.monthlyAmount ?? null;

  const upcoming = useMemo<UpcomingHint | null>(() => {
    const next = occurrences.find(
      (occurrence) => occurrence.status === 'PENDING' && !isOccurrenceOverdue(occurrence, today),
    );
    return next === undefined ? null : { name: next.payment.name, dueLabel: describeDue(next, today).label };
  }, [occurrences, today]);

  const filterOptions = useMemo<ReadonlyArray<SegmentOption<PaymentStatusFilter>>>(
    () => [
      { value: 'ALL', label: 'Tümü', badge: summary.totalCount },
      { value: 'PENDING', label: 'Bekleyen', badge: summary.pendingCount },
      { value: 'PAID', label: 'Ödenen', badge: summary.paidCount },
    ],
    [summary.totalCount, summary.pendingCount, summary.paidCount],
  );

  // --- Gezinme ----------------------------------------------------------------

  const goToPreviousMonth = useCallback(() => shiftMonth(-1), [shiftMonth]);
  const goToNextMonth = useCallback(() => shiftMonth(1), [shiftMonth]);
  const goToCurrentMonth = useCallback(() => selectMonth(currentMonth), [selectMonth, currentMonth]);

  const openForm = useCallback(
    (occurrence: PaymentOccurrence | null) => {
      snackbar.dismiss();
      setForm({ visible: true, occurrence });
    },
    [snackbar],
  );
  const openCreateForm = useCallback(() => openForm(null), [openForm]);
  const closeForm = useCallback(
    () => setForm((previous) => (previous.visible ? { ...previous, visible: false } : previous)),
    [],
  );

  const openOverlay = useCallback(
    (kind: 'settings' | 'salary') => {
      snackbar.dismiss();
      setOverlay({ kind });
    },
    [snackbar],
  );
  const openSettings = useCallback(() => openOverlay('settings'), [openOverlay]);
  const openSalary = useCallback(() => openOverlay('salary'), [openOverlay]);
  const closeOverlay = useCallback(() => setOverlay({ kind: 'none' }), []);

  // --- Ödeme işlemleri --------------------------------------------------------

  const handleToggleStatus = useCallback(
    (occurrence: PaymentOccurrence) => {
      const togglingIds = togglingIdsRef.current;
      if (togglingIds.has(occurrence.key)) return;
      togglingIds.add(occurrence.key);

      void togglePaid(occurrence)
        .then((updated) => {
          if (updated === null) return;
          snackbar.show(`“${updated.payment.name}” ${updated.status === 'PAID' ? 'ödendi' : 'bekliyor'}`, {
            label: 'Geri Al',
            onPress: () => {
              togglePaid(updated).catch((error: unknown) => showError('Geri alınamadı', error));
            },
          });
        })
        .catch((error: unknown) => showError('İşlem yapılamadı', error))
        .finally(() => togglingIds.delete(occurrence.key));
    },
    [togglePaid, snackbar, showError],
  );

  const confirmDelete = useCallback(
    ({ payment }: PaymentOccurrence) => {
      const isRecurring = payment.repeatMonths !== 1;
      void removePayments({
        payments: [payment],
        title: isRecurring ? 'Tekrarlayan ödeme silinsin mi?' : 'Ödeme silinsin mi?',
        message: isRecurring
          ? `“${payment.name}” tüm aylardan silinecek. Bildirimden geri alabilirsin.`
          : `“${payment.name}” silinecek. Bildirimden geri alabilirsin.`,
        successText: `“${payment.name}” silindi`,
        onConfirmed: closeForm,
      });
    },
    [removePayments, closeForm],
  );

  const handleSaved = useCallback(
    ({ payment, mode }: PaymentSaveResult) => {
      if (mode === 'created') void promptReminders();
      const startMonth = getYearMonth(payment.firstDueDate);
      // Seçili ayda görünmüyorsa kullanıcıya nereye kaydedildiğini göster.
      if (startMonth !== null && getOccurrence(payment, selectedMonth) === null) {
        snackbar.show(`${formatMonthLabel(startMonth)} ayına kaydedildi`, {
          label: 'Göster',
          onPress: () => selectMonth(startMonth),
        });
        return;
      }
      snackbar.show(mode === 'created' ? 'Ödeme eklendi' : 'Ödeme güncellendi');
    },
    [selectedMonth, selectMonth, snackbar, promptReminders],
  );

  const handleRetry = useCallback(() => {
    void reload();
  }, [reload]);

  // --- Görünüm ----------------------------------------------------------------

  const renderItem = useCallback(
    ({ item }: SectionListRenderItemInfo<PaymentOccurrence, SectionMeta>) => (
      <PaymentListItem
        occurrence={item}
        today={today}
        salaryAmount={salaryAmount}
        onPress={openForm}
        onLongPress={confirmDelete}
        onToggleStatus={handleToggleStatus}
      />
    ),
    [today, salaryAmount, openForm, confirmDelete, handleToggleStatus],
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: PaymentSection }) => (
      <View style={styles.sectionHeader} accessibilityRole="header">
        <View style={[styles.sectionDot, { backgroundColor: toneColor(theme, section.tone) }]} />
        <Text style={styles.sectionTitle}>{section.title}</Text>
        <Text style={styles.sectionCount}>{section.data.length}</Text>
        <Text style={styles.sectionTotal}>{formatMoney(section.total)}</Text>
      </View>
    ),
    [styles, theme],
  );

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
          title="Yüklenemedi"
          message={loadError ?? getErrorMessage(null)}
          action={{ label: 'Tekrar dene', icon: 'refresh', onPress: handleRetry }}
        />
      </View>
    );
  } else {
    content = (
      <SectionList<PaymentOccurrence, SectionMeta>
        sections={sections}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <SummaryHero summary={summary} upcoming={upcoming} />
            {salaryStatus === 'loading' ? null : <SalaryCard salary={salary} summary={summary} onEdit={openSalary} />}
            <SegmentedControl
              options={filterOptions}
              value={statusFilter}
              onChange={setStatusFilter}
              accessibilityLabel="Durum filtresi"
            />
          </View>
        }
        ListEmptyComponent={<EmptyState {...EMPTY_STATES[statusFilter]} />}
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
        style={styles.root}
        edges={['top', 'left', 'right']}
        importantForAccessibility={isOverlayOpen ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={isOverlayOpen}
      >
        <View style={styles.header}>
          <BrandLogo size={52} />
          <View style={styles.headerText}>
            <Text style={styles.today}>{formatWeekdayDate(today, { withYear: false })}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {APP_NAME}
            </Text>
          </View>
          <IconButton
            icon="settings-outline"
            onPress={openSettings}
            accessibilityLabel="Ayarlar"
            backgroundColor={theme.colors.surface}
          />
        </View>

        <View style={styles.monthSwitcher}>
          <MonthSwitcher
            month={selectedMonth}
            isCurrentMonth={isSameYearMonth(selectedMonth, currentMonth)}
            onPrevious={goToPreviousMonth}
            onNext={goToNextMonth}
            onReset={goToCurrentMonth}
          />
        </View>

        {content}

        {showFab ? (
          <Button
            label="Ödeme Ekle"
            icon="add"
            size="lg"
            shape="pill"
            onPress={openCreateForm}
            style={[styles.fab, { bottom: insets.bottom + FAB_MARGIN }]}
          />
        ) : null}
      </SafeAreaView>

      <AddEditPaymentModal
        visible={form.visible}
        occurrence={form.occurrence}
        defaultMonth={selectedMonth}
        onClose={closeForm}
        onSaved={handleSaved}
        onRequestDelete={confirmDelete}
      />
      <SalaryModal visible={overlay.kind === 'salary'} monthTotal={summary.totalAmount} onClose={closeOverlay} />
      <SettingsScreen visible={overlay.kind === 'settings'} onClose={closeOverlay} />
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
      minHeight: FAB_HEIGHT,
      paddingLeft: 18,
      paddingRight: 22,
      elevation: 6,
      shadowColor: theme.colors.shadow,
      shadowOpacity: 0.25,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
    },
  });
