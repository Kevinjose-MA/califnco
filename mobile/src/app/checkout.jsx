// Checkout: confirm delivery address -> choose Razorpay or COD -> place order.
// The app sends only { productId, qty } + address; the API prices everything.
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import RazorpayCheckout from '@/components/RazorpayCheckout';
import { AppText, Badge, Button, Card, Input } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useTheme } from '@/context/ThemeContext';
import { api } from '@/lib/api';
import { formatINR } from '@/lib/format';

const METHODS = [
  { key: 'razorpay', title: 'Pay online', subtitle: 'UPI, cards, netbanking (Razorpay)', icon: 'card-outline' },
  { key: 'cod', title: 'Cash on delivery', subtitle: 'Pay when your order arrives', icon: 'cash-outline' },
];

export default function Checkout() {
  const { profile, updateProfile } = useAuth();
  const { lines, subtotal, savings, isBulk, clear } = useCart();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const saved = profile?.address || {};
  const [address, setAddress] = useState({
    line: saved.line || '',
    city: saved.city || '',
    state: saved.state || '',
    pincode: saved.pincode || '',
  });
  const [saveAddress, setSaveAddress] = useState(true);
  const [method, setMethod] = useState('razorpay');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [rzpOptions, setRzpOptions] = useState(null);
  const [lastFailure, setLastFailure] = useState(null);

  const set = (k) => (v) => setAddress((a) => ({ ...a, [k]: v }));

  // When the user picks an address on the map screen it's saved to their
  // profile; reflect it here as soon as the profile listener updates.
  // Keyed on the address *content*: the profile object is new on every snapshot,
  // and we don't want unrelated profile updates to overwrite what's being typed.
  // ("Adjust state during render" pattern: no extra effect needed.)
  const savedKey = [saved.line, saved.city, saved.state, saved.pincode].join('|');
  const [appliedKey, setAppliedKey] = useState(savedKey);
  if (savedKey !== appliedKey) {
    setAppliedKey(savedKey);
    if (saved.line) setAddress({ line: saved.line, city: saved.city || '', state: saved.state || '', pincode: saved.pincode || '' });
  }
  const payload = () => ({
    items: lines.map((l) => ({ productId: l.productId, qty: l.qty })),
    address: { ...address, lat: saved.lat ?? null, lng: saved.lng ?? null },
  });

  const validate = () => {
    const e = {};
    if (address.line.trim().length < 5) e.line = 'Enter house/flat, street and area.';
    if (!address.city.trim()) e.city = 'Required';
    if (!address.state.trim()) e.state = 'Required';
    if (!/^[1-9]\d{5}$/.test(address.pincode.trim())) e.pincode = '6-digit pincode';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const finish = ({ orderNumber, orderId }, paidOnline) => {
    clear();
    router.replace({
      pathname: '/order-success',
      params: { orderNumber, orderId, total: String(subtotal), method: paidOnline ? 'razorpay' : 'cod' },
    });
  };

  const placeOrder = async () => {
    if (!validate()) return;
    setBusy(true);
    try {
      if (saveAddress) {
        // Non-blocking: a failure to save the address shouldn't stop the order.
        updateProfile({ address: { ...saved, ...address } }).catch(() => {});
      }
      if (method === 'cod') {
        const result = await api.placeCodOrder(payload());
        finish(result, false);
        return;
      }
      const order = await api.createPaymentOrder(payload());
      setLastFailure(null);
      setRzpOptions({
        key: order.keyId || process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID,
        order_id: order.razorpayOrderId,
        amount: order.amount,
        currency: order.currency,
        name: 'AquaPure',
        description: isBulk ? 'Bulk order' : 'Order payment',
        prefill: order.prefill,
        theme: { color: colors.primary },
      });
      // busy stays true while the checkout is open
    } catch (e) {
      setBusy(false);
      Alert.alert('Could not place order', e.message);
    }
  };

  const onRazorpayMessage = async (msg) => {
    if (msg.type === 'failed') {
      // Razorpay shows its own retry UI; remember why it failed in case they close it.
      setLastFailure(msg.error?.description || 'Payment failed');
      return;
    }
    setRzpOptions(null);

    if (msg.type === 'success') {
      try {
        const result = await api.verifyPayment({
          razorpay_order_id: msg.razorpay_order_id,
          razorpay_payment_id: msg.razorpay_payment_id,
          razorpay_signature: msg.razorpay_signature,
        });
        finish(result, true);
      } catch (e) {
        setBusy(false);
        Alert.alert(
          'Payment received, order not confirmed',
          `${e.message}\n\nIf money was deducted it will be refunded automatically. Payment ID: ${msg.razorpay_payment_id}`
        );
      }
      return;
    }

    setBusy(false);
    if (msg.type === 'load_error') {
      Alert.alert('Checkout unavailable', "Couldn't load the payment page. Check your internet connection, or choose Cash on delivery.");
    } else if (lastFailure) {
      Alert.alert('Payment failed', `${lastFailure}\n\nNo money was taken. You can try again or choose Cash on delivery.`);
    }
    // plain dismiss: user closed the checkout, nothing to say
  };

  if (lines.length === 0 && !busy) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, backgroundColor: colors.background }}>
        <Stack.Screen options={{ title: 'Checkout' }} />
        <AppText muted>Your cart is empty.</AppText>
        <Button title="Back to shop" onPress={() => router.replace('/shop')} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Checkout' }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {/* Address */}
          <Card style={{ gap: spacing.md }}>
            <View style={styles.cardTitle}>
              <Ionicons name="location-outline" size={20} color={colors.primary} />
              <AppText weight="700" size="lg" style={{ flex: 1 }}>Delivery address</AppText>
              <Pressable onPress={() => router.push('/address')} hitSlop={8} style={styles.mapLink}>
                <Ionicons name="map-outline" size={16} color={colors.primary} />
                <AppText size="sm" weight="700" style={{ color: colors.primary }}>Pick on map</AppText>
              </Pressable>
            </View>
            <Input label="House / flat, street, area" value={address.line} onChangeText={set('line')} placeholder="12, MG Road, near City Mall" error={errors.line} multiline />
            <View style={styles.row}>
              <Input style={{ flex: 1 }} label="City" value={address.city} onChangeText={set('city')} placeholder="Kochi" error={errors.city} />
              <Input style={{ flex: 1 }} label="State" value={address.state} onChangeText={set('state')} placeholder="Kerala" error={errors.state} />
            </View>
            <Input label="Pincode" value={address.pincode} onChangeText={set('pincode')} placeholder="682016" keyboardType="number-pad" maxLength={6} error={errors.pincode} />
            <View style={styles.saveRow}>
              <AppText size="sm" muted style={{ flex: 1 }}>Save this address to my profile</AppText>
              <Switch value={saveAddress} onValueChange={setSaveAddress} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
            </View>
          </Card>

          {/* Payment method */}
          <Card style={{ gap: spacing.md }}>
            <View style={styles.cardTitle}>
              <Ionicons name="wallet-outline" size={20} color={colors.primary} />
              <AppText weight="700" size="lg">Payment</AppText>
            </View>
            {METHODS.map((m) => {
              const active = method === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setMethod(m.key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.method, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : 'transparent' }]}>
                  <Ionicons name={m.icon} size={22} color={active ? colors.primary : colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <AppText weight="700">{m.title}</AppText>
                    <AppText size="sm" muted>{m.subtitle}</AppText>
                  </View>
                  <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.primary : colors.textMuted} />
                </Pressable>
              );
            })}
            {method === 'razorpay' && (
              <AppText size="xs" muted>Test mode: use UPI ID success@razorpay to simulate a successful payment.</AppText>
            )}
          </Card>

          {/* Summary */}
          <Card style={{ gap: spacing.sm }}>
            <View style={styles.cardTitle}>
              <Ionicons name="receipt-outline" size={20} color={colors.primary} />
              <AppText weight="700" size="lg">Order summary</AppText>
              {isBulk && <Badge label="Bulk" tone="success" />}
            </View>
            {lines.map((l) => (
              <View key={l.productId} style={styles.summaryLine}>
                <AppText size="sm" style={{ flex: 1 }} numberOfLines={1}>{l.qty} × {l.product.name}</AppText>
                <AppText size="sm" weight="600">{formatINR(l.lineTotal)}</AppText>
              </View>
            ))}
            {savings > 0 && (
              <View style={styles.summaryLine}>
                <AppText size="sm" style={{ color: colors.success }}>Wholesale savings</AppText>
                <AppText size="sm" weight="600" style={{ color: colors.success }}>−{formatINR(savings)}</AppText>
              </View>
            )}
            <View style={styles.summaryLine}>
              <AppText size="sm" muted>Delivery</AppText>
              <AppText size="sm" weight="600" style={{ color: colors.success }}>FREE</AppText>
            </View>
            <View style={[styles.summaryLine, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }]}>
              <AppText weight="800" size="lg">Total</AppText>
              <AppText weight="800" size="lg" style={{ color: colors.primary }}>{formatINR(subtotal)}</AppText>
            </View>
          </Card>
        </ScrollView>

        <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: spacing.md + insets.bottom }]}>
          <Button
            title={method === 'cod' ? `Place order · ${formatINR(subtotal)}` : `Pay ${formatINR(subtotal)}`}
            icon={method === 'cod' ? 'checkmark-circle-outline' : 'lock-closed'}
            loading={busy}
            onPress={placeOrder}
          />
        </View>
      </KeyboardAvoidingView>

      <RazorpayCheckout visible={!!rzpOptions} options={rzpOptions} onMessage={onRazorpayMessage} />
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mapLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', gap: spacing.md },
  saveRow: { flexDirection: 'row', alignItems: 'center' },
  method: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1.5 },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  bar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
});
