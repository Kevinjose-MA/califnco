// Product detail: image (tap for zoomable lightbox), price for the user's role,
// quantity stepper (dealer minimums), specs, description, related products.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ImageLightbox from '@/components/ImageLightbox';
import PriceTag from '@/components/PriceTag';
import ProductCard from '@/components/ProductCard';
import QtyStepper from '@/components/QtyStepper';
import { AppText, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useProducts } from '@/context/ProductsContext';
import { useTheme } from '@/context/ThemeContext';
import { cloudinaryUrl, formatINR, isDealer, maxQtyFor, minQtyFor, unitPriceFor } from '@/lib/format';

// "purificationRate" -> "Purification rate"
const labelize = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/\b(Tds|Ph)\b/gi, (m) => m.toUpperCase());

export default function ProductDetail() {
  const { id } = useLocalSearchParams();
  const { byId, products, loading } = useProducts();
  const { profile } = useAuth();
  const { add, qtyOf } = useCart();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const product = byId[id];
  const dealer = isDealer(profile);

  // The chosen quantity is remembered per product; until the user changes it,
  // it defaults to the minimum (1, or minDealerQty for dealers). Deriving it
  // instead of resetting it in an effect means unrelated profile updates
  // (e.g. the push token being saved) can't wipe the user's selection.
  const [picked, setPicked] = useState({ productId: null, qty: 0 });
  const qty = product && picked.productId === product.id ? picked.qty : product ? minQtyFor(product, profile) : 1;
  const setQty = (n) => setPicked({ productId: product.id, qty: n });
  const [zoom, setZoom] = useState(false);
  const [added, setAdded] = useState(false);

  const related = useMemo(
    () => (product ? products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 8) : []),
    [product, products]
  );

  if (!product) {
    return loading ? (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Skeleton height={300} r={radius.lg} />
        <Skeleton width="70%" height={22} />
        <Skeleton width="40%" height={28} />
      </View>
    ) : (
      <EmptyState icon="alert-circle-outline" title="Product not found" message="It may have been removed from the catalog." action={<Button title="Back to shop" onPress={() => router.replace('/shop')} />} />
    );
  }

  const outOfStock = product.stock <= 0;
  const inCart = qtyOf(product.id);
  const total = unitPriceFor(product, profile) * qty;

  const addToCart = () => {
    add(product, qty);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  return (
    <>
      <Stack.Screen options={{ title: product.category }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}>
        <Pressable onPress={() => setZoom(true)} accessibilityLabel="Open image" style={styles.hero}>
          <Image source={cloudinaryUrl(product.imageUrl, 900)} style={styles.heroImg} contentFit="contain" transition={250} />
          <View style={[styles.zoomHint, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="expand" size={14} color={colors.primary} />
            <AppText size="xs" weight="700" style={{ color: colors.primary }}>Tap to zoom</AppText>
          </View>
        </Pressable>

        <Animated.View entering={FadeInDown.duration(350)} style={styles.body}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Badge label={product.brand} />
            {outOfStock ? (
              <Badge label="Out of stock" tone="danger" />
            ) : product.stock < 15 ? (
              <Badge label={`Only ${product.stock} left`} tone="warning" />
            ) : (
              <Badge label="In stock" tone="success" icon="checkmark" />
            )}
          </View>

          <AppText size="xl" weight="800">{product.name}</AppText>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Ionicons key={i} name={product.rating >= i ? 'star' : product.rating >= i - 0.5 ? 'star-half' : 'star-outline'} size={16} color="#F5A524" />
            ))}
            <AppText size="sm" muted> {product.rating?.toFixed(1)}</AppText>
          </View>

          <PriceTag product={product} size="lg" />
          {dealer && (
            <AppText size="sm" muted>
              Minimum order: {product.minDealerQty} units · Inclusive of GST
            </AppText>
          )}

          {!outOfStock && (
            <Card style={styles.qtyCard}>
              <View style={{ gap: 2 }}>
                <AppText weight="700">Quantity</AppText>
                <AppText size="sm" muted>Total {formatINR(total)}</AppText>
              </View>
              <QtyStepper
                value={qty}
                min={minQtyFor(product, profile)}
                max={maxQtyFor(product, profile)}
                bulkStep={dealer ? 10 : undefined}
                onChange={setQty}
              />
            </Card>
          )}

          <AppText size="lg" weight="800" style={{ marginTop: spacing.sm }}>About this product</AppText>
          <AppText muted style={{ lineHeight: 22 }}>{product.description}</AppText>

          {product.specs && (
            <>
              <AppText size="lg" weight="800" style={{ marginTop: spacing.sm }}>Specifications</AppText>
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {Object.entries(product.specs).map(([k, v], i) => (
                  <View key={k} style={[styles.specRow, { backgroundColor: i % 2 ? colors.card : colors.surface }]}>
                    <AppText size="sm" muted style={{ flex: 1 }}>{labelize(k)}</AppText>
                    <AppText size="sm" weight="600" style={{ flex: 1.3 }}>{String(v)}</AppText>
                  </View>
                ))}
              </Card>
            </>
          )}

          {related.length > 0 && (
            <>
              <AppText size="lg" weight="800" style={{ marginTop: spacing.sm }}>More in {product.category}</AppText>
              <FlatList
                horizontal
                data={related}
                keyExtractor={(p) => p.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.md }}
                style={{ marginHorizontal: -spacing.lg }}
                ListHeaderComponent={<View style={{ width: spacing.lg - spacing.md }} />}
                ListFooterComponent={<View style={{ width: spacing.lg - spacing.md }} />}
                renderItem={({ item }) => <ProductCard product={item} width={160} />}
              />
            </>
          )}
        </Animated.View>
      </ScrollView>

      {/* Sticky add-to-cart bar */}
      <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: spacing.md + insets.bottom }]}>
        {inCart > 0 ? (
          <Button title={`In cart (${inCart})`} variant="secondary" icon="cart" onPress={() => router.push('/cart')} style={{ flex: 1 }} />
        ) : null}
        <Button
          title={outOfStock ? 'Out of stock' : added ? 'Added!' : dealer ? `Add ${qty} to bulk order` : 'Add to cart'}
          icon={added ? 'checkmark-circle' : 'cart-outline'}
          onPress={addToCart}
          disabled={outOfStock}
          style={{ flex: 1.4 }}
        />
      </View>

      <ImageLightbox uri={cloudinaryUrl(product.imageUrl, 1600)} visible={zoom} onClose={() => setZoom(false)} title={product.name} />
    </>
  );
}

const styles = StyleSheet.create({
  hero: { height: 320, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  heroImg: { width: '90%', height: '90%' },
  zoomHint: { position: 'absolute', bottom: 12, right: 12, flexDirection: 'row', gap: 4, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  body: { padding: spacing.lg, gap: spacing.md },
  qtyCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md },
  specRow: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
});
