import React from 'react';
import { Image, View } from 'react-native';

import logoMark from '../../../assets/logo-mark.png';
import { useTheme } from '../theme/ThemeContext';

export interface BrandLogoProps {
  readonly size?: number;
}

/** Uygulama logosu; tema rengine göre yumuşak bir zemin üzerinde gösterilir. */
export function BrandLogo({ size = 48 }: BrandLogoProps): React.JSX.Element {
  const { theme } = useTheme();
  const inset = Math.round(size * 0.08);

  return (
    <View
      style={{
        width: size,
        height: size,
        padding: inset,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: theme.colors.primarySoft,
      }}
      accessibilityRole="image"
      accessibilityLabel="OdemeTakip logosu"
    >
      <Image source={logoMark} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </View>
  );
}
