// My service bookings (live). The admin's service desk updates status,
// technician and notes; onSnapshot shows those changes immediately.
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { db } from '@/lib/firebase';
import { formatDate, toDate } from '@/lib/orderStatus';
import { formatPreferredDate, SERVICE_STATUS } from '@/lib/service';

export default function MyBookings() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) return undefined;
    return onSnapshot(
      query(collection(db, 'serviceRequests'), where('userId', '==', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (toDate(b.createdAt)?.getTime() ?? Date.now()) - (toDate(a.createdAt)?.getTime() ?? Date.now()));
        setItems(list);
      },
      () => setError("Couldn't load your bookings.")
    );
  }, [user]);

  return (
    <>
      <Stack.Screen options={{ title: 'Service bookings' }} />
      <FlatList
        data={items || []}
        keyExtractor={(t) => t.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1, paddingBottom: 110 + insets.bottom }}
        renderItem={({ item, index }) => <BookingCard t={item} index={index} />}
        ListEmptyComponent={
          items === null && !error ? (
            <View style={{ gap: spacing.md }}>{[0, 1].map((i) => <Skeleton key={i} height={120} r={radius.lg} />)}</View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <EmptyState
                icon={error ? 'cloud-offline-outline' : 'construct-outline'}
                title={error || 'No service bookings yet'}
                message={error ? undefined : 'Book installation, repair, filter replacement or an AMC visit. A technician will be assigned shortly.'}
              />
            </View>
          )
        }
      />
      <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: spacing.md + insets.bottom }]}>
        <Button title="Book a service" icon="add-circle-outline" onPress={() => router.push('/service/new')} />
      </View>
    </>
  );
}

function BookingCard({ t, index }) {
  const { colors } = useTheme();
  const meta = SERVICE_STATUS[t.status] || SERVICE_STATUS.open;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 40).duration(250)}>
      <Card style={{ gap: spacing.sm }}>
        <View style={styles.between}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="construct" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText weight="700">{t.type}</AppText>
              <AppText size="sm" muted numberOfLines={1}>{t.productName || 'General'}</AppText>
            </View>
          </View>
          <Badge label={meta.label} tone={meta.tone} />
        </View>
        <AppText size="sm">
          <Ionicons name="calendar-outline" size={13} /> {formatPreferredDate(t.preferredDate)} · {t.slot}
        </AppText>
        {t.technicianName ? (
          <AppText size="sm"><Ionicons name="person-outline" size={13} /> Technician: <AppText size="sm" weight="700">{t.technicianName}</AppText></AppText>
        ) : (
          <AppText size="sm" muted>A technician will be assigned soon.</AppText>
        )}
        {t.adminNotes ? (
          <View style={[styles.note, { backgroundColor: colors.surface }]}>
            <AppText size="xs" muted>Note from AquaPure</AppText>
            <AppText size="sm">{t.adminNotes}</AppText>
          </View>
        ) : null}
        <AppText size="xs" muted>Booked {formatDate(t.createdAt) || 'just now'}</AppText>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  note: { padding: spacing.md, borderRadius: radius.md, gap: 2 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
});
