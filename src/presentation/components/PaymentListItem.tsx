import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { PAYMENT_CATEGORY_LABELS, formatMoney, type IsoDate, type MinorUnits, type Payment } from '../../domain/entities/Payment';
import { shareOfSalary } from '../../domain/entities/Salary';
import { cardStyle, sharedStyles } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { toneColor, type Theme } from '../theme/theme';
import { describeDue, formatDayMonth, formatPercent, formatPercentPossessive } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

export interface PaymentListItemProps {
  readonly payment: Payment;
  readonly today: IsoDate;
  /** Tanımlıysa ödemenin maaşa oranı gösterilir. */
  readonly salaryAmount: MinorUnits | null;
  readonly onPress: (payment: Payment) => void;
  readonly onLongPress: (payment: Payment) => void;
  readonly onToggleStatus: (payment: Payment) => void;
}

export const PaymentListItem = memo(function PaymentListItem({
  payment,
  today,
  salaryAmount,
  onPress,
  onLongPress,
  onToggleStatus,
}: PaymentListItemProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isPaid = payment.status === 'PAID';
  const due = describeDue(payment, today);
  const category = PAYMENT_CATEGORY_LABELS[payment.category];
  const share = salaryAmount === null ? null : shareOfSalary(payment.amount, salaryAmount);
  const shareLabel = share === null ? '' : `, maaşının ${formatPercentPossessive(share)}`;

  return (
    <Pressable
      onPress={() => onPress(payment)}
      onLongPress={() => onLongPress(payment)}
      android_ripple={{ color: theme.colors.ripple }}
      style={({ pressed }) => [styles.card, pressed && sharedStyles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${payment.name}, ${category}, ${formatMoney(payment.amount)}${shareLabel}, ${due.label}`}
      accessibilityHint="Düzenlemek için dokun, silmek için basılı tut."
    >
      <CategoryIcon category={payment.category} />

      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, isPaid && styles.muted]} numberOfLines={1}>
            {payment.name}
          </Text>
          {share === null ? null : (
            <View style={styles.sharePill}>
              <Text style={styles.shareText}>{formatPercent(share)}</Text>
            </View>
          )}
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {formatDayMonth(payment.dueDate)} · {category}
        </Text>
      </View>

      <View style={styles.trailing}>
        <Text style={[styles.amount, isPaid && styles.muted]} numberOfLines={1}>
          {formatMoney(payment.amount)}
        </Text>
        <Text style={[styles.due, { color: toneColor(theme, due.tone) }]} numberOfLines={1}>
          {due.label}
        </Text>
      </View>

      <Pressable
        onPress={() => onToggleStatus(payment)}
        hitSlop={10}
        style={({ pressed }) => [styles.check, isPaid && styles.checkActive, pressed && sharedStyles.pressed]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isPaid }}
        accessibilityLabel={`${payment.name}: ${isPaid ? 'ödenmedi' : 'ödendi'} olarak işaretle`}
      >
        <Ionicons name="checkmark" size={20} color={isPaid ? theme.colors.onSuccess : theme.colors.textMuted} />
      </Pressable>
    </Pressable>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      ...cardStyle(theme),
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingLeft: 14,
      paddingRight: 12,
      overflow: 'hidden',
    },
    body: {
      flex: 1,
      minWidth: 0,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    name: {
      flexShrink: 1,
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    sharePill: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.surfaceMuted,
    },
    shareText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    meta: {
      marginTop: 3,
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    muted: {
      color: theme.colors.textSecondary,
    },
    trailing: {
      alignItems: 'flex-end',
      maxWidth: '42%',
    },
    amount: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    due: {
      marginTop: 3,
      fontSize: 12,
      fontWeight: '600',
    },
    check: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: theme.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkActive: {
      borderColor: theme.colors.success,
      backgroundColor: theme.colors.success,
    },
  });
