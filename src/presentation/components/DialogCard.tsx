import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { DialogTone } from '../context/DialogContext';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { Theme } from '../theme/theme';
import type { IoniconName } from './IconButton';

export interface DialogContent {
  readonly title: string;
  readonly message: string | undefined;
  readonly tone: DialogTone;
  readonly confirmLabel: string;
  /** `null` → tek düğmeli bilgi diyaloğu. */
  readonly cancelLabel: string | null;
}

export interface DialogCardProps {
  readonly content: DialogContent;
  readonly progress: Animated.Value;
  readonly isInteractive: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

const TONE_ICONS: Readonly<Record<DialogTone, IoniconName>> = {
  info: 'information-circle',
  warning: 'alert-circle',
  danger: 'trash',
};

const MAX_WIDTH = 400;
const SIDE_MARGIN = 24;

export function DialogCard({ content, progress, isInteractive, onConfirm, onCancel }: DialogCardProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();

  const { title, message, tone, confirmLabel, cancelLabel } = content;
  const isAlert = cancelLabel === null;
  // Bilgi diyaloğunda hata gösteriliyorsa çöp kutusu yerine uyarı ikonu daha doğru.
  const icon = tone === 'danger' && isAlert ? 'alert-circle' : TONE_ICONS[tone];

  const toneColors = {
    info: { soft: theme.colors.primarySoft, strong: theme.colors.primary, onStrong: theme.colors.onPrimary },
    warning: { soft: theme.colors.warningSoft, strong: theme.colors.primary, onStrong: theme.colors.onPrimary },
    danger: { soft: theme.colors.dangerSoft, strong: theme.colors.danger, onStrong: theme.colors.onDanger },
  }[tone];
  const iconColor = tone === 'warning' ? theme.colors.warning : toneColors.strong;
  // Bilgi diyaloğunun tek düğmesi her zaman ana renktedir; kırmızı yalnızca yıkıcı onaylarda.
  const confirmColors = isAlert
    ? { background: theme.colors.primary, text: theme.colors.onPrimary }
    : { background: toneColors.strong, text: toneColors.onStrong };

  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={isInteractive ? 'auto' : 'none'}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        {/* Dışarı dokunmak vazgeçmek demek; ekran okuyucu için asıl düğmeler yeterli. */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessible={false} importantForAccessibility="no" />
      </Animated.View>

      <View style={styles.center} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.card,
            { width: Math.min(width - SIDE_MARGIN * 2, MAX_WIDTH), opacity: progress, transform: [{ scale }] },
          ]}
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
        >
          <View style={[styles.iconCircle, { backgroundColor: toneColors.soft }]}>
            <Ionicons name={icon} size={28} color={iconColor} />
          </View>

          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {message === undefined ? null : <Text style={styles.message}>{message}</Text>}

          <View style={styles.actions}>
            {isAlert ? null : (
              <Pressable
                onPress={onCancel}
                android_ripple={{ color: theme.colors.ripple }}
                style={({ pressed }) => [styles.button, styles.cancelButton, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Text style={[styles.buttonText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                  {cancelLabel}
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={onConfirm}
              android_ripple={{ color: theme.colors.rippleOnPrimary }}
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: confirmColors.background },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.buttonText, { color: confirmColors.text }]} numberOfLines={1}>
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.backdrop,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    card: {
      alignItems: 'center',
      paddingTop: 24,
      paddingHorizontal: 22,
      paddingBottom: 20,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface,
      elevation: 12,
      shadowColor: '#000000',
      shadowOpacity: 0.22,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 12 },
    },
    iconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    title: {
      fontSize: 19,
      fontWeight: '800',
      lineHeight: 25,
      textAlign: 'center',
      color: theme.colors.textPrimary,
    },
    message: {
      marginTop: 8,
      fontSize: 15,
      lineHeight: 21,
      textAlign: 'center',
      color: theme.colors.textSecondary,
    },
    actions: {
      flexDirection: 'row',
      alignSelf: 'stretch',
      gap: 10,
      marginTop: 22,
    },
    button: {
      flex: 1,
      minHeight: 50,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 12,
      borderRadius: theme.radius.lg,
      overflow: 'hidden',
    },
    cancelButton: {
      backgroundColor: theme.colors.surfaceMuted,
    },
    buttonText: {
      fontSize: 16,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.85,
    },
  });
