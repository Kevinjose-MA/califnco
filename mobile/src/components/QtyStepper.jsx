// − qty + control. Respects min (dealer minDealerQty) and max (stock / retail cap).
// Dealers also get a +10 shortcut for bulk quantities.
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { radius } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export default function QtyStepper({ value, min = 1, max = 99, onChange, bulkStep, compact }) {
  const { colors } = useTheme();
  const set = (n) => {
    const next = Math.min(max, Math.max(min, n));
    if (next !== value) {
      Haptics.selectionAsync().catch(() => {});
      onChange(next);
    }
  };
  const size = compact ? 30 : 38;

  const Btn = ({ icon, onPress, disabled, label }) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityLabel={label}
      style={[styles.btn, { width: size, height: size, backgroundColor: colors.primarySoft, opacity: disabled ? 0.4 : 1 }]}>
      <Ionicons name={icon} size={compact ? 16 : 18} color={colors.primary} />
    </Pressable>
  );

  return (
    <View style={styles.row}>
      <Btn icon="remove" label="Decrease quantity" onPress={() => set(value - 1)} disabled={value <= min} />
      <AppText weight="700" size={compact ? 'md' : 'lg'} style={{ minWidth: 34, textAlign: 'center' }}>
        {value}
      </AppText>
      <Btn icon="add" label="Increase quantity" onPress={() => set(value + 1)} disabled={value >= max} />
      {bulkStep ? (
        <Pressable
          onPress={() => set(value + bulkStep)}
          disabled={value >= max}
          style={[styles.bulk, { borderColor: colors.primary, opacity: value >= max ? 0.4 : 1 }]}>
          <AppText size="xs" weight="700" style={{ color: colors.primary }}>+{bulkStep}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: { borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  bulk: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 6, marginLeft: 4 },
});
