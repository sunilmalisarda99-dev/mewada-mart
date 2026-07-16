import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function SellerProducts() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await apiFetch(token, `/api/products?seller_id=${user?.id}`)); } catch {} finally { setLoading(false); }
  }, [token, user]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const del = async (id: string) => {
    await apiFetch(token, `/api/seller/products/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Products</Text>
        <Pressable testID="add-product-btn" style={styles.addBtn} onPress={() => router.push('/(seller)/add-product')}>
          <Ionicons name="add" size={18} color={COLORS.surface} />
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        items.length === 0 ? (
          <View style={styles.empty}><Ionicons name="pricetag-outline" size={64} color={COLORS.borderStrong} /><Text style={styles.emptyText}>No products yet</Text></View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {items.map(p => (
              <View key={p.id} style={styles.row} testID={`sp-${p.id}`}>
                <Image source={p.image_url} style={styles.img} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.pt} numberOfLines={1}>{p.title}</Text>
                  <Text style={styles.pp}>₹{p.price} • Stock {p.stock}</Text>
                </View>
                <Pressable testID={`sp-del-${p.id}`} onPress={() => del(p.id)} style={styles.del}><Ionicons name="trash-outline" size={20} color={COLORS.error} /></Pressable>
              </View>
            ))}
          </ScrollView>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.lg },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface },
  addBtn: { flexDirection: 'row', gap: SPACING.xs, backgroundColor: COLORS.brand, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.md, alignItems: 'center' },
  addBtnText: { color: COLORS.surface, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.sm },
  img: { width: 60, height: 60, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceSecondary },
  pt: { fontWeight: '600', color: COLORS.onSurface },
  pp: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  del: { padding: SPACING.sm },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md },
});
