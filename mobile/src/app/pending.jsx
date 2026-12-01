// Dealers land here until an admin approves them. Because the profile is a live
// Firestore listener, approval in the admin panel moves them into the shop instantly.
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Card } from '@/components/ui';
import { radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function Pending() {
  const { profile, logout } = useAuth();
  const { colors } = useTheme();
  const rejected = profile?.dealerStatus === 'rejected';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <Animated.View entering={ZoomIn.springify()} style={[styles.icon, { backgroundColor: rejected ? colors.dangerSoft : colors.warningSoft }]}>
        <Ionicons name={rejected ? 'close-circle' : 'hourglass'} size={48} color={rejected ? colors.danger : colors.warning} />
      </Animated.View>

      <View style={{ gap: spacing.sm, alignItems: 'center' }}>
        <AppText size="xxl" weight="800" style={{ textAlign: 'center' }}>
          {rejected ? 'Application not approved' : 'Waiting for approval'}
        </AppText>
        <AppText muted style={{ textAlign: 'center', lineHeight: 22 }}>
          {rejected
            ? 'Sorry, your dealer application was not approved. Contact support if you think this is a mistake, or log out and shop with a customer account.'
            : 'Thanks for applying! Our team reviews dealer accounts within 24 hours. This screen will unlock automatically once you are approved.'}
        </AppText>
      </View>

      <Card style={{ width: '100%', gap: spacing.sm }}>
        <Row icon="storefront-outline" label="Business" value={profile?.businessName || '—'} />
        <Row icon="person-outline" label="Contact" value={profile?.name} />
        <Row icon="mail-outline" label="Email" value={profile?.email} />
        {profile?.gstin ? <Row icon="document-text-outline" label="GSTIN" value={profile.gstin} /> : null}
      </Card>

      <Button title="Log out" variant="secondary" icon="log-out-outline" onPress={logout} style={{ alignSelf: 'stretch' }} />
    </SafeAreaView>
  );
}

function Row({ icon, label, value }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <AppText size="sm" muted style={{ width: 70 }}>{label}</AppText>
      <AppText size="sm" weight="600" style={{ flex: 1 }} numberOfLines={1}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  icon: { width: 100, height: 100, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
