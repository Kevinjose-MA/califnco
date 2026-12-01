import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Input } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { authErrorMessage } from '@/lib/format';

export default function Login() {
  const { login, resetPassword } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      // Navigation happens automatically in the root layout once auth state changes.
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    if (!email.trim()) return setError('Type your email above first, then tap "Forgot password".');
    try {
      await resetPassword(email);
      Alert.alert('Check your inbox', `We sent a password reset link to ${email.trim()}.`);
    } catch (e) {
      setError(authErrorMessage(e));
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
            <View style={[styles.logo, { backgroundColor: colors.primary }]}>
              <Ionicons name="water" size={40} color="#fff" />
            </View>
            <AppText size="hero" weight="800">AquaPure</AppText>
            <AppText muted style={{ textAlign: 'center' }}>Pure water solutions for homes and dealers</AppText>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(400)} style={{ gap: spacing.lg }}>
            <Input
              label="Email"
              icon="mail-outline"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <Input
              label="Password"
              icon="lock-closed-outline"
              value={password}
              onChangeText={setPassword}
              placeholder="Your password"
              secureTextEntry={!showPw}
              autoComplete="password"
              onSubmitEditing={submit}
              right={
                <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={10} accessibilityLabel="Show password">
                  <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
                </Pressable>
              }
            />
            <Pressable onPress={forgot} style={{ alignSelf: 'flex-end' }}>
              <AppText size="sm" weight="600" style={{ color: colors.primary }}>Forgot password?</AppText>
            </Pressable>

            {error ? (
              <View style={[styles.error, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <AppText size="sm" style={{ color: colors.danger, flex: 1 }}>{error}</AppText>
              </View>
            ) : null}

            <Button title="Log in" onPress={submit} loading={busy} />

            <View style={styles.footer}>
              <AppText muted>New here?</AppText>
              <Link href="/register" asChild>
                <Pressable hitSlop={8}>
                  <AppText weight="700" style={{ color: colors.primary }}>Create an account</AppText>
                </Pressable>
              </Link>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.xxl },
  hero: { alignItems: 'center', gap: spacing.sm },
  logo: { width: 76, height: 76, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  error: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
});
