// Profile (basic version for step 3): account info, referral code, theme, logout.
// Editing details and the address map are added in step 6.
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Badge, Button, Card } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

const THEME_OPTIONS = [
  { key: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { key: 'light', label: 'Light', icon: 'sunny-outline' },
  { key: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function Profile() {
  const { profile, logout } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const dealer = profile?.role === 'dealer';
  const initials = (profile?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  const shareReferral = () =>
    Share.share({
      message: `Get pure drinking water with AquaPure! Use my referral code ${profile.referralCode} when you sign up.`,
    }).catch(() => {});

  const confirmLogout = () =>
    Alert.alert('Log out?', 'You can log back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: logout },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.container}>
        <AppText size="xxl" weight="800">Profile</AppText>

        <Card style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <AppText size="xl" weight="800" style={{ color: '#fff' }}>{initials}</AppText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText size="lg" weight="700">{profile?.name}</AppText>
            <AppText size="sm" muted>{profile?.email}</AppText>
            <AppText size="sm" muted>{profile?.phone}</AppText>
          </View>
          <Badge label={dealer ? 'Dealer' : profile?.role === 'admin' ? 'Admin' : 'Customer'} tone={dealer ? 'success' : 'primary'} />
        </Card>

        {dealer && (
          <Card style={{ gap: 6 }}>
            <AppText weight="700">{profile.businessName}</AppText>
            {profile.gstin ? <AppText size="sm" muted>GSTIN: {profile.gstin}</AppText> : null}
            <Badge label="Approved dealer" tone="success" icon="checkmark-circle" />
          </Card>
        )}

        {profile?.referralCode ? (
          <Card style={styles.referral}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText size="sm" muted>Your referral code</AppText>
              <AppText size="xl" weight="800" style={{ letterSpacing: 2, color: colors.primary }}>{profile.referralCode}</AppText>
            </View>
            <Button title="Share" icon="share-social-outline" variant="secondary" onPress={shareReferral} />
          </Card>
        ) : null}

        <Card style={{ gap: spacing.md }}>
          <AppText weight="700">Appearance</AppText>
          <View style={styles.segment}>
            {THEME_OPTIONS.map((o) => {
              const active = mode === o.key;
              return (
                <Pressable
                  key={o.key}
                  onPress={() => setMode(o.key)}
                  style={[styles.segBtn, { backgroundColor: active ? colors.primary : colors.surface }]}>
                  <Ionicons name={o.icon} size={16} color={active ? '#fff' : colors.textMuted} />
                  <AppText size="sm" weight="600" style={{ color: active ? '#fff' : colors.text }}>{o.label}</AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Button title="Log out" icon="log-out-outline" variant="danger" onPress={confirmLogout} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  referral: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.md },
});
