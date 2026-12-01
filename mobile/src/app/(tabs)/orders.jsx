// My orders: live list (onSnapshot), so status changes made by the admin
// show up instantly without refreshing.
//
// We query only `where userId == uid` and sort on the phone. Adding
// orderBy('createdAt') would need a composite index; for one user's orders
// in-memory sorting is just as fast and needs no extra setup.
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Badge, Button, EmptyState, PressableScale, Skeleton } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { db } from '@/lib/firebase';
import { cloudinaryUrl, formatINR } from '@/lib/format';
import { formatDate, STATUS_META, toDate } from '@/lib/orderStatus';

export default function Orders() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [orders, setOrders] = useState(null); // null = loading
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) return undefined;
    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        // Newest first. A just-created order may briefly have no createdAt yet.
        list.sort((a, b) => (toDate(b.createdAt)?.getTime() ?? Date.now()) - (toDate(a.createdAt)?.getTime() ?? Date.now()));
        setOrders(list);
        setError(null);
      },
      () => setError("Couldn't load your orders.")
    );
  }, [user]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={orders || []}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
        ListHeaderComponent={<AppText size="xxl" weight="800">My orders</AppText>}
        renderItem={({ item, index }) => <OrderRow order={item} index={index} />}
        ListEmptyComponent={
          orders === null && !error ? (
            <View style={{ gap: spacing.md }}>
              {[0, 1, 2].map((i) => <Skeleton key={i} height={96} r={radius.lg} />)}
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <EmptyState
                icon={error ? 'cloud-offline-outline' : 'receipt-outline'}
                title={error || 'No orders yet'}
                message={error ? 'Check your connection and try again.' : 'Your orders will appear here, with live delivery status.'}
                action={!error && <Button title="Start shopping" icon="grid-outline" onPress={() => router.push('/shop')} />}
              />
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

function OrderRow({ order, index }) {
  const { colors } = useTheme();
  const meta = STATUS_META[order.status] || STATUS_META.placed;
  const first = order.items?.[0];
  const more = (order.items?.length || 0) - 1;
  const units = order.items?.reduce((s, i) => s + i.qty, 0) || 0;

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 40).duration(250)}>
      <PressableScale
        onPress={() => router.push(`/order/${order.id}`)}
        style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.thumb}>
          {first?.imageUrl ? <Image source={cloudinaryUrl(first.imageUrl, 160)} style={{ flex: 1 }} contentFit="contain" /> : null}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.top}>
            <AppText weight="800">{order.orderNumber}</AppText>
            <Badge label={meta.label} tone={meta.tone} />
          </View>
          <AppText size="sm" numberOfLines={1}>
            {first?.name}{more > 0 ? ` + ${more} more` : ''}
          </AppText>
          <View style={styles.top}>
            <AppText size="xs" muted>
              {formatDate(order.createdAt) || 'Just now'} · {units} unit{units === 1 ? '' : 's'}
              {order.isBulk ? ' · Bulk' : ''}
            </AppText>
            <AppText weight="700" style={{ color: colors.primary }}>{formatINR(order.total)}</AppText>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
  thumb: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: '#fff', overflow: 'hidden' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
});
