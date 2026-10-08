import React from 'react';

import type { PaymentCategory } from '../../domain/entities/Payment';
import { useTheme } from '../theme/ThemeContext';
import { withAlpha } from '../theme/theme';
import { IconBadge } from './ui/IconBadge';
import type { IoniconName } from './ui/IconButton';

const CATEGORY_ICONS: Readonly<Record<PaymentCategory, IoniconName>> = {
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
    <IconBadge
      icon={CATEGORY_ICONS[category]}
      size={size}
      color={color}
      backgroundColor={withAlpha(color, theme.scheme === 'dark' ? 0.18 : 0.12)}
    />
  );
}
