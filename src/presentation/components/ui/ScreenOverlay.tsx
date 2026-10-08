import React from 'react';
import { Animated, StyleSheet, useWindowDimensions } from 'react-native';

import { useBackHandler, useOverlayTransition } from '../../hooks/useOverlay';

export interface ScreenOverlayProps {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** Açılış yönü: form ekranları alttan, sayfa geçişleri sağdan. */
  readonly from?: 'bottom' | 'right';
  readonly children: React.ReactNode;
}

/**
 * Aynı pencerede tam ekran katman. RN `Modal` Android'de ayrı pencere olduğundan
 * edge-to-edge modunda klavye olaylarını almaz; aynı pencerede kalmak KeyboardAvoidingView'ı çalıştırır.
 */
export function ScreenOverlay({ visible, onClose, from = 'bottom', children }: ScreenOverlayProps): React.JSX.Element | null {
  const { width, height } = useWindowDimensions();
  const { progress, isRendered, sessionKey } = useOverlayTransition(visible);

  useBackHandler(visible, onClose);

  if (!isRendered) return null;

  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [from === 'right' ? width : height, 0] });
  const transform = from === 'right' ? [{ translateX: offset }] : [{ translateY: offset }];

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transform }]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityViewIsModal
    >
      <React.Fragment key={sessionKey}>{children}</React.Fragment>
    </Animated.View>
  );
}
