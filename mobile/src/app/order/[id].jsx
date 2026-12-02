// Order detail: live status timeline, items, delivery address, payment info,
// customer cancellation (before shipping) and refund details.
// Uses onSnapshot on the single order doc so admin status changes appear live.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AppText, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { api } from '@/lib/api';
import { db } from '@/lib/firebase';
import { cloudinaryUrl, formatINR } from '@/lib/format';
import { formatDateTime, ORDER_STEPS, PAYMENT_META, STATUS_META } from '@/lib/orderStatus';

export default function OrderDetail() {
  const { id } = useLocalSearchParams();
  const { colors } = useTheme();
  const [order, setOrder] = useState(undefined); // undefined = loading, null = not found
  const [cancelling, setCancelling] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'orders', String(id)),
        (snap) => setOrder(snap.exists() ? { id: snap.id, ...snap.data() } : null),
        () => setOrder(null) // permission denied also lands here (not your order)
      ),
    [id]
  );

  if (order === undefined) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <Skeleton height={140} r={radius.lg} />
        <Skeleton height={200} r={radius.lg} />
      </View>
    );
  }
  if (order === null) {
    return <EmptyState icon="alert-circle-outline" title="Order not found" action={<Button title="Back" onPress={() => router.back()} />} />;
  }

  const canCancel = ['placed', 'confirmed'].includes(order.status);
  const paidOnline = order.payment?.method === 'razorpay' && order.payment?.status === 'paid';

  const doCancel = async () => {
    setCancelling(true);
    try {
      // The screen updates by itself through onSnapshot; this only reports problems.
      const r = await api.cancelOrder(order.id, 'Cancelled by customer in app');
      if (String(r.cancellation?.refund).startsWith('refund failed')) {
        Alert.alert('Order cancelled', "Your order is cancelled. The refund couldn't be started automatically; our team will process it shortly.");
      }
    } catch (e) {
      Alert.alert('Could not cancel', e.message);
    } finally {
      setCancelling(false);
    }
  };

  const confirmCancel = () =>
    Alert.alert(
      `Cancel ${order.orderNumber}?`,
      paidOnline
        ? `${formatINR(order.total)} will be refunded to your original payment method (usually 5-7 working days).`
        : 'No payment was taken for this order, so there is nothing to refund.',
      [
        { text: 'Keep order', style: 'cancel' },
        { text: 'Cancel order', style: 'destructive', onPress: doCancel },
      ]
    );

  const meta = STATUS_META[order.status] || STATUS_META.placed;
  const pay = PAYMENT_META[order.payment?.status] || PAYMENT_META.pending;
  const a = order.address || {};

  return (
    <>
      <Stack.Screen options={{ title: order.orderNumber }} />
      <ScrollView contentContainerStyle={styles.container}>
        {/* Status header */}
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.between}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Ionicons name={meta.icon} size={22} color={colors.primary} />
              <AppText size="lg" weight="800">{meta.label}</AppText>
            </View>
            {order.isBulk && <Badge label="Bulk order" tone="success" />}
          </View>
          <AppText muted>{meta.hint}</AppText>
          <AppText size="xs" muted>Ordered {formatDateTime(order.createdAt) || 'just now'}</AppText>
        </Card>

        {/* Timeline */}
        <Card style={{ gap: 0 }}>
          <AppText weight="700" style={{ marginBottom: spacing.md }}>Tracking</AppText>
          <Timeline order={order} />
        </Card>

        {/* Items */}
        <Card style={{ gap: spacing.md }}>
          <AppText weight="700">Items</AppText>
          {order.items.map((it) => (
            <Pressable key={it.productId} onPress={() => router.push(`/product/${it.productId}`)} style={styles.item}>
              <View style={styles.thumb}>
                {it.imageUrl ? <Image source={cloudinaryUrl(it.imageUrl, 160)} style={{ flex: 1 }} contentFit="contain" /> : null}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText size="sm" weight="600" numberOfLines={2}>{it.name}</AppText>
                <AppText size="xs" muted>{it.qty} × {formatINR(it.unitPrice)}</AppText>
              </View>
              <AppText weight="700">{formatINR(it.qty * it.unitPrice)}</AppText>
            </Pressable>
          ))}
          <View style={[styles.between, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md }]}>
            <AppText muted>Delivery</AppText>
            <AppText weight="600" style={{ color: colors.success }}>FREE</AppText>
          </View>
          <View style={styles.between}>
            <AppText size="lg" weight="800">Total</AppText>
            <AppText size="lg" weight="800" style={{ color: colors.primary }}>{formatINR(order.total)}</AppText>
          </View>
        </Card>

        {/* Payment */}
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.between}>
            <AppText weight="700">Payment</AppText>
            <Badge label={pay.label} tone={pay.tone} />
          </View>
          <AppText size="sm" muted>
            {order.payment?.method === 'razorpay' ? 'Paid online via Razorpay' : 'Cash on delivery'}
          </AppText>
          {order.payment?.razorpayPaymentId ? (
            <AppText size="xs" muted selectable>Payment ID: {order.payment.razorpayPaymentId}</AppText>
          ) : null}
        </Card>

        {order.status === 'cancelled' && <CancellationCard order={order} />}

        {/* Address */}
        <Card style={{ gap: spacing.sm }}>
          <AppText weight="700">Delivery address</AppText>
          <AppText size="sm">{order.userName}</AppText>
          <AppText size="sm" muted>{a.line}</AppText>
          <AppText size="sm" muted>{[a.city, a.state].filter(Boolean).join(', ')} {a.pincode}</AppText>
          {order.userPhone ? <AppText size="sm" muted>📞 {order.userPhone}</AppText> : null}
        </Card>

        {canCancel && (
          <View style={{ gap: spacing.xs }}>
            <Button title="Cancel order" icon="close-circle-outline" variant="danger" loading={cancelling} onPress={confirmCancel} />
            <AppText size="xs" muted style={{ textAlign: 'center' }}>
              You can cancel until your order ships.{paidOnline ? ' Online payments are refunded automatically.' : ''}
            </AppText>
          </View>
        )}
      </ScrollView>
    </>
  );
}

