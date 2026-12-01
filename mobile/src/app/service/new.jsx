// Book a service visit. Written straight to Firestore (serviceRequests):
// the security rules only allow creating a ticket for yourself with status 'open'.
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Card, Chip, Input } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useProducts } from '@/context/ProductsContext';
import { useTheme } from '@/context/ThemeContext';
import { db } from '@/lib/firebase';
import { nextDays, SERVICE_TYPES, SLOTS } from '@/lib/service';

export default function NewBooking() {
  const params = useLocalSearchParams(); // optional ?type=Installation&product=...
  const { user, profile } = useAuth();
  const { products } = useProducts();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const days = useMemo(() => nextDays(14), []);

  const [type, setType] = useState(params.type || 'Installation');
  const [productName, setProductName] = useState(params.product || '');
  const [date, setDate] = useState(days[0].iso);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (params.type) setType(params.type);
    if (params.product) setProductName(params.product);
  }, [params.type, params.product]);

  // Quick-pick: purifiers and dispensers are what people usually book service for.
  const suggestions = useMemo(
    () => products.filter((p) => p.category === 'Water Purifiers' || p.category === 'Dispensers').slice(0, 8).map((p) => p.name),
    [products]
  );

  const address = profile?.address;

  const submit = async () => {
    const e = {};
    if (!/^[6-9]\d{9}$/.test(phone.trim())) e.phone = 'Enter a 10-digit mobile number.';
    if (!address?.line) e.address = 'Add your address first.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      await addDoc(collection(db, 'serviceRequests'), {
        userId: user.uid,
        userName: profile.name,
        phone: phone.trim(),
        type,
        productName: productName.trim(),
        preferredDate: date,
        slot,
        address,
        notes: notes.trim(),
        status: 'open',
        technicianName: '',
        adminNotes: '',
        createdAt: serverTimestamp(),
      });
      Alert.alert('Booked!', "We'll assign a technician and update you here.");
      router.replace('/service');
    } catch (err) {
      Alert.alert('Could not book', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Book a service' }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Section title="What do you need?">
            <View style={styles.grid}>
              {SERVICE_TYPES.map((t) => {
                const active = type === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setType(t.key)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    style={[styles.typeCard, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primarySoft : colors.card }]}>
                    <Ionicons name={t.icon} size={22} color={active ? colors.primary : colors.textMuted} />
                    <AppText weight="700" size="sm">{t.key}</AppText>
                    <AppText size="xs" muted>{t.hint}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </Section>

          <Section title="Product">
            <Input value={productName} onChangeText={setProductName} placeholder="e.g. AquaPure Elite RO+UV+UF" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {suggestions.map((n) => (
                <Chip key={n} label={n.length > 26 ? `${n.slice(0, 26)}…` : n} active={productName === n} onPress={() => setProductName(n)} />
              ))}
            </ScrollView>
          </Section>

          <Section title="Preferred date">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {days.map((d) => {
                const active = d.iso === date;
                return (
                  <Pressable
                    key={d.iso}
                    onPress={() => setDate(d.iso)}
                    style={[styles.day, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.card }]}>
                    <AppText size="xs" style={{ color: active ? '#fff' : colors.textMuted }}>{d.weekday}</AppText>
                    <AppText size="lg" weight="800" style={{ color: active ? '#fff' : colors.text }}>{d.day}</AppText>
                    <AppText size="xs" style={{ color: active ? '#fff' : colors.textMuted }}>{d.month}</AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Section>

          <Section title="Time slot">
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              {SLOTS.map((s) => <Chip key={s} label={s} active={slot === s} onPress={() => setSlot(s)} />)}
            </View>
          </Section>

          <Section title="Visit address">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderColor: errors.address ? colors.danger : colors.border }}>
              <Ionicons name="location-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                {address?.line ? (
                  <>
                    <AppText size="sm" weight="600">{address.line}</AppText>
                    <AppText size="xs" muted>{address.city}, {address.state} {address.pincode}</AppText>
                  </>
                ) : (
                  <AppText size="sm" style={{ color: errors.address ? colors.danger : colors.textMuted }}>No address saved yet</AppText>
                )}
              </View>
              <Pressable onPress={() => router.push('/address')} hitSlop={8}>
                <AppText size="sm" weight="700" style={{ color: colors.primary }}>{address?.line ? 'Change' : 'Add'}</AppText>
              </Pressable>
            </Card>
          </Section>

          <Section title="Contact">
            <Input icon="call-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={10} error={errors.phone} />
            <Input value={notes} onChangeText={setNotes} placeholder="Describe the problem (optional)" multiline />
          </Section>
        </ScrollView>

        <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: spacing.md + insets.bottom }]}>
          <Button title="Confirm booking" icon="checkmark-circle-outline" loading={saving} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

function Section({ title, children }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText weight="800">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.xl, paddingBottom: 120 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  typeCard: { width: '48.5%', borderWidth: 1.5, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  day: { width: 60, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  bar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1 },
});
