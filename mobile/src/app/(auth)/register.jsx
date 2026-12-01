import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Card, Input } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { authErrorMessage } from '@/lib/format';

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export default function Register() {
  const { register } = useAuth();
  const { colors } = useTheme();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', businessName: '', gstin: '' });
  const [asDealer, setAsDealer] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Enter a valid email.';
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) e.phone = 'Enter a 10-digit Indian mobile number.';
    if (form.password.length < 6) e.password = 'At least 6 characters.';
    if (asDealer && form.businessName.trim().length < 2) e.businessName = 'Business name is required for dealers.';
    if (asDealer && form.gstin.trim() && !GSTIN_RE.test(form.gstin.trim().toUpperCase())) e.gstin = 'GSTIN format looks wrong (15 characters).';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    setFormError('');
    if (!validate()) return;
    setBusy(true);
    try {
      await register({ ...form, asDealer });
      // Root layout redirects: customers -> shop, dealers -> "awaiting approval".
    } catch (e) {
      setFormError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>

          <View style={{ gap: 4 }}>
            <AppText size="xxl" weight="800">Create account</AppText>
            <AppText muted>Shop purifiers, filters and spares, and book service visits.</AppText>
          </View>

          <Card style={styles.dealerToggle}>
            <View style={[styles.dealerIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="briefcase" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText weight="700">Register as Dealer</AppText>
              <AppText size="sm" muted>Wholesale prices and bulk orders after admin approval</AppText>
            </View>
            <Switch
              value={asDealer}
              onValueChange={setAsDealer}
              trackColor={{ true: colors.primary, false: colors.border }}
              thumbColor="#fff"
            />
          </Card>

          <Animated.View layout={LinearTransition} style={{ gap: spacing.lg }}>
            <Input label="Full name" icon="person-outline" value={form.name} onChangeText={set('name')} placeholder="Kevin Joseph" error={errors.name} autoComplete="name" />
            <Input label="Email" icon="mail-outline" value={form.email} onChangeText={set('email')} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" error={errors.email} autoComplete="email" />
            <Input label="Mobile number" icon="call-outline" value={form.phone} onChangeText={set('phone')} placeholder="98XXXXXXXX" keyboardType="phone-pad" maxLength={10} error={errors.phone} />
            <Input label="Password" icon="lock-closed-outline" value={form.password} onChangeText={set('password')} placeholder="Min. 6 characters" secureTextEntry error={errors.password} autoComplete="new-password" />

            {asDealer && (
              <Animated.View entering={FadeIn} exiting={FadeOut} style={{ gap: spacing.lg }}>
                <Input label="Business name" icon="storefront-outline" value={form.businessName} onChangeText={set('businessName')} placeholder="Joseph Water Solutions" error={errors.businessName} />
                <Input label="GSTIN (optional)" icon="document-text-outline" value={form.gstin} onChangeText={set('gstin')} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" maxLength={15} error={errors.gstin} />
              </Animated.View>
            )}

            {formError ? (
              <View style={[styles.error, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <AppText size="sm" style={{ color: colors.danger, flex: 1 }}>{formError}</AppText>
              </View>
            ) : null}

            <Button title={asDealer ? 'Submit dealer application' : 'Create account'} onPress={submit} loading={busy} />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.xl, gap: spacing.xl, paddingBottom: 48 },
  back: { width: 40, height: 40, justifyContent: 'center' },
  dealerToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dealerIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  error: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'center' },
});
