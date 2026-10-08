import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { DialogTone } from '../../context/DialogContext';
import { useTheme, useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';
import { Button } from './Button';
import { IconBadge } from './IconBadge';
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

const MAX_WIDTH = 400;
const SIDE_MARGIN = 24;

function getToneVisual(theme: Theme, tone: DialogTone, isAlert: boolean): { icon: IoniconName; color: string; soft: string } {
  switch (tone) {
    case 'danger':
      // Hata bildiriminde çöp kutusu yerine uyarı ikonu.
      return { icon: isAlert ? 'alert-circle' : 'trash', color: theme.colors.danger, soft: theme.colors.dangerSoft };
    case 'warning':
      return { icon: 'alert-circle', color: theme.colors.warning, soft: theme.colors.warningSoft };
    case 'info':
      return { icon: 'information-circle', color: theme.colors.primary, soft: theme.colors.primarySoft };
  }
}

export function DialogCard({ content, progress, isInteractive, onConfirm, onCancel }: DialogCardProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { width } = useWindowDimensions();

  const { title, message, tone, confirmLabel, cancelLabel } = content;
  const isAlert = cancelLabel === null;
  const visual = getToneVisual(theme, tone, isAlert);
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
          <IconBadge icon={visual.icon} size={56} shape="circle" color={visual.color} backgroundColor={visual.soft} />
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {message === undefined ? null : <Text style={styles.message}>{message}</Text>}

          <View style={styles.actions}>
            {isAlert ? null : <Button label={cancelLabel} onPress={onCancel} variant="secondary" style={styles.action} />}
            <Button
              label={confirmLabel}
              onPress={onConfirm}
              // Kırmızı yalnızca yıkıcı onaylarda; bilgi diyaloğunun tek düğmesi ana renkte.
              variant={tone === 'danger' && !isAlert ? 'danger' : 'primary'}
              style={styles.action}
            />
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
    title: {
      marginTop: 14,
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
    action: {
      flex: 1,
      paddingHorizontal: 12,
    },
  });
