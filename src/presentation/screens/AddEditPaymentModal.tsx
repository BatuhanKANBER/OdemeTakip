import React, { useCallback, useMemo, useReducer, useRef } from 'react';
import {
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
  type PaidMonthChange,
  type Payment,
  type PaymentCategory,
  type PaymentField,
  type PaymentInput,
  type PaymentOccurrence,
  type PaymentValidationErrors,
  type RepeatMonths,
  type YearMonth,
} from '../../domain/entities/Payment';
import { CategoryIcon } from '../components/CategoryIcon';
import { AmountField } from '../components/ui/AmountField';
import { Button } from '../components/ui/Button';
import { Chip } from '../components/ui/Chip';
import { IconBadge } from '../components/ui/IconBadge';
import { IconButton } from '../components/ui/IconButton';
import { InlineMessage } from '../components/ui/InlineMessage';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { ScreenOverlay } from '../components/ui/ScreenOverlay';
import { Section } from '../components/ui/Section';
import { useDialog } from '../context/DialogContext';
import { usePaymentActions, usePaymentState } from '../context/PaymentContext';
import { cardStyle, useInputColors } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import {
  REPEAT_OPTIONS,
  describeRepeat,
  formatMonthLabel,
  formatRelativeDay,
  formatWeekdayDate,
} from '../utils/format';

export interface PaymentSaveResult {
  readonly payment: Payment;
  readonly mode: 'created' | 'updated';
}

export interface AddEditPaymentModalProps {
  readonly visible: boolean;
  /** Düzenlenen ayın örneği; `null` → yeni ödeme. */
  readonly occurrence: PaymentOccurrence | null;
  readonly defaultMonth: YearMonth;
  readonly onClose: () => void;
  readonly onSaved: (result: PaymentSaveResult) => void;
  readonly onRequestDelete: (occurrence: PaymentOccurrence) => void;
}

interface PaymentFormValues {
  readonly name: string;
  readonly amountText: string;
  readonly firstDueDate: IsoDate;
  readonly category: PaymentCategory;
  readonly repeatMonths: RepeatMonths;
  /** Yalnızca düzenlenen (ya da ilk) ayın ödendi bilgisi. */
  readonly isPaid: boolean;
}

type FormField = keyof PaymentFormValues;

interface PaymentFormState {
  readonly values: PaymentFormValues;
  readonly errors: PaymentValidationErrors;
  readonly isSubmitting: boolean;
  readonly isIosDatePickerVisible: boolean;
}