/** Who cancelled and what happens to the money. */
function CancellationCard({ order }) {
  const { colors } = useTheme();
  const p = order.payment || {};
  const online = p.method === 'razorpay';
  const refunded = p.status === 'refunded';
  const pending = online && p.status === 'paid'; // cancelled but refund not issued yet

  return (
    <Card style={{ gap: spacing.sm, borderColor: colors.danger, borderWidth: 1 }}>
      <View style={styles.between}>
        <AppText weight="700">Cancellation & refund</AppText>
        {online && <Badge label={refunded ? 'Refunded' : 'Refund processing'} tone={refunded ? 'success' : 'warning'} />}
      </View>
      <AppText size="sm" muted>
        {order.cancelledBy === 'customer' ? 'You cancelled this order' : 'Cancelled by AquaPure'}
        {order.cancelledAt ? ` on ${formatDateTime(order.cancelledAt)}` : ''}.
      </AppText>
      {!online && <AppText size="sm">Cash on delivery: no payment was taken, so no refund is needed.</AppText>}
      {refunded && (
        <>
          <View style={styles.between}>
            <AppText size="sm" muted>Refund amount</AppText>
            <AppText weight="700" style={{ color: colors.success }}>{formatINR(p.refundAmount ?? order.total)}</AppText>
          </View>
          <AppText size="xs" muted selectable>Refund ID: {p.refundId}</AppText>
          {p.refundedAt ? <AppText size="xs" muted>Issued {formatDateTime(p.refundedAt)}</AppText> : null}
          <AppText size="sm">Back to your original payment method, usually within 5-7 working days.</AppText>
        </>
      )}
      {pending && <AppText size="sm">Your refund of {formatINR(order.total)} is being processed. We&apos;ll notify you when it&apos;s issued.</AppText>}
    </Card>
  );
}

/** Vertical stepper: placed -> confirmed -> shipped -> delivered (or cancelled). */
function Timeline({ order }) {
  const { colors } = useTheme();
  const history = order.statusHistory || [];
  const timeOf = (s) => history.find((h) => h.status === s)?.at;

  const cancelled = order.status === 'cancelled';
  const steps = cancelled ? [...ORDER_STEPS.filter((s) => timeOf(s)), 'cancelled'] : ORDER_STEPS;
  const currentIndex = steps.indexOf(order.status);

  return steps.map((s, i) => {
    const done = i <= currentIndex;
    const isLast = i === steps.length - 1;
    const color = s === 'cancelled' ? colors.danger : done ? colors.primary : colors.border;
    return (
      <Animated.View key={s} entering={FadeIn.delay(i * 80)} style={styles.step}>
        <View style={{ alignItems: 'center' }}>
          <View style={[styles.dot, { backgroundColor: done ? color : colors.card, borderColor: color }]}>
            {done && <Ionicons name={s === 'cancelled' ? 'close' : 'checkmark'} size={12} color="#fff" />}
          </View>
          {!isLast && <View style={[styles.line, { backgroundColor: i < currentIndex ? colors.primary : colors.border }]} />}
        </View>
        <View style={{ flex: 1, paddingBottom: isLast ? 0 : spacing.lg }}>
          <AppText weight={done ? '700' : '500'} muted={!done}>{STATUS_META[s].label}</AppText>
          {timeOf(s) ? <AppText size="xs" muted>{formatDateTime(timeOf(s))}</AppText> : null}
        </View>
      </Animated.View>
    );
  });
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: '#fff', overflow: 'hidden' },
  step: { flexDirection: 'row', gap: spacing.md },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, minHeight: 18 },
});
