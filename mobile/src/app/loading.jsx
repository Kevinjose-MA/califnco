// Shown for a moment while Firebase restores the session (behind the splash screen).
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/context/ThemeContext';

export default function Loading() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}
