// Home: greeting, search, category shortcuts, featured and top-rated carousels.
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import ProductCard, { ProductCardSkeleton } from '@/components/ProductCard';
import { AppText, Badge, Button, EmptyState, PressableScale } from '@/components/ui';
import { CATEGORIES, CATEGORY_ICONS, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useProducts } from '@/context/ProductsContext';
import { useTheme } from '@/context/ThemeContext';
import { isDealer } from '@/lib/format';

const CARD_W = 170;

export default function Home() {
  const { profile } = useAuth();
  const { products, loading, error, reload } = useProducts();
  const { colors } = useTheme();
  const dealer = isDealer(profile);

  const featured = useMemo(() => products.filter((p) => p.featured), [products]);
  const topRated = useMemo(() => [...products].sort((a, b) => b.rating - a.rating).slice(0, 10), [products]);
  const firstName = (profile?.name || '').split(' ')[0];

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={colors.primary} />}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <AppText muted size="sm">Hello{firstName ? `, ${firstName}` : ''} 👋</AppText>
            <AppText size="xl" weight="800">
              {dealer ? profile.businessName || 'Dealer dashboard' : 'Pure water, delivered'}
            </AppText>
          </View>
          {dealer && <Badge label="Dealer" tone="success" icon="briefcase" />}
        </View>

        {/* Search (opens Shop with the keyboard up) */}
        <Pressable
          onPress={() => router.push({ pathname: '/shop', params: { focus: '1' } })}
          style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <AppText muted>Search purifiers, filters, spares…</AppText>
        </Pressable>

        {/* Banner */}
        <Animated.View entering={FadeInDown.duration(400)} style={[styles.banner, { backgroundColor: colors.primary }]}>
          <View style={{ flex: 1, gap: 6 }}>
            <AppText size="lg" weight="800" style={{ color: '#fff' }}>
              {dealer ? 'Wholesale prices unlocked' : 'Free installation'}
            </AppText>
            <AppText size="sm" style={{ color: '#DCEEFF' }}>
              {dealer
                ? 'Save 20–30% on every product with bulk orders.'
                : 'On every water purifier. Book service visits in the app.'}
            </AppText>
          </View>
          <Ionicons name={dealer ? 'pricetags' : 'water'} size={52} color="rgba(255,255,255,0.35)" />
        </Animated.View>

        {/* Service shortcut */}
        <PressableScale
          onPress={() => router.push('/service/new')}
          style={[styles.service, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.catIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="construct" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText weight="700">Book a service</AppText>
            <AppText size="xs" muted>Installation, repair, filter change, AMC</AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </PressableScale>

        {/* Categories */}
        <Section title="Shop by category" />
        <View style={styles.catGrid}>
          {CATEGORIES.map((c) => (
            <PressableScale
              key={c}
              onPress={() => router.push({ pathname: '/shop', params: { category: c } })}
              style={[styles.cat, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.catIcon, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name={CATEGORY_ICONS[c]} size={22} color={colors.primary} />
              </View>
              <AppText size="xs" weight="600" style={{ textAlign: 'center' }} numberOfLines={2}>{c}</AppText>
            </PressableScale>
          ))}
        </View>

        {error ? (
          <EmptyState icon="cloud-offline-outline" title="Couldn't load products" message={error} action={<Button title="Retry" onPress={reload} />} />
        ) : (
          <>
            <Section title="Featured" onSeeAll={() => router.push('/shop')} />
            <Carousel data={featured} loading={loading} />
            <Section title="Top rated" onSeeAll={() => router.push('/shop')} />
            <Carousel data={topRated} loading={loading} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, onSeeAll }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <AppText size="lg" weight="800">{title}</AppText>
      {onSeeAll && (
        <Pressable onPress={onSeeAll} hitSlop={8}>
          <AppText size="sm" weight="700" style={{ color: colors.primary }}>See all</AppText>
        </Pressable>
      )}
    </View>
  );
}

function Carousel({ data, loading }) {
  if (loading) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
        {[0, 1, 2].map((i) => <ProductCardSkeleton key={i} width={CARD_W} />)}
      </ScrollView>
    );
  }
  return (
    <FlatList
      horizontal
      data={data}
      keyExtractor={(p) => p.id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.carousel}
      renderItem={({ item, index }) => <ProductCard product={item} width={CARD_W} index={index} />}
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, margin: spacing.lg, marginBottom: 0,
    paddingHorizontal: spacing.md, height: 48, borderRadius: radius.md, borderWidth: 1,
  },
  banner: { flexDirection: 'row', alignItems: 'center', margin: spacing.lg, padding: spacing.xl, borderRadius: radius.xl },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.lg, marginTop: spacing.lg, marginBottom: spacing.md },
  catGrid: { flexDirection: 'row', paddingHorizontal: spacing.lg, gap: spacing.sm },
  cat: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 1 },
  catIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  carousel: { paddingHorizontal: spacing.lg, gap: spacing.md },
  service: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1 },
});