interface FormInitArgs {
  readonly occurrence: PaymentOccurrence | null;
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

const FIELD_TO_PAYMENT_FIELD: Readonly<Record<FormField, PaymentField | null>> = {
  name: 'name',
  amountText: 'amount',
  firstDueDate: 'firstDueDate',
  category: 'category',
  repeatMonths: 'repeatMonths',
  isPaid: null,
};

function getDefaultDueDate(month: YearMonth, today: IsoDate): IsoDate {
  const todayMonth = getYearMonth(today);
  if (todayMonth !== null && isSameYearMonth(todayMonth, month)) return today;
  const preferredDay = parseIsoDate(today)?.getDate() ?? 1;
  return toIsoDate(new Date(month.year, month.month - 1, Math.min(preferredDay, daysInMonth(month))));
}

function createInitialFormState({ occurrence, defaultMonth, today }: FormInitArgs): PaymentFormState {
  const values: PaymentFormValues =
    occurrence === null
      ? {
          name: '',
          amountText: '',
          firstDueDate: getDefaultDueDate(defaultMonth, today),
          category: DEFAULT_CATEGORY,
          repeatMonths: 1,
          isPaid: false,
        }
      : {
          name: occurrence.payment.name,
          amountText: formatMoneyInput(occurrence.payment.amount),
          firstDueDate: occurrence.payment.firstDueDate,
          category: occurrence.payment.category,
          repeatMonths: occurrence.payment.repeatMonths,
          isPaid: occurrence.status === 'PAID',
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
    case 'FIELD_CHANGED': {
      const field = FIELD_TO_PAYMENT_FIELD[action.field];
      return {
        ...state,
        values: { ...state.values, [action.field]: action.value },
        errors: field === null ? state.errors : withoutErrors(state.errors, [field]),
      };
    }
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
    category: values.category,
    firstDueDate: values.firstDueDate,
    repeatMonths: values.repeatMonths,
  };
  const errors = validatePaymentInput(input);

  if (amount !== null) return { input, errors };
  const amountError =
    values.amountText.trim().length === 0 ? 'Tutar gerekli.' : 'Geçerli bir tutar gir (ör. 1.250,50).';
  return { input, errors: { ...errors, amount: amountError } };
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

type PaymentFormProps = Omit<AddEditPaymentModalProps, 'visible'>;

function PaymentForm({ occurrence, defaultMonth, onClose, onSaved, onRequestDelete }: PaymentFormProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inputColors = useInputColors();
  const { today } = usePaymentState();
  const { addPayment, updatePayment } = usePaymentActions();
  const { showError } = useDialog();
  const [state, dispatch] = useReducer(formReducer, { occurrence, defaultMonth, today }, createInitialFormState);
  const nameInputRef = useRef<TextInput>(null);

  const { values, errors, isSubmitting, isIosDatePickerVisible } = state;
  const isEditing = occurrence !== null;
  const isRecurring = values.repeatMonths !== 1;
  const showSuggestions = !isEditing && values.name.trim().length === 0;
  const dueDateLabel = formatWeekdayDate(values.firstDueDate);
  // Ödendi anahtarı düzenlenen ayı, yeni ödemede ilk ayı etkiler.
  const paidMonth = occurrence?.month ?? getYearMonth(values.firstDueDate) ?? defaultMonth;

  const quickDates = useMemo(
    () => buildQuickDates(today, values.firstDueDate, defaultMonth),
    [today, values.firstDueDate, defaultMonth],
  );

  const setField = useCallback(<K extends FormField>(field: K, value: PaymentFormValues[K]) => {
    dispatch({ type: 'FIELD_CHANGED', field, value });
  }, []);

  const handleDateChange = useCallback(
    (_event: DateTimePickerChangeEvent, date: Date) => setField('firstDueDate', toIsoDate(date)),
    [setField],
  );

  const openDatePicker = useCallback(() => {
    if (Platform.OS === 'android') {
      // Diyaloğun ana rengi derleme anında nötr tonda sabit; düğmeler seçili temayı izler.
      DateTimePickerAndroid.open({
        value: parseIsoDate(values.firstDueDate) ?? new Date(),
        mode: 'date',
        onValueChange: handleDateChange,
        positiveButton: { label: 'Tamam', textColor: theme.colors.primary },
        negativeButton: { label: 'Vazgeç', textColor: theme.colors.textSecondary },
      });
      return;
    }
    dispatch({ type: 'IOS_DATE_PICKER_TOGGLED' });
  }, [values.firstDueDate, handleDateChange, theme]);

  const submit = useCallback(async () => {
    const submission = buildSubmission(values);
    if (hasValidationErrors(submission.errors)) {
      dispatch({ type: 'SUBMIT_FAILED', errors: submission.errors });
      return;
    }

    dispatch({ type: 'SUBMIT_STARTED' });
    const paid: PaidMonthChange = { month: paidMonth, paid: values.isPaid };
    try {
      const saved: Payment =
        occurrence === null
          ? await addPayment(submission.input, values.isPaid ? paid : undefined)
          : await updatePayment(occurrence.payment.id, submission.input, paid);
      dispatch({ type: 'SUBMIT_FINISHED' });
      onClose();
      onSaved({ payment: saved, mode: occurrence === null ? 'created' : 'updated' });
    } catch (error) {
      if (error instanceof PaymentValidationError) {
        dispatch({ type: 'SUBMIT_FAILED', errors: error.errors });
        return;
      }
      dispatch({ type: 'SUBMIT_FAILED', errors: {} });
      await showError('Kaydedilemedi', error);
    }
  }, [values, occurrence, paidMonth, addPayment, updatePayment, onClose, onSaved, showError]);

  const handleSubmit = useCallback(() => {
    if (!isSubmitting) void submit();
  }, [isSubmitting, submit]);

  const togglePaid = useCallback(() => setField('isPaid', !values.isPaid), [values.isPaid, setField]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScreenHeader
          title={isEditing ? 'Ödemeyi düzenle' : 'Yeni ödeme'}
          onBack={onClose}
          backIcon="close"
          trailing={
            occurrence === null ? null : (
              <IconButton
                icon="trash-outline"
                onPress={() => onRequestDelete(occurrence)}
                disabled={isSubmitting}
                accessibilityLabel="Ödemeyi sil"
                color={theme.colors.danger}
                backgroundColor={theme.colors.dangerSoft}
                size={40}
              />
            )
          }
        />

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <AmountField
            label="Tutar"
            value={values.amountText}
            onChangeText={(text) => setField('amountText', text)}
            error={errors.amount}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => nameInputRef.current?.focus()}
            editable={!isSubmitting}
            accessibilityLabel="Tutar, Türk lirası"
          />

          <Section title="Ad">
            <View style={[styles.inputWrapper, errors.name !== undefined && styles.fieldError]}>
              <Ionicons name="create-outline" size={20} color={theme.colors.textSecondary} />
              <TextInput
                ref={nameInputRef}
                value={values.name}
                onChangeText={(text) => setField('name', text)}
                placeholder="Ör. Elektrik"
                maxLength={PAYMENT_NAME_MAX_LENGTH}
                autoCapitalize="sentences"
                returnKeyType="done"
                editable={!isSubmitting}
                style={styles.textInput}
                accessibilityLabel="Ödeme adı"
                {...inputColors}
              />
            </View>
            {errors.name === undefined ? null : <InlineMessage tone="error">{errors.name}</InlineMessage>}
            {showSuggestions ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.chipRow}
              >
                {NAME_SUGGESTIONS.map((suggestion) => (
                  <Chip
                    key={suggestion.name}
                    label={suggestion.name}
                    onPress={() => dispatch({ type: 'SUGGESTION_APPLIED', suggestion })}
                  />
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
                    <Text style={[styles.categoryLabel, isSelected && styles.categoryLabelSelected]} numberOfLines={1}>
                      {PAYMENT_CATEGORY_LABELS[category]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.category === undefined ? null : <InlineMessage tone="error">{errors.category}</InlineMessage>}
          </Section>

          <Section title={isRecurring ? 'İlk son ödeme' : 'Son ödeme'}>
            <Pressable
              onPress={openDatePicker}
              disabled={isSubmitting}
              android_ripple={{ color: theme.colors.ripple }}
              style={[styles.rowCard, errors.firstDueDate !== undefined && styles.fieldError]}
              accessibilityRole="button"
              accessibilityLabel={`Son ödeme ${dueDateLabel}. Değiştirmek için dokun.`}
            >
              <IconBadge icon="calendar" color={theme.colors.primary} backgroundColor={theme.colors.primarySoft} />
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{dueDateLabel}</Text>
                <Text style={styles.rowSubtitle}>{formatRelativeDay(values.firstDueDate, today)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
            </Pressable>
            <View style={styles.chipWrap}>
              {quickDates.map((quick) => (
                <Chip
                  key={quick.label}
                  label={quick.label}
                  selected={quick.value === values.firstDueDate}
                  onPress={() => setField('firstDueDate', quick.value)}
                  disabled={isSubmitting}
                />
              ))}
            </View>
            {Platform.OS === 'ios' && isIosDatePickerVisible ? (
              <DateTimePicker
                value={parseIsoDate(values.firstDueDate) ?? new Date()}
                mode="date"
                display="inline"
                locale="tr-TR"
                themeVariant={theme.scheme}
                accentColor={theme.colors.primary}
                onValueChange={handleDateChange}
              />
            ) : null}
            {errors.firstDueDate === undefined ? null : (
              <InlineMessage tone="error">{errors.firstDueDate}</InlineMessage>
            )}
          </Section>

          <Section title="Tekrar">
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.chipRow}
              accessibilityRole="radiogroup"
            >
              {REPEAT_OPTIONS.map((option) => (
                <Chip
                  key={option.label}
                  label={option.label}
                  selected={option.value === values.repeatMonths}
                  onPress={() => setField('repeatMonths', option.value)}
                  disabled={isSubmitting}
                />
              ))}
            </ScrollView>
            {errors.repeatMonths === undefined ? (
              <InlineMessage tone="info" icon="repeat">
                {describeRepeat(values.firstDueDate, values.repeatMonths)}
              </InlineMessage>
            ) : (
              <InlineMessage tone="error">{errors.repeatMonths}</InlineMessage>
            )}
          </Section>

          <Pressable
            onPress={togglePaid}
            disabled={isSubmitting}
            android_ripple={{ color: theme.colors.ripple }}
            style={[styles.rowCard, values.isPaid && styles.paidCard]}
            accessibilityRole="switch"
            accessibilityState={{ checked: values.isPaid, disabled: isSubmitting }}
            accessibilityLabel={isRecurring ? `Ödendi, yalnızca ${formatMonthLabel(paidMonth)}` : 'Ödendi'}
          >
            <IconBadge
              icon="checkmark"
              color={values.isPaid ? theme.colors.onSuccess : theme.colors.textSecondary}
              backgroundColor={values.isPaid ? theme.colors.success : theme.colors.surfaceMuted}
            />
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>Ödendi</Text>
              {isRecurring ? (
                <Text style={styles.rowSubtitle}>Yalnızca {formatMonthLabel(paidMonth)}</Text>
              ) : null}
            </View>
            <Switch
              value={values.isPaid}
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
          <Button label="Kaydet" icon="checkmark-circle" size="lg" onPress={handleSubmit} loading={isSubmitting} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export function AddEditPaymentModal({ visible, ...formProps }: AddEditPaymentModalProps): React.JSX.Element | null {
  return (
    <ScreenOverlay visible={visible} onClose={formProps.onClose} from="bottom">
      <PaymentForm {...formProps} />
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
    content: {
      paddingHorizontal: 20,
      paddingTop: 4,
      paddingBottom: 24,
      gap: 22,
    },
    fieldError: {
      borderColor: theme.colors.danger,
    },
    inputWrapper: {
      ...cardStyle(theme),
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 54,
      paddingHorizontal: 14,
      borderWidth: 1,
    },
    textInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 16,
      color: theme.colors.textPrimary,
    },
    chipRow: {
      gap: 8,
      paddingRight: 8,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 10,
    },
    categoryTile: {
      ...cardStyle(theme),
      width: '31.5%',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 14,
      paddingHorizontal: 6,
      borderWidth: 1.5,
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
      ...cardStyle(theme),
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderWidth: 1,
      overflow: 'hidden',
    },
    paidCard: {
      borderColor: theme.colors.success,
      backgroundColor: theme.colors.successSoft,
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
    footer: {
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
      backgroundColor: theme.colors.background,
    },
  });
