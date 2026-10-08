import React from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import type { PaymentCategory } from '../../domain/entities/Payment';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/theme';
import type { IoniconName } from './IconButton';

export const CATEGORY_ICONS: Readonly<Record<PaymentCategory, IoniconName>> = {
  UTILITY: 'flash',
  RENT: 'home',
  CREDIT_CARD: 'card',
  LOAN: 'cash',
  SUBSCRIPTION: 'repeat',
  INSURANCE: 'shield-checkmark',
  EDUCATION: 'school',
  TAX: 'receipt',
  OTHER: 'pricetag',
};

export interface CategoryIconProps {
  readonly category: PaymentCategory;
  readonly size?: number;
}

export function CategoryIcon({ category, size = 44 }: CategoryIconProps): React.JSX.Element {
  const { theme } = useTheme();
  const color = theme.categoryColors[category];

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: withAlpha(color, theme.scheme === 'dark' ? 0.18 : 0.12),
      }}
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={CATEGORY_ICONS[category]} size={Math.round(size * 0.48)} color={color} />
    </View>
  );
}
