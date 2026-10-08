import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { formatMoney, type MonthlySummary } from '../../domain/entities/Payment';
import { calculateSalaryBreakdown, type Salary, type SalaryLoad } from '../../domain/entities/Salary';
import { cardStyle, sharedStyles } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { toneColor, type Theme, type Tone } from '../theme/theme';
import { formatPercent, formatPercentPossessive } from '../utils/format';
import { IconBadge } from './ui/IconBadge';
import { IconButton } from './ui/IconButton';
import { ProgressBar } from './ui/ProgressBar';

export interface SalaryCardProps {
  readonly salary: Salary | null;
  readonly summary: MonthlySummary;
  readonly onEdit: () => void;
}

const LOAD_TONES: Readonly<Record<SalaryLoad, Tone>> = {
  comfortable: 'success',
  tight: 'warning',
  critical: 'danger',
  exceeded: 'danger',
};

export const SalaryCard = memo(function SalaryCard({ salary, summary, onEdit }: SalaryCardProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const walletBadge = (
    <IconBadge icon="wallet-outline" size={44} color={theme.colors.primary} backgroundColor={theme.colors.primarySoft} />
  );

  if (salary === null) {
    return (
      <Pressable
        onPress={onEdit}
        android_ripple={{ color: theme.colors.ripple }}
        style={({ pressed }) => [styles.card, styles.promptCard, pressed && sharedStyles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Maaşını ekle"
      >
        {walletBadge}
        <View style={styles.flex}>
          <Text style={styles.promptTitle}>Maaşını ekle</Text>
          <Text style={styles.promptText}>Ödemelerin maaşa oranını gör.</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
      </Pressable>
    );
  }

  const breakdown = calculateSalaryBreakdown(summary, salary.monthlyAmount);
  const isExceeded = breakdown.load === 'exceeded';
  const legend = [
    { label: 'Ödenen', value: breakdown.paidRatio, color: theme.colors.primary },
    { label: 'Bekleyen', value: breakdown.pendingRatio, color: theme.colors.warning },
    ...(isExceeded ? [] : [{ label: 'Serbest', value: 1 - breakdown.totalRatio, color: theme.colors.surfaceMuted }]),
  ];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        {walletBadge}
        <View style={styles.flex}>
          <Text style={styles.caption}>Aylık net maaş</Text>
          <Text style={styles.salary} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(salary.monthlyAmount)}
          </Text>
        </View>
        <IconButton
          icon="create-outline"
          onPress={onEdit}
          accessibilityLabel="Maaşı düzenle"
          backgroundColor={theme.colors.surfaceMuted}
          size={40}
        />
      </View>

      {summary.totalCount === 0 ? (
        <Text style={styles.headline}>Bu ay ödeme yok.</Text>
      ) : (
        <Text style={styles.headline} accessibilityLiveRegion="polite">
          Maaşının{' '}
          <Text style={[styles.headlineStrong, { color: toneColor(theme, LOAD_TONES[breakdown.load]) }]}>
            {formatPercentPossessive(breakdown.totalRatio)}
          </Text>{' '}
          ödemelere gidiyor
        </Text>
      )}

      <View style={styles.progress}>
        <ProgressBar
          segments={[
            { ratio: breakdown.paidRatio, color: theme.colors.primary },
            { ratio: breakdown.pendingRatio, color: theme.colors.warning },
          ]}
          trackColor={theme.colors.surfaceMuted}
          height={12}
          accessibilityLabel="Ödemelerin maaşa oranı"
        />
      </View>

      <View style={styles.legend}>
        {legend.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Text style={styles.legendLabel}>
              {item.label} <Text style={styles.legendValue}>{formatPercent(item.value)}</Text>
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Ionicons
          name={isExceeded ? 'alert-circle' : 'leaf-outline'}
          size={16}
          color={isExceeded ? theme.colors.danger : theme.colors.textSecondary}
        />
        <Text style={[styles.footerText, isExceeded && styles.footerTextDanger]}>
          {isExceeded
            ? `Maaşı ${formatMoney(-breakdown.freeAmount)} aşıyor`
            : `Maaştan kalan: ${formatMoney(breakdown.freeAmount)}`}
        </Text>
      </View>
    </View>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      ...cardStyle(theme),
      padding: 16,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
    },
    flex: {
      flex: 1,
    },
    promptCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    promptTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    promptText: {
      marginTop: 2,
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    caption: {
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    salary: {
      marginTop: 1,
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    headline: {
      marginTop: 16,
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '500',
      color: theme.colors.textPrimary,
    },
    headlineStrong: {
      fontSize: 18,
      fontWeight: '800',
    },
    progress: {
      marginTop: 12,
    },
    legend: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 16,
      rowGap: 6,
      marginTop: 10,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
    },
    legendLabel: {
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    legendValue: {
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border,
    },
    footerText: {
      flexShrink: 1,
      fontSize: 13,
      color: theme.colors.textSecondary,
    },
    footerTextDanger: {
      fontWeight: '600',
      color: theme.colors.danger,
    },
  });
