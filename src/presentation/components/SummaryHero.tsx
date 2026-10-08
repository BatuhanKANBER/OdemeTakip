import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { formatMoney, type MonthlySummary } from '../../domain/entities/Payment';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import type { IoniconName } from './ui/IconButton';
import { ProgressBar } from './ui/ProgressBar';

export interface UpcomingHint {
  readonly name: string;
  readonly dueLabel: string;
}

export interface SummaryHeroProps {
  readonly summary: MonthlySummary;
  readonly upcoming: UpcomingHint | null;
}

interface StatusLine {
  readonly icon: IoniconName;
  readonly text: string;
  readonly variant: 'danger' | 'success' | 'info';
}

function getStatusLine(summary: MonthlySummary, upcoming: UpcomingHint | null): StatusLine {
  if (summary.totalCount === 0) return { icon: 'calendar-clear-outline', text: 'Henüz ödeme yok', variant: 'info' };
  if (summary.overdueCount > 0) {
    return {
      icon: 'alert-circle',
      text: `${summary.overdueCount} gecikmiş · ${formatMoney(summary.overdueAmount)}`,
      variant: 'danger',
    };
  }
  if (summary.pendingCount === 0) return { icon: 'checkmark-circle', text: 'Hepsi ödendi', variant: 'success' };
  if (upcoming !== null) return { icon: 'time', text: `Sıradaki: ${upcoming.name} · ${upcoming.dueLabel}`, variant: 'info' };
  return { icon: 'time', text: `${summary.pendingCount} ödeme bekliyor`, variant: 'info' };
}

export const SummaryHero = memo(function SummaryHero({ summary, upcoming }: SummaryHeroProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  const ratio = summary.totalAmount > 0 ? summary.paidAmount / summary.totalAmount : 0;
  const status = getStatusLine(summary, upcoming);
  const statusColors = {
    danger: { background: theme.colors.dangerSoft, foreground: theme.colors.danger },
    success: { background: theme.colors.successSoft, foreground: theme.colors.success },
    info: { background: theme.colors.heroTrack, foreground: theme.colors.onHero },
  }[status.variant];

  const stats: ReadonlyArray<{ readonly label: string; readonly value: string }> = [
    { label: 'Ödenen', value: formatMoney(summary.paidAmount) },
    { label: 'Toplam', value: formatMoney(summary.totalAmount) },
    { label: 'Ödeme', value: `${summary.paidCount}/${summary.totalCount}` },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.caption}>Kalan</Text>
        <View style={styles.percentPill}>
          <Text style={styles.percentText}>%{Math.round(ratio * 100)} ödendi</Text>
        </View>
      </View>

      <Text style={styles.remaining} adjustsFontSizeToFit numberOfLines={1}>
        {formatMoney(summary.remainingAmount)}
      </Text>

      <View style={styles.progress}>
        <ProgressBar
          segments={[{ ratio, color: theme.colors.heroFill }]}
          trackColor={theme.colors.heroTrack}
          accessibilityLabel="Ödeme ilerlemesi"
        />
      </View>

      <View style={styles.stats}>
        {stats.map((stat, index) => (
          <React.Fragment key={stat.label}>
            {index > 0 ? <View style={styles.statDivider} /> : null}
            <View style={styles.stat}>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statValue} adjustsFontSizeToFit numberOfLines={1}>
                {stat.value}
              </Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      <View style={[styles.statusPill, { backgroundColor: statusColors.background }]} accessibilityLiveRegion="polite">
        <Ionicons name={status.icon} size={16} color={statusColors.foreground} />
        <Text style={[styles.statusText, { color: statusColors.foreground }]} numberOfLines={1}>
          {status.text}
        </Text>
      </View>
    </View>
  );
});

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    card: {
      padding: 20,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.hero,
      elevation: 4,
      shadowColor: theme.colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    caption: {
      fontSize: 14,
      fontWeight: '500',
      color: theme.colors.onHeroMuted,
    },
    percentPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.heroTrack,
    },
    percentText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.onHero,
    },
    remaining: {
      marginTop: 6,
      fontSize: 36,
      fontWeight: '800',
      letterSpacing: -0.5,
      color: theme.colors.onHero,
    },
    progress: {
      marginTop: 16,
    },
    stats: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 18,
    },
    stat: {
      flex: 1,
    },
    statDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      marginHorizontal: 12,
      backgroundColor: theme.colors.heroTrack,
    },
    statLabel: {
      fontSize: 12,
      color: theme.colors.onHeroMuted,
    },
    statValue: {
      marginTop: 2,
      fontSize: 15,
      fontWeight: '700',
      color: theme.colors.onHero,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      maxWidth: '100%',
      marginTop: 16,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: theme.radius.pill,
    },
    statusText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '600',
    },
  });
