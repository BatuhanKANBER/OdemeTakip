import React, { useCallback, useMemo, useReducer, useRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerChangeEvent,
} from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import {
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABELS,
  PAYMENT_NAME_MAX_LENGTH,
  PaymentValidationError,
  addDays,
  daysInMonth,
  endOfMonth,
  formatMoneyInput,
  getYearMonth,
  hasValidationErrors,
  isSameYearMonth,
  parseIsoDate,
  parseMoney,
  toIsoDate,
  validatePaymentInput,
  type IsoDate,
  type Payment,
  type PaymentCategory,
  type PaymentField,
  type PaymentInput,
  type PaymentStatus,
  type PaymentValidationErrors,
  type YearMonth,
} from '../../domain/entities/Payment';
import { CategoryIcon } from '../components/CategoryIcon';
import { IconButton } from '../components/IconButton';
import { ScreenOverlay } from '../components/ScreenOverlay';
import { useDialog } from '../context/DialogContext';
import { usePaymentActions, usePaymentState } from '../context/PaymentContext';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatLongDate, formatRelativeDay } from '../utils/format';

export interface PaymentSaveResult {
  readonly payment: Payment;
  readonly mode: 'created' | 'updated';
}

export interface AddEditPaymentModalProps {
  readonly visible: boolean;
  /** `null` → yeni kayıt, aksi halde düzenleme. */
  readonly payment: Payment | null;
  readonly defaultMonth: YearMonth;
  readonly onClose: () => void;
  readonly onSaved: (result: PaymentSaveResult) => void;
  readonly onRequestDelete: (payment: Payment) => void;
}

interface PaymentFormValues {
  readonly name: string;
  readonly amountText: string;
  readonly dueDate: IsoDate;
  readonly category: PaymentCategory;
  readonly status: PaymentStatus;
}

type FormField = keyof PaymentFormValues;

interface PaymentFormState {
  readonly values: PaymentFormValues;
  readonly errors: PaymentValidationErrors;
  readonly isSubmitting: boolean;
  readonly isIosDatePickerVisible: boolean;
}

interface FormInitArgs {
  readonly payment: Payment | null;
  readonly defaultMonth: YearMonth;
  readonly today: IsoDate;
}

interface NameSuggestion {
  readonly name: string;
  readonly category: PaymentCategory;
}

interface QuickDate {
  readonly label: string;
  readonly value: IsoDate;
}

type FormAction =
  | { readonly type: 'FIELD_CHANGED'; readonly field: FormField; readonly value: PaymentFormValues[FormField] }
  | { readonly type: 'SUGGESTION_APPLIED'; readonly suggestion: NameSuggestion }
  | { readonly type: 'SUBMIT_STARTED' }
  | { readonly type: 'SUBMIT_FAILED'; readonly errors: PaymentValidationErrors }
  | { readonly type: 'SUBMIT_FINISHED' }
  | { readonly type: 'IOS_DATE_PICKER_TOGGLED' };

const DEFAULT_CATEGORY: PaymentCategory = 'UTILITY';

const NAME_SUGGESTIONS: ReadonlyArray<NameSuggestion> = [
  { name: 'Elektrik', category: 'UTILITY' },
  { name: 'Su', category: 'UTILITY' },
  { name: 'Doğalgaz', category: 'UTILITY' },
  { name: 'İnternet', category: 'UTILITY' },
  { name: 'Telefon', category: 'UTILITY' },
  { name: 'Kira', category: 'RENT' },
  { name: 'Aidat', category: 'RENT' },
  { name: 'Kredi Kartı', category: 'CREDIT_CARD' },
  { name: 'Kredi Taksiti', category: 'LOAN' },
  { name: 'Dijital Abonelik', category: 'SUBSCRIPTION' },
  { name: 'Kasko', category: 'INSURANCE' },
  { name: 'Okul Taksiti', category: 'EDUCATION' },
  { name: 'MTV', category: 'TAX' },
];

const FIELD_TO_PAYMENT_FIELD: Readonly<Record<FormField, PaymentField>> = {
  name: 'name',
  amountText: 'amount',
  dueDate: 'dueDate',
  category: 'category',
  status: 'status',
};

