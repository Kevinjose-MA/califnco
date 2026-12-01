// Small, themed building blocks used across all screens.
import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { font, radius, spacing } from '@/constants/theme';
import { useTheme } from '@/context/ThemeContext';

export function AppText({ style, muted, weight, size = 'md', children, ...rest }) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        { color: muted ? colors.textMuted : colors.text, fontSize: font[size] ?? size },
        weight && { fontWeight: weight },
        style,
      ]}
      {...rest}>
      {children}
    </Text>
  );
}

/** Pressable that gently scales down on press (UI-thread spring). */
export function PressableScale({ style, children, onPress, disabled, ...rest }) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      // .set() instead of assigning .value: plays nicely with the React Compiler.
      onPressIn={() => scale.set(withSpring(0.97, { damping: 20, stiffness: 400 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 20, stiffness: 400 }))}
      {...rest}>
      <Animated.View style={[style, anim]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }) {
  const { colors } = useTheme();
  const bg = { primary: colors.primary, secondary: colors.primarySoft, danger: colors.dangerSoft, ghost: 'transparent' }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.primary, danger: colors.danger, ghost: colors.primary }[variant];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: bg, opacity: disabled ? 0.5 : 1 }, style]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
        </>
      )}
    </PressableScale>
  );
}

export function Input({ label, icon, error, style, right, ...rest }) {
  const { colors } = useTheme();
  return (
    <View style={[{ gap: 6 }, style]}>
      {label && <AppText size="sm" weight="600" muted>{label}</AppText>}
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: colors.card, borderColor: error ? colors.danger : colors.border },
        ]}>
        {icon && <Ionicons name={icon} size={18} color={colors.textMuted} />}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          {...rest}
        />
        {right}
      </View>
      {error ? <AppText size="xs" style={{ color: colors.danger }}>{error}</AppText> : null}
    </View>
  );
}

export function Chip({ label, icon, active, onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.border },
      ]}>
      {icon && <Ionicons name={icon} size={14} color={active ? colors.onPrimary : colors.primary} />}
      <Text style={{ color: active ? colors.onPrimary : colors.text, fontWeight: '600', fontSize: font.sm }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'primary', icon }) {
  const { colors } = useTheme();
  const map = {
    primary: [colors.primarySoft, colors.primary],
    success: [colors.successSoft, colors.success],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
  };
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={11} color={fg} />}
      <Text style={{ color: fg, fontSize: font.xs, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'water-outline', title, message, action }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name={icon} size={36} color={colors.primary} />
      </View>
      <AppText size="lg" weight="700" style={{ textAlign: 'center' }}>{title}</AppText>
      {message && <AppText muted style={{ textAlign: 'center', lineHeight: 21 }}>{message}</AppText>}
      {action}
    </View>
  );
}

/** Pulsing placeholder block for loading states. */
export function Skeleton({ width = '100%', height = 16, r = radius.sm, style }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0.5);
  useEffect(() => {
    opacity.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.5, { duration: 700 })), -1);
  }, [opacity]);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width, height, borderRadius: r, backgroundColor: colors.skeleton }, anim, style]} />;
}

export function Card({ style, children }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: { fontSize: font.md, fontWeight: '700' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 50,
  },
  input: { flex: 1, fontSize: font.md, paddingVertical: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  empty: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.md },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg },
});
