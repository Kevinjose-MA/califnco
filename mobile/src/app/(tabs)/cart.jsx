// Cart. Dealers see a bulk-order cart: min quantities enforced, +10 shortcuts,
// and how much they save versus retail. Checkout is wired up in step 4.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import QtyStepper from '@/components/QtyStepper';
import { AppText, Badge, Button, Card, EmptyState } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { cloudinaryUrl, formatINR, isDealer, maxQtyFor, minQtyFor } from '@/lib/format';

export default function Cart() {
  const { profile } = useAuth();
  const { lines, subtotal, savings, count, setQty, remove, clear } = useCart();
  const { colors } = useTheme();
  const dealer = isDealer(profile);

  const confirmClear = () =>
    Alert.alert('Clear cart?', 'This removes all items from your cart.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clear },
    ]);

  if (lines.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center' }}>
        <EmptyState
          icon="cart-outline"
          title="Your cart is empty"
          message={dealer ? 'Add products in bulk at wholesale prices.' : 'Browse purifiers, filters and spares to get started.'}
          action={<Button title="Start shopping" icon="grid-outline" onPress={() => router.push('/shop')} />}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <AppText size="xxl" weight="800">{dealer ? 'Bulk order' : 'Cart'}</AppText>
          <AppText size="sm" muted>{count} item{count === 1 ? '' : 's'}</AppText>
        </View>
        <Pressable onPress={confirmClear} hitSlop={10}>
          <AppText size="sm" weight="700" style={{ color: colors.danger }}>Clear</AppText>
        </Pressable>
      </View>

      <FlatList
        data={lines}
        keyExtractor={(l) => l.productId}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: spacing.md }}
        renderItem={({ item }) => {
          const { product } = item;
          return (
            <Animated.View layout={LinearTransition} exiting={FadeOut}>
              <Card style={styles.line}>
                <Pressable onPress={() => router.push(`/product/${product.id}`)} style={styles.thumbWrap}>
                  <Image source={cloudinaryUrl(product.imageUrl, 200)} style={styles.thumb} contentFit="contain" />
                </Pressable>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <AppText weight="600" numberOfLines={2} style={{ flex: 1 }}>{product.name}</AppText>
                    <Pressable onPress={() => remove(product.id)} hitSlop={10} accessibilityLabel={`Remove ${product.name}`}>
                      <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <AppText size="sm" muted>
                    {formatINR(item.unitPrice)} each
                    {dealer ? `  ·  min ${product.minDealerQty}` : ''}
                  </AppText>
                  <View style={styles.lineFooter}>
                    <QtyStepper
                      compact
                      value={item.qty}
                      min={minQtyFor(product, profile)}
                      max={maxQtyFor(product, profile)}
                      bulkStep={dealer ? 10 : undefined}
                      onChange={(n) => setQty(product.id, n)}
                    />
                    <AppText weight="800">{formatINR(item.lineTotal)}</AppText>
                  </View>
                </View>
              </Card>
            </Animated.View>
          );
        }}
      />

      {/* Summary + checkout */}
      <View style={[styles.summary, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        {dealer && savings > 0 && (
          <View style={styles.row}>
            <Badge label="Wholesale savings" tone="success" icon="pricetags" />
            <AppText weight="700" style={{ color: colors.success }}>−{formatINR(savings)}</AppText>
          </View>
        )}
        <View style={styles.row}>
          <AppText muted>Subtotal</AppText>
          <AppText weight="600">{formatINR(subtotal)}</AppText>
        </View>
        <View style={styles.row}>
          <AppText muted>Delivery</AppText>
          <AppText weight="600" style={{ color: colors.success }}>FREE</AppText>
        </View>
        <View style={[styles.row, { marginTop: 4 }]}>
          <AppText size="lg" weight="800">Total</AppText>
          <AppText size="lg" weight="800" style={{ color: colors.primary }}>{formatINR(subtotal)}</AppText>
        </View>
        <Button
          title="Proceed to checkout"
          icon="lock-closed"
          onPress={() => Alert.alert('Coming next', 'Checkout with Razorpay / COD is added in the next build step.')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg },
  line: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  thumbWrap: { width: 76, height: 76, borderRadius: radius.md, backgroundColor: '#fff', overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  lineFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summary: { padding: spacing.lg, gap: spacing.sm, borderTopWidth: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
