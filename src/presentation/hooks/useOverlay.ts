import { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing } from 'react-native';

export interface OverlayTransition {
  /** 0 = kapalı, 1 = açık */
  readonly progress: Animated.Value;
  /** Kapanış animasyonu bitene kadar `true` kalır. */
  readonly isRendered: boolean;
  /** Her açılışta artar; içerik bu anahtarla yeniden kurularak sıfırlanır. */
  readonly sessionKey: number;
}

const ENTER_DURATION_MS = 280;
const EXIT_DURATION_MS = 220;

export function useOverlayTransition(visible: boolean): OverlayTransition {
  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [sessionKey, setSessionKey] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  const [isRendered, setIsRendered] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSessionKey((key) => key + 1);
      setIsRendered(true);
    }
  }

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? ENTER_DURATION_MS : EXIT_DURATION_MS,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished && !visible) setIsRendered(false);
    });
    return () => animation.stop();
  }, [visible, progress]);

  return { progress, isRendered, sessionKey };
}

/** `enabled` iken Android geri tuşunu yakalar. */
export function useBackHandler(enabled: boolean, onBack: () => void): void {
  useEffect(() => {
    if (!enabled) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [enabled, onBack]);
}
