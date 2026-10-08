import React from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { IoniconName } from './IconButton';

export interface IconBadgeProps {
  readonly icon: IoniconName;
  readonly color: string;
  readonly backgroundColor: string;
  readonly size?: number;
  readonly shape?: 'circle' | 'rounded';
}

/** Renkli zemin üzerinde ikon: kategori, ayar satırı, diyalog vb. */
export function IconBadge({
  icon,
  color,
  backgroundColor,
  size = 40,
  shape = 'rounded',
}: IconBadgeProps): React.JSX.Element {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: shape === 'circle' ? size / 2 : Math.round(size * 0.3),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor,
      }}
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={icon} size={Math.round(size * 0.5)} color={color} />
    </View>
  );
}
