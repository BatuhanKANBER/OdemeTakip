import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { THEME_ACCENTS, type ThemeAccent } from '../../domain/entities/Appearance';
import { THEME_ACCENT_LABELS } from '../theme/appearanceMeta';
import { sharedStyles } from '../theme/styles';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getTheme, type Theme } from '../theme/theme';

export interface AccentPickerProps {
  readonly value: ThemeAccent;
  readonly onChange: (accent: ThemeAccent) => void;
}

const SWATCH_SIZE = 46;
const DIAMOND_SIZE = SWATCH_SIZE * Math.SQRT2;

export function AccentPicker({ value, onChange }: AccentPickerProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container} accessibilityRole="radiogroup">
      {THEME_ACCENTS.map((accent) => {
        const preview = getTheme(theme.scheme, accent).colors;
        const isSelected = accent === value;
        return (
          <Pressable
            key={accent}
            onPress={() => onChange(accent)}
            hitSlop={4}
            style={({ pressed }) => [styles.item, pressed && sharedStyles.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${THEME_ACCENT_LABELS[accent]} tema rengi`}
          >
            <View style={[styles.ring, { borderColor: isSelected ? preview.primary : 'transparent' }]}>
              <View style={[styles.swatch, { backgroundColor: preview.hero }]}>
                <View style={[styles.swatchHalf, { backgroundColor: preview.primary }]} />
                {isSelected ? (
                  <View style={styles.check}>
                    <Ionicons name="checkmark" size={20} color={preview.onHero} />
                  </View>
                ) : null}
              </View>
            </View>
            <Text style={[styles.label, isSelected && styles.labelSelected]} numberOfLines={1}>
              {THEME_ACCENT_LABELS[accent]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 16,
      paddingHorizontal: 10,
    },
    item: {
      flex: 1,
      alignItems: 'center',
      gap: 8,
    },
    ring: {
      padding: 3,
      borderRadius: (SWATCH_SIZE + 10) / 2,
      borderWidth: 2,
    },
    swatch: {
      width: SWATCH_SIZE,
      height: SWATCH_SIZE,
      borderRadius: SWATCH_SIZE / 2,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Sağ alt yarı ana rengi, sol üst yarı kart (hero) rengini gösterir: merkezi sağ alt köşede
    // olan 45° döndürülmüş kare, ters köşegenin altını tam olarak kaplar.
    swatchHalf: {
      position: 'absolute',
      width: DIAMOND_SIZE,
      height: DIAMOND_SIZE,
      top: SWATCH_SIZE - DIAMOND_SIZE / 2,
      left: SWATCH_SIZE - DIAMOND_SIZE / 2,
      transform: [{ rotate: '45deg' }],
    },
    check: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.28)',
    },
    label: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.colors.textSecondary,
    },
    labelSelected: {
      fontWeight: '700',
      color: theme.colors.textPrimary,
    },
  });
