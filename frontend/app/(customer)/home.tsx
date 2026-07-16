import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, RefreshControl, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Home() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [cats, setCats] = useState<any[]>([]);
  const [prods, setProds] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [selCat, setSelCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, p] = await Promise.all([
        apiFetch(token, '/api/categories'),
        apiFetch(token, `/api/products${selCat ? `?category_id=${selCat}` : ''}${q ? `${selCat ? '&' : '?'}q=${encodeURIComponent(q)}` : ''}`),
      ]);
      setCats(c); setProds(p);
    } catch (e) {} finally { setLoading(false); setRefresh(false); }
  }, [token, selCat, q]);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.hello}>Hi, {user?.name?.split(' ')[0]}</Text>
          <Text style={styles.brand}>Mewada Mart</Text>
        </View>
        <Pressable testID="header-cart" style={styles.iconBtn} onPress={() => router.push('/(customer)/cart')}>
          <Ionicons name="cart-outline" size={22} color={COLORS.onSurface} />
        </Pressable>
      </View>
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={COLORS.muted} />
        <TextInput testID="search-input" style={styles.search} placeholder="Search products…" value={q} onChangeText={setQ} onSubmitEditing={load} placeholderTextColor={COLORS.muted} />
      </View>

      <ScrollView
        stickyHeaderIndices={[]}
        refreshControl={<RefreshControl refreshing={refresh} onRefresh={() => { setRefresh(true); load(); }} tintColor={COLORS.brand} />}
        contentContainerStyle={{ paddingBottom: SPACING.xxl }}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Pressable testID="chip-all" onPress={() => setSelCat(null)} style={[styles.chip, !selCat && styles.chipActive]}>
            <Text style={[styles.chipText, !selCat && styles.chipTextActive]}>All</Text>
          </Pressable>
          {cats.map(c => (
            <Pressable key={c.id} testID={`chip-${c.id}`} onPress={() => setSelCat(selCat === c.id ? null : c.id)} style={[styles.chip, selCat === c.id && styles.chipActive]}>
              <Text style={[styles.chipText, selCat === c.id && styles.chipTextActive]}>{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={COLORS.brand} style={{ marginTop: SPACING.xxl }} />
        ) : prods.length === 0 ? (
          <View style={styles.empty}><Ionicons name="basket-outline" size={48} color={COLORS.borderStrong} /><Text style={styles.emptyText}>No products found</Text></View>
        ) : (
          <View style={styles.grid}>
            {prods.map(p => (
              <Pressable key={p.id} testID={`product-${p.id}`} style={styles.card} onPress={() => router.push(`/(customer)/product/${p.id}`)}>
                <Image source={p.image_url} style={styles.cardImg} contentFit="cover" transition={200} />
                <Text style={styles.cardTitle} numberOfLines={1}>{p.title}</Text>
                <Text style={styles.cardSeller} numberOfLines={1}>{p.seller_name}</Text>
                <Text style={styles.cardPrice}>₹{p.price}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  hello: { color: COLORS.muted, fontSize: 13 },
  brand: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  iconBtn: { width: 40, height: 40, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { flexDirection: 'row', alignItems: 'center', marginHorizontal: SPACING.lg, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, gap: SPACING.sm, marginBottom: SPACING.md },
  search: { flex: 1, paddingVertical: SPACING.md, color: COLORS.onSurface },
  chipsRow: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, paddingVertical: SPACING.sm },
  chip: { height: 36, paddingHorizontal: SPACING.lg, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceSecondary, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: COLORS.brand },
  chipText: { color: COLORS.onSurfaceSecondary, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: COLORS.surface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: SPACING.lg, marginTop: SPACING.md, gap: SPACING.md },
  card: { width: '47%', marginBottom: SPACING.lg },
  cardImg: { width: '100%', height: 160, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceSecondary },
  cardTitle: { color: COLORS.onSurface, fontWeight: '600', marginTop: SPACING.sm, fontSize: 14 },
  cardSeller: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  cardPrice: { color: COLORS.brand, fontWeight: '700', marginTop: SPACING.xs, fontSize: 15 },
  empty: { alignItems: 'center', padding: SPACING.xxl },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md },
});
