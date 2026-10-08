import React from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useBackHandler, useOverlayTransition } from '../../hooks/useOverlay';
import { useThemedStyles } from '../../theme/ThemeContext';
import type { Theme } from '../../theme/theme';

const SHEET_EXTENSION = 600;

export interface SheetModalProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  readonly children: React.ReactNode;
}

/**
 * Aynı pencerede alttan açılan modal sayfa. RN `Modal` Android'de ayrı pencere
 * olduğundan klavyeyle çakışır; bu bileşen KeyboardAvoidingView ile klavyenin üstüne çıkar.
 */
export function SheetModal({ visible, onClose, children }: SheetModalProps): React.JSX.Element | null {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { progress, isRendered, sessionKey } = useOverlayTransition(visible);

  useBackHandler(visible, onClose);

  if (!isRendered) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'auto' : 'none'}>
      <Animated.View style={[styles.backdrop, { opacity: progress }]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
        />
      </Animated.View>

      <KeyboardAvoidingView behavior="padding" style={styles.container} pointerEvents="box-none">
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: insets.bottom + 16,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          <React.Fragment key={sessionKey}>{children}</React.Fragment>
          {/* Klavye animasyonu sırasında sayfanın altında boşluk görünmesin. */}
          <View style={styles.extension} pointerEvents="none" />
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.colors.backdrop,
    },
    container: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheet: {
      paddingTop: 10,
      paddingHorizontal: 20,
      borderTopLeftRadius: theme.radius.xl,
      borderTopRightRadius: theme.radius.xl,
      backgroundColor: theme.colors.surface,
    },
    extension: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: -SHEET_EXTENSION,
      height: SHEET_EXTENSION,
      backgroundColor: theme.colors.surface,
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      marginBottom: 16,
      backgroundColor: theme.colors.border,
    },
  });
