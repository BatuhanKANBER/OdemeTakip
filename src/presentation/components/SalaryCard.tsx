import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { formatMoney, type MonthlySummary } from '../../domain/entities/Payment';
import { calculateSalaryBreakdown, type Salary, type SalaryLoad } from '../../domain/entities/Salary';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import { formatPercent, formatPercentPossessive } from '../utils/format';
import { IconButton } from './IconButton';

export interface SalaryCardProps {
  readonly salary: Salary | null;
  readonly summary: MonthlySummary;
  readonly onEdit: () => void;
}

const toWidth = (ratio: number): DimensionValue => `${Math.round(Math.min(Math.max(ratio, 0), 1) * 1000) / 10}%`;

export const SalaryCard = memo(function SalaryCard({ salary, summary, onEdit }: SalaryCardProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (salary === null) {
    return (
      <Pressable
        onPress={onEdit}
        android_ripple={{ color: theme.colors.ripple }}
        style={({ pressed }) => [styles.card, styles.promptCard, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Maaşını ekle. Ödemelerinin maaşının yüzde kaçı olduğunu gör."
      >
        <View style={styles.iconCircle}>
          <Ionicons name="wallet-outline" size={22} color={theme.colors.primary} />
        </View>
        <View style={styles.promptBody}>
          <Text style={styles.promptTitle}>Maaşını ekle</Text>
          <Text style={styles.promptText}>Ödemelerinin maaşının yüzde kaçı olduğunu gör.</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
      </Pressable>
    );
  }

  const breakdown = calculateSalaryBreakdown(summary, salary.monthlyAmount);
  const isExceeded = breakdown.load === 'exceeded';
  const loadColor: Readonly<Record<SalaryLoad, string>> = {
    comfortable: theme.colors.success,
    tight: theme.colors.warning,
    critical: theme.colors.danger,
    exceeded: theme.colors.danger,
  };

  // Aşımda çubuk %100'e ölçeklenir; oranlar ödemelerin kendi içindeki payını gösterir.
  const scale = isExceeded ? breakdown.totalRatio : 1;
  const paidWidth = toWidth(breakdown.paidRatio / scale);
  const pendingWidth = toWidth(breakdown.pendingRatio / scale);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Ionicons name="wallet-outline" size={22} color={theme.colors.primary} />
        </View>
        <View style={styles.headerBody}>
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
          color={theme.colors.textPrimary}
          size={40}
        />
      </View>

      {summary.totalCount === 0 ? (
        <Text style={styles.headline}>Bu ay için ödeme yok, maaşının tamamı serbest.</Text>
      ) : (
        <Text style={styles.headline} accessibilityLiveRegion="polite">
          Maaşının{' '}
          <Text style={[styles.headlineStrong, { color: loadColor[breakdown.load] }]}>
            {formatPercentPossessive(breakdown.totalRatio)}
          </Text>{' '}
          ödemelere gidiyor
        </Text>
      )}

      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityLabel="Ödemelerin maaşa oranı"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(breakdown.totalRatio, 1) * 100) }}
      >
        <View style={[styles.segment, { width: paidWidth, backgroundColor: theme.colors.primary }]} />
        <View style={[styles.segment, { width: pendingWidth, backgroundColor: theme.colors.warning }]} />
      </View>

      <View style={styles.legend}>
        <LegendItem color={theme.colors.primary} label="Ödenen" value={formatPercent(breakdown.paidRatio)} />
        <LegendItem color={theme.colors.warning} label="Bekleyen" value={formatPercent(breakdown.pendingRatio)} />
        {isExceeded ? null : (
          <LegendItem
            color={theme.colors.surfaceMuted}
            label="Serbest"
            value={formatPercent(1 - breakdown.totalRatio)}
          />
        )}
      </View>

      <View style={[styles.footer, isExceeded && styles.footerDanger]}>
        <Ionicons
          name={isExceeded ? 'alert-circle' : 'leaf-outline'}
          size={16}
          color={isExceeded ? theme.colors.danger : theme.colors.textSecondary}
        />
        <Text style={[styles.footerText, isExceeded && styles.footerTextDanger]}>
          {isExceeded
            ? `Ödemeler maaşını ${formatMoney(-breakdown.freeAmount)} aşıyor`
            : `Ödemelerden sonra kalan: ${formatMoney(breakdown.freeAmount)}`}
        </Text>
      </View>
    </View>
  );
});

interface LegendItemProps {
  readonly color: string;
  readonly label: string;
  readonly value: string;
}

function LegendItem({ color, label, value }: LegendItemProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>
        {label} <Text style={styles.legendValue}>{value}</Text>
      </Text>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      padding: 16,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.border,
      overflow: 'hidden',
    },
    pressed: {
      opacity: 0.85,
    },
    promptCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    promptBody: {
      flex: 1,
    },
    promptTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
    promptText: {
      marginTop: 2,
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.textSecondary,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primarySoft,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    headerBody: {
      flex: 1,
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
    track: {
      flexDirection: 'row',
      height: 12,
      marginTop: 12,
      borderRadius: 6,
      overflow: 'hidden',
      backgroundColor: theme.colors.surfaceMuted,
    },
    segment: {
      height: '100%',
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
    footerDanger: {
      borderTopColor: theme.colors.dangerSoft,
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