function getDefaultDueDate(month: YearMonth, today: IsoDate): IsoDate {
  const todayMonth = getYearMonth(today);
  if (todayMonth !== null && isSameYearMonth(todayMonth, month)) return today;
  const preferredDay = parseIsoDate(today)?.getDate() ?? 1;
  return toIsoDate(new Date(month.year, month.month - 1, Math.min(preferredDay, daysInMonth(month))));
}

function createInitialFormState({ payment, defaultMonth, today }: FormInitArgs): PaymentFormState {
  const values: PaymentFormValues =
    payment === null
      ? {
          name: '',
          amountText: '',
          dueDate: getDefaultDueDate(defaultMonth, today),
          category: DEFAULT_CATEGORY,
          status: 'PENDING',
        }
      : {
          name: payment.name,
          amountText: formatMoneyInput(payment.amount),
          dueDate: payment.dueDate,
          category: payment.category,
          status: payment.status,
        };

  return { values, errors: {}, isSubmitting: false, isIosDatePickerVisible: false };
}

function withoutErrors(errors: PaymentValidationErrors, fields: ReadonlyArray<PaymentField>): PaymentValidationErrors {
  if (fields.every((field) => errors[field] === undefined)) return errors;
  const next: Partial<Record<PaymentField, string>> = { ...errors };
  for (const field of fields) delete next[field];
  return next;
}

function formReducer(state: PaymentFormState, action: FormAction): PaymentFormState {
  switch (action.type) {
    case 'FIELD_CHANGED':
      return {
        ...state,
        values: { ...state.values, [action.field]: action.value },
        errors: withoutErrors(state.errors, [FIELD_TO_PAYMENT_FIELD[action.field]]),
      };
    case 'SUGGESTION_APPLIED':
      return {
        ...state,
        values: { ...state.values, name: action.suggestion.name, category: action.suggestion.category },
        errors: withoutErrors(state.errors, ['name', 'category']),
      };
    case 'SUBMIT_STARTED':
      return { ...state, isSubmitting: true };
    case 'SUBMIT_FAILED':
      return { ...state, isSubmitting: false, errors: action.errors };
    case 'SUBMIT_FINISHED':
      return { ...state, isSubmitting: false };
    case 'IOS_DATE_PICKER_TOGGLED':
      return { ...state, isIosDatePickerVisible: !state.isIosDatePickerVisible };
  }
}

function buildSubmission(values: PaymentFormValues): {
  readonly input: PaymentInput;
  readonly errors: PaymentValidationErrors;
} {
  const amount = parseMoney(values.amountText);
  const input: PaymentInput = {
    name: values.name,
    amount: amount ?? 0,
    dueDate: values.dueDate,
    category: values.category,
    status: values.status,
  };
  const errors = validatePaymentInput(input);

  if (amount !== null) return { input, errors };
  return {
    input,
    errors: {
      ...errors,
      amount:
        values.amountText.trim().length === 0
          ? 'Tutar zorunludur.'
          : 'Geçerli bir tutar girin (örn. 1.250,50).',
    },
  };
}

