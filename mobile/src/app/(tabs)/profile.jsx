// Profile: account details (editable), saved address with map picker,
// service bookings, referral code, theme, logout.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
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
  const a = profile?.address;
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

        {/* Identity */}
        <Card style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <AppText size="xl" weight="800" style={{ color: '#fff' }}>{initials}</AppText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText size="lg" weight="700">{profile?.name}</AppText>
            <AppText size="sm" muted>{profile?.email}</AppText>
            <AppText size="sm" muted>{profile?.phone}</AppText>
            <View style={{ marginTop: 4 }}>
              <Badge label={dealer ? 'Approved dealer' : profile?.role === 'admin' ? 'Admin' : 'Customer'} tone={dealer ? 'success' : 'primary'} />
            </View>
          </View>
          <Pressable onPress={() => router.push('/edit-profile')} hitSlop={10} accessibilityLabel="Edit profile" style={[styles.iconBtn, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="create-outline" size={18} color={colors.primary} />
          </Pressable>
        </Card>

        {dealer && (
          <Card style={{ gap: 4 }}>
            <AppText size="sm" muted>Business</AppText>
            <AppText weight="700">{profile.businessName}</AppText>
            {profile.gstin ? <AppText size="sm" muted>GSTIN: {profile.gstin}</AppText> : null}
          </Card>
        )}

        {/* Address */}
        <Pressable onPress={() => router.push('/address')}>
          <Card style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="700">Delivery address</AppText>
              {a?.line ? (
                <AppText size="sm" muted numberOfLines={2}>{a.line}, {a.city}, {a.state} {a.pincode}</AppText>
              ) : (
                <AppText size="sm" style={{ color: colors.primary }}>Add your address (map + current location)</AppText>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        </Pressable>

        {/* Menu */}
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <MenuRow icon="construct-outline" label="Service bookings" sub="Installation, repair, filters, AMC" onPress={() => router.push('/service')} />
          <MenuRow icon="receipt-outline" label="My orders" onPress={() => router.push('/orders')} border />
        </Card>

        {profile?.referralCode ? (
          <Card style={styles.row}>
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

function MenuRow({ icon, label, sub, onPress, border }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.menuRow, border && { borderTopWidth: 1, borderTopColor: colors.border }]}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <AppText weight="600">{label}</AppText>
        {sub ? <AppText size="xs" muted>{sub}</AppText> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  segment: { flexDirection: 'row', gap: spacing.sm },
  segBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: radius.md },
});
