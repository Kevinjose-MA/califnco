// Grid / carousel card for a product.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import PriceTag from '@/components/PriceTag';
import { AppText, PressableScale, Skeleton } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { cloudinaryUrl } from '@/lib/format';

export default function ProductCard({ product, width, index = 0 }) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).duration(300)} style={{ width }}>
      <PressableScale
        onPress={() => router.push(`/product/${product.id}`)}
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.imageWrap, { backgroundColor: '#FFFFFF' }]}>
          <Image
            source={cloudinaryUrl(product.imageUrl, 400)}
            style={styles.image}
            contentFit="contain"
            transition={200}
            recyclingKey={product.id}
          />
          {product.stock <= 0 && (
            <View style={[styles.oos, { backgroundColor: colors.danger }]}>
              <AppText size="xs" weight="700" style={{ color: '#fff' }}>Out of stock</AppText>
            </View>
          )}
        </View>
        <View style={styles.body}>
          <AppText size="xs" muted numberOfLines={1}>{product.brand} · {product.category}</AppText>
          <AppText size="sm" weight="600" numberOfLines={2} style={{ minHeight: 36 }}>
            {product.name}
          </AppText>
          <View style={styles.rating}>
            <Ionicons name="star" size={12} color="#F5A524" />
            <AppText size="xs" muted>{product.rating?.toFixed(1)}</AppText>
          </View>
          <PriceTag product={product} />
        </View>
      </PressableScale>
    </Animated.View>
  );
}

export function ProductCardSkeleton({ width }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { width, backgroundColor: colors.card, borderColor: colors.border }]}>
      <Skeleton height={140} r={0} />
      <View style={[styles.body, { gap: 8 }]}>
        <Skeleton width="60%" height={10} />
        <Skeleton height={14} />
        <Skeleton width="40%" height={18} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  imageWrap: { height: 140, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  oos: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  body: { padding: spacing.md, gap: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