function buildQuickDates(today: IsoDate, dueDate: IsoDate, fallbackMonth: YearMonth): ReadonlyArray<QuickDate> {
  const candidates: ReadonlyArray<{ readonly label: string; readonly value: IsoDate | null }> = [
    { label: 'Bugün', value: today },
    { label: 'Yarın', value: addDays(today, 1) },
    { label: '1 hafta sonra', value: addDays(today, 7) },
    { label: 'Ay sonu', value: endOfMonth(getYearMonth(dueDate) ?? fallbackMonth) },
  ];
  return candidates.filter((item): item is QuickDate => item.value !== null);
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

interface PaymentFormProps {
  readonly payment: Payment | null;
  readonly defaultMonth: YearMonth;
  readonly onClose: () => void;
  readonly onSaved: (result: PaymentSaveResult) => void;
  readonly onRequestDelete: (payment: Payment) => void;
}

function PaymentForm({ payment, defaultMonth, onClose, onSaved, onRequestDelete }: PaymentFormProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { today } = usePaymentState();
  const { addPayment, updatePayment } = usePaymentActions();
  const { showError } = useDialog();
  const [state, dispatch] = useReducer(formReducer, { payment, defaultMonth, today }, createInitialFormState);
  const nameInputRef = useRef<TextInput>(null);

  const { values, errors, isSubmitting, isIosDatePickerVisible } = state;
  const isEditing = payment !== null;
  const isPaid = values.status === 'PAID';
  const showSuggestions = !isEditing && values.name.trim().length === 0;

  const quickDates = useMemo(
    () => buildQuickDates(today, values.dueDate, defaultMonth),
    [today, values.dueDate, defaultMonth],
  );

  const setField = useCallback(<K extends FormField>(field: K, value: PaymentFormValues[K]) => {
    dispatch({ type: 'FIELD_CHANGED', field, value });
  }, []);

  const handleDateChange = useCallback(
    (_event: DateTimePickerChangeEvent, date: Date) => {
      setField('dueDate', toIsoDate(date));
    },
    [setField],
  );

  const openDatePicker = useCallback(() => {
    if (Platform.OS === 'android') {
      // Diyaloğun ana rengi derleme anında nötr tonda sabit; düğmeler seçili temayı izler.
      DateTimePickerAndroid.open({
        value: parseIsoDate(values.dueDate) ?? new Date(),
        mode: 'date',
        onValueChange: handleDateChange,
        positiveButton: { label: 'Tamam', textColor: theme.colors.primary },
        negativeButton: { label: 'Vazgeç', textColor: theme.colors.textSecondary },
      });
      return;
    }
    dispatch({ type: 'IOS_DATE_PICKER_TOGGLED' });
  }, [values.dueDate, handleDateChange, theme]);

  const submit = useCallback(async () => {
    const submission = buildSubmission(values);
    if (hasValidationErrors(submission.errors)) {
      dispatch({ type: 'SUBMIT_FAILED', errors: submission.errors });
      return;
    }

    dispatch({ type: 'SUBMIT_STARTED' });
    try {
      const saved =
        payment === null
          ? await addPayment(submission.input)
          : await updatePayment(payment.id, submission.input);
      dispatch({ type: 'SUBMIT_FINISHED' });
      onClose();
      onSaved({ payment: saved, mode: payment === null ? 'created' : 'updated' });
    } catch (error) {
      if (error instanceof PaymentValidationError) {
        dispatch({ type: 'SUBMIT_FAILED', errors: error.errors });
        return;
      }
      dispatch({ type: 'SUBMIT_FAILED', errors: {} });
      await showError('Kaydedilemedi', error);
    }
  }, [values, payment, addPayment, updatePayment, onClose, onSaved, showError]);

  const handleSubmit = useCallback(() => {
    if (!isSubmitting) void submit();
  }, [isSubmitting, submit]);

  const handleDelete = useCallback(() => {
    if (payment !== null) onRequestDelete(payment);
  }, [payment, onRequestDelete]);

  const togglePaid = useCallback(() => {
    setField('status', isPaid ? 'PENDING' : 'PAID');
  }, [isPaid, setField]);

  const inputColors = {
    placeholderTextColor: theme.colors.textMuted,
    selectionColor: theme.colors.primarySoft,
    cursorColor: theme.colors.primary,
    keyboardAppearance: theme.scheme,
  } as const;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <View style={styles.header}>
          <IconButton
            icon="close"
            onPress={onClose}
            accessibilityLabel="Kapat"
            backgroundColor={theme.colors.surfaceMuted}
            size={40}
          />
          <Text style={styles.headerTitle} accessibilityRole="header">
            {isEditing ? 'Ödemeyi Düzenle' : 'Yeni Ödeme'}
          </Text>
          {isEditing ? (
            <IconButton
              icon="trash-outline"
              onPress={handleDelete}
              disabled={isSubmitting}
              accessibilityLabel="Ödemeyi sil"
              color={theme.colors.danger}
              backgroundColor={theme.colors.dangerSoft}
              size={40}
            />
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.amountCard, errors.amount !== undefined && styles.cardError]}>
            <Text style={styles.amountLabel}>Tutar</Text>
            <View style={styles.amountRow}>
              <TextInput
                value={values.amountText}
                onChangeText={(text) => setField('amountText', text)}
                placeholder="0,00"
                keyboardType="decimal-pad"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => nameInputRef.current?.focus()}
                editable={!isSubmitting}
                style={styles.amountInput}
                accessibilityLabel="Tutar, Türk lirası"
                {...inputColors}
              />
              <Text style={styles.currency}>₺</Text>
            </View>
            {errors.amount !== undefined ? <FieldError message={errors.amount} /> : null}
          </View>

          <Section title="Ödeme adı">
            <View style={[styles.inputWrapper, errors.name !== undefined && styles.cardError]}>
              <Ionicons name="create-outline" size={20} color={theme.colors.textSecondary} />
              <TextInput
                ref={nameInputRef}
                value={values.name}
                onChangeText={(text) => setField('name', text)}
                placeholder="Örn. Elektrik faturası"
                maxLength={PAYMENT_NAME_MAX_LENGTH}
                autoCapitalize="sentences"
                returnKeyType="done"
                editable={!isSubmitting}
                style={styles.textInput}
                accessibilityLabel="Ödeme adı"
                {...inputColors}
              />
            </View>
            {errors.name !== undefined ? <FieldError message={errors.name} /> : null}
            {showSuggestions ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.suggestions}
              >
                {NAME_SUGGESTIONS.map((suggestion) => (
                  <Pressable
                    key={suggestion.name}
                    onPress={() => dispatch({ type: 'SUGGESTION_APPLIED', suggestion })}
                    style={({ pressed }) => [styles.suggestionChip, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`${suggestion.name} öner`}
                  >
                    <Text style={styles.suggestionText}>{suggestion.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </Section>

          <Section title="Kategori">
            <View style={styles.categoryGrid} accessibilityRole="radiogroup">
              {PAYMENT_CATEGORIES.map((category) => {
                const isSelected = values.category === category;
                return (
                  <Pressable
                    key={category}
                    onPress={() => setField('category', category)}
                    disabled={isSubmitting}
                    android_ripple={{ color: theme.colors.ripple }}
                    style={[styles.categoryTile, isSelected && styles.categoryTileSelected]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected, disabled: isSubmitting }}
                    accessibilityLabel={PAYMENT_CATEGORY_LABELS[category]}
                  >
                    <CategoryIcon category={category} size={36} />
                    <Text
                      style={[styles.categoryLabel, isSelected && styles.categoryLabelSelected]}
                      numberOfLines={1}
                    >
                      {PAYMENT_CATEGORY_LABELS[category]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.category !== undefined ? <FieldError message={errors.category} /> : null}
          </Section>

          <Section title="Son ödeme tarihi">
            <Pressable
              onPress={openDatePicker}
              disabled={isSubmitting}
              android_ripple={{ color: theme.colors.ripple }}
              style={[styles.rowCard, errors.dueDate !== undefined && styles.cardError]}
              accessibilityRole="button"
              accessibilityLabel={`Son ödeme tarihi ${formatLongDate(values.dueDate)}. Değiştirmek için dokunun.`}
            >
              <View style={styles.rowIcon}>
                <Ionicons name="calendar" size={20} color={theme.colors.primary} />
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle}>{formatLongDate(values.dueDate)}</Text>
                <Text style={styles.rowSubtitle}>{formatRelativeDay(values.dueDate, today)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
            </Pressable>
            <View style={styles.quickDates}>
              {quickDates.map((quick) => {
                const isSelected = quick.value === values.dueDate;
                return (
                  <Pressable
                    key={quick.label}
                    onPress={() => setField('dueDate', quick.value)}
                    disabled={isSubmitting}
                    style={({ pressed }) => [
                      styles.quickChip,
                      isSelected && styles.quickChipSelected,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text style={[styles.quickChipText, isSelected && styles.quickChipTextSelected]}>
                      {quick.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {Platform.OS === 'ios' && isIosDatePickerVisible ? (
              <DateTimePicker
                value={parseIsoDate(values.dueDate) ?? new Date()}
                mode="date"
                display="inline"
                locale="tr-TR"
                themeVariant={theme.scheme}
                accentColor={theme.colors.primary}
                onValueChange={handleDateChange}
              />
            ) : null}
            {errors.dueDate !== undefined ? <FieldError message={errors.dueDate} /> : null}
          </Section>

          <Pressable
            onPress={togglePaid}
            disabled={isSubmitting}
            android_ripple={{ color: theme.colors.ripple }}
            style={[styles.rowCard, styles.statusCard, isPaid && styles.statusCardActive]}
            accessibilityRole="switch"
            accessibilityState={{ checked: isPaid, disabled: isSubmitting }}
            accessibilityLabel="Ödendi olarak işaretle"
          >
            <View style={[styles.rowIcon, { backgroundColor: isPaid ? theme.colors.success : theme.colors.surfaceMuted }]}>
              <Ionicons
                name="checkmark"
                size={20}
                color={isPaid ? theme.colors.onSuccess : theme.colors.textSecondary}
              />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>Ödendi olarak işaretle</Text>
              <Text style={styles.rowSubtitle}>{isPaid ? 'Bu ödeme tamamlandı' : 'Ödemeyi yaptıysan aç'}</Text>
            </View>
            <Switch
              value={isPaid}
              onValueChange={togglePaid}
              disabled={isSubmitting}
              trackColor={{ false: theme.colors.border, true: theme.colors.success }}
              thumbColor="#FFFFFF"
              ios_backgroundColor={theme.colors.border}
              importantForAccessibility="no"
            />
          </Pressable>
        </ScrollView>

        <View style={styles.footer}>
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
              <>
                <Ionicons name="checkmark-circle" size={22} color={theme.colors.onPrimary} />
                <Text style={styles.primaryButtonText}>{isEditing ? 'Değişiklikleri Kaydet' : 'Ödemeyi Kaydet'}</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface SectionProps {
  readonly title: string;
  readonly children: React.ReactNode;
}

function Section({ title, children }: SectionProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function FieldError({ message }: { readonly message: string }): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.errorRow} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={16} color={theme.colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export function AddEditPaymentModal({
  visible,
  payment,
  defaultMonth,
  onClose,
  onSaved,
  onRequestDelete,
}: AddEditPaymentModalProps): React.JSX.Element | null {
  return (
    <ScreenOverlay visible={visible} onClose={onClose} from="bottom">
      <PaymentForm
        payment={payment}
        defaultMonth={defaultMonth}
        onClose={onClose}
        onSaved={onSaved}
        onRequestDelete={onRequestDelete}
      />
    </ScreenOverlay>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    flex: {
      flex: 1,
    },
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    headerTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    headerSpacer: {
      width: 40,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 24,
      gap: 22,
    },
    amountCard: {
      alignItems: 'center',
      paddingVertical: 20,
      paddingHorizontal: 16,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    amountLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    amountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    amountInput: {
      minWidth: 60,
      maxWidth: '85%',
      paddingVertical: 4,
      textAlign: 'center',
      fontSize: 40,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: theme.colors.textPrimary,
    },
    currency: {
      marginLeft: 6,
      fontSize: 32,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    cardError: {
      borderColor: theme.colors.danger,
    },
    section: {
      gap: 10,
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 54,
      paddingHorizontal: 14,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    textInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 16,
      color: theme.colors.textPrimary,
    },
    suggestions: {
      gap: 8,
      paddingRight: 8,
    },
    suggestionChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.surfaceMuted,
    },
    suggestionText: {
      fontSize: 14,
      fontWeight: '500',
      color: theme.colors.textPrimary,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 10,
    },
    categoryTile: {
      width: '31.5%',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 14,
      paddingHorizontal: 6,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
    },
    categoryTileSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    categoryLabel: {
      fontSize: 13,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    categoryLabelSelected: {
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    rowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      overflow: 'hidden',
    },
    rowIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primarySoft,
    },
    rowBody: {
      flex: 1,
    },
    rowTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    rowSubtitle: {
      marginTop: 2,
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    quickDates: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    quickChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    quickChipSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    quickChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textSecondary,
    },
    quickChipTextSelected: {
      color: theme.colors.primary,
    },
    statusCard: {
      marginTop: 2,
    },
    statusCardActive: {
      borderColor: theme.colors.success,
      backgroundColor: theme.colors.successSoft,
    },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
    },
    errorText: {
      flexShrink: 1,
      fontSize: 13,
      color: theme.colors.danger,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 54,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.primary,
      overflow: 'hidden',
    },
    primaryButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.onPrimary,
    },
    pressed: {
      opacity: 0.8,
    },
  });
