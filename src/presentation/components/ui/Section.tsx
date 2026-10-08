import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';

export interface SectionProps {
  readonly title: string;
  readonly footnote?: string;
  readonly children: React.ReactNode;
}

/** Başlıklı içerik grubu (form ve ayar bölümleri). */
export function Section({ title, footnote, children }: SectionProps): React.JSX.Element {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
      {footnote === undefined ? null : <Text style={styles.footnote}>{footnote}</Text>}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    section: {
      gap: 10,
    },
    title: {
      marginLeft: 4,
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.textSecondary,
    },
    footnote: {
      marginHorizontal: 4,
      fontSize: 12,
      lineHeight: 17,
      color: theme.colors.textSecondary,
    },
  });
