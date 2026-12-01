// Edge case: signed in to Firebase Auth but no users/{uid} document exists
// (e.g. an account created outside the app). Offer a clean way out.
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, EmptyState } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function NoProfile() {
  const { logout } = useAuth();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background }}>
      <EmptyState
        icon="person-circle-outline"
        title="Profile not found"
        message="Your login worked, but we couldn't find your AquaPure profile. Please log out and register again, or contact support."
        action={<Button title="Log out" onPress={logout} style={{ alignSelf: 'stretch' }} />}
      />
    </SafeAreaView>
  );
}
