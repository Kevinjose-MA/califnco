// Shown after a successful order (Razorpay verified, or COD placed).
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Card } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';
import { formatINR } from '@/lib/format';

export default function OrderSuccess() {
  const { orderNumber, orderId, total, method } = useLocalSearchParams();
  const { colors } = useTheme();
  const paid = method === 'razorpay';

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, []);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <Animated.View entering={ZoomIn.springify().damping(12)} style={[styles.icon, { backgroundColor: colors.successSoft }]}>
        <Ionicons name="checkmark" size={56} color={colors.success} />
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(150)} style={{ alignItems: 'center', gap: spacing.sm }}>
        <AppText size="xxl" weight="800">Order placed!</AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          {paid ? 'Payment received. ' : ''}{"We'll notify you as your order moves along."}
        </AppText>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(250)} style={{ width: '100%' }}>
        <Card style={{ gap: spacing.sm }}>
          <Row label="Order number" value={orderNumber} strong />
          <Row label="Amount" value={formatINR(total)} />
          <Row label="Payment" value={paid ? 'Paid online (Razorpay)' : 'Cash on delivery'} />
        </Card>
      </Animated.View>

      <View style={{ width: '100%', gap: spacing.sm }}>
        {orderId ? (
          <Button
            title="View order"
            icon="receipt-outline"
            onPress={() => {
              // Replace the success screen with Orders, then open the detail on top,
              // so "back" from the detail lands on the orders list.
              router.replace('/orders');
              router.push(`/order/${orderId}`);
            }}
          />
        ) : null}
        <Button title="Continue shopping" icon="grid-outline" variant="secondary" onPress={() => router.replace('/')} />
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value, strong }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <AppText muted>{label}</AppText>
      <AppText weight={strong ? '800' : '600'} style={strong ? { color: colors.primary } : null}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  icon: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
});
