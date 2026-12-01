// Edit name / phone (and business details for dealers). Email is the login
// identity, so it's shown read-only. Role and dealerStatus can't be changed here
// (and the security rules would reject it anyway).
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView } from 'react-native';

import { AppText, Button, Card, Input } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export default function EditProfile() {
  const { profile, updateProfile } = useAuth();
  const dealer = profile?.role === 'dealer';
  const [form, setForm] = useState({
    name: profile?.name || '',
    phone: profile?.phone || '',
    businessName: profile?.businessName || '',
    gstin: profile?.gstin || '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Enter your full name.';
    if (!/^[6-9]\d{9}$/.test(form.phone.trim())) e.phone = 'Enter a 10-digit Indian mobile number.';
    if (dealer && form.businessName.trim().length < 2) e.businessName = 'Business name is required.';
    if (dealer && form.gstin.trim() && !GSTIN_RE.test(form.gstin.trim().toUpperCase())) e.gstin = 'GSTIN format looks wrong.';
    setErrors(e);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      const fields = { name: form.name.trim(), phone: form.phone.trim() };
      if (dealer) Object.assign(fields, { businessName: form.businessName.trim(), gstin: form.gstin.trim().toUpperCase() });
      await updateProfile(fields);
      router.back();
    } catch (err) {
      Alert.alert('Could not save', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit profile' }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Card style={{ gap: spacing.lg }}>
            <Input label="Full name" icon="person-outline" value={form.name} onChangeText={set('name')} error={errors.name} />
            <Input label="Mobile number" icon="call-outline" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={10} error={errors.phone} />
            <Input label="Email" icon="mail-outline" value={profile?.email} editable={false} />
            <AppText size="xs" muted>{"Email is your login and can't be changed here."}</AppText>
          </Card>
          {dealer && (
            <Card style={{ gap: spacing.lg }}>
              <Input label="Business name" icon="storefront-outline" value={form.businessName} onChangeText={set('businessName')} error={errors.businessName} />
              <Input label="GSTIN (optional)" icon="document-text-outline" value={form.gstin} onChangeText={set('gstin')} autoCapitalize="characters" maxLength={15} error={errors.gstin} />
            </Card>
          )}
          <Button title="Save changes" icon="checkmark-circle-outline" loading={saving} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}
