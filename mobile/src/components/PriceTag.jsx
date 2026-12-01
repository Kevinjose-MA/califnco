// Shows the right price for the signed-in user.
// Dealers: wholesale price + struck-through retail price + "Wholesale" badge.
import { View } from 'react-native';

import { AppText, Badge } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { discountPercent, formatINR, isDealer } from '@/lib/format';

export default function PriceTag({ product, size = 'md', showBadge = true }) {
  const { profile } = useAuth();
  const { colors } = useTheme();
  const big = size === 'lg';

  if (!isDealer(profile)) {
    return (
      <AppText size={big ? 'xxl' : 'lg'} weight="800" style={{ color: colors.primary }}>
        {formatINR(product.customerPrice)}
      </AppText>
    );
  }

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
        <AppText size={big ? 'xxl' : 'lg'} weight="800" style={{ color: colors.primary }}>
          {formatINR(product.dealerPrice)}
        </AppText>
        <AppText size={big ? 'md' : 'xs'} muted style={{ textDecorationLine: 'line-through' }}>
          {formatINR(product.customerPrice)}
        </AppText>
        {big && (
          <AppText size="sm" weight="700" style={{ color: colors.success }}>
            {discountPercent(product)}% off
          </AppText>
        )}
      </View>
      {showBadge && <Badge label="Wholesale" tone="success" icon="pricetags" />}
    </View>
  );
}
