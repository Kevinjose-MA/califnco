// Catalog: search + category chips + sort, in a 2-column grid.
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ProductCard, { ProductCardSkeleton } from '@/components/ProductCard';
import { AppText, Button, Chip, EmptyState } from '@/components/ui';
import { CATEGORIES, CATEGORY_ICONS, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useProducts } from '@/context/ProductsContext';
import { useTheme } from '@/context/ThemeContext';
import { unitPriceFor } from '@/lib/format';

const SORTS = [
  { key: 'popular', label: 'Popular' },
  { key: 'priceAsc', label: 'Price ↑' },
  { key: 'priceDesc', label: 'Price ↓' },
];

export default function Shop() {
  const params = useLocalSearchParams();
  const { products, loading, error, reload } = useProducts();
  const { profile } = useAuth();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const inputRef = useRef(null);

  const [q, setQ] = useState('');
  const [category, setCategory] = useState(params.category || null);
  const [sort, setSort] = useState('popular');
  const [refreshing, setRefreshing] = useState(false);

  // Home screen deep-links here with ?category=... or ?focus=1.
  // "Adjust state during render" (React docs pattern): when the param changes,
  // apply it once, without an extra effect + re-render.
  const [appliedCategoryParam, setAppliedCategoryParam] = useState(params.category);
  if (params.category !== appliedCategoryParam) {
    setAppliedCategoryParam(params.category);
    if (params.category) setCategory(params.category);
  }
  useEffect(() => {
    if (params.focus) setTimeout(() => inputRef.current?.focus(), 300);
  }, [params.focus]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = products.filter(
      (p) =>
        (!category || p.category === category) &&
        (!term || `${p.name} ${p.brand} ${p.category} ${p.description}`.toLowerCase().includes(term))
    );
    const price = (p) => unitPriceFor(p, profile);
    if (sort === 'priceAsc') list = [...list].sort((a, b) => price(a) - price(b));
    if (sort === 'priceDesc') list = [...list].sort((a, b) => price(b) - price(a));
    if (sort === 'popular') list = [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [products, q, category, sort, profile]);

  const cardW = (width - spacing.lg * 2 - spacing.md) / 2;

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <AppText size="xxl" weight="800">Shop</AppText>
      <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          ref={inputRef}
          value={q}
          onChangeText={setQ}
          placeholder="Search products"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.text, fontSize: 15 }}
          returnKeyType="search"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="All" active={!category} onPress={() => setCategory(null)} />
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} icon={CATEGORY_ICONS[c]} active={category === c} onPress={() => setCategory(category === c ? null : c)} />
        ))}
      </ScrollView>
      <View style={styles.sortRow}>
        <AppText size="sm" muted>{loading ? 'Loading…' : `${filtered.length} products`}</AppText>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {SORTS.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => setSort(s.key)}
              style={[styles.sortBtn, sort === s.key && { backgroundColor: colors.primarySoft }]}>
              <AppText size="xs" weight="700" style={{ color: sort === s.key ? colors.primary : colors.textMuted }}>{s.label}</AppText>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={loading ? [] : filtered}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        columnWrapperStyle={{ gap: spacing.md }}
        keyboardShouldPersistTaps="handled"
        refreshing={refreshing}
        onRefresh={onRefresh}
        renderItem={({ item, index }) => <ProductCard product={item} width={cardW} index={index} />}
        ListEmptyComponent={
          loading ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
              {[0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} width={cardW} />)}
            </View>
          ) : error ? (
            <EmptyState icon="cloud-offline-outline" title="Couldn't load products" message={error} action={<Button title="Retry" onPress={reload} />} />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No products found"
              message="Try a different search term or category."
              action={<Button title="Clear filters" variant="secondary" onPress={() => { setQ(''); setCategory(null); }} />}
            />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, height: 48, borderRadius: radius.md, borderWidth: 1 },
  sortRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sortBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
});
