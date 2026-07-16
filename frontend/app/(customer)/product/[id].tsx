import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [p, setP] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    apiFetch(token, `/api/products/${id}`).then(setP).catch(() => setP(null));
  }, [id]);

  const addToCart = async () => {
    setBusy(true);
    try {
      await apiFetch(token, '/api/cart/add', { method: 'POST', body: JSON.stringify({ product_id: id, qty: 1 }) });
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch (e) {} finally { setBusy(false); }
  };

  const buyNow = async () => {
    await addToCart();
    router.push('/(customer)/cart');
  };

  if (!p) return <SafeAreaView style={styles.safe}><ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} testID="pd-back"><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Image source={p.image_url} style={styles.hero} contentFit="cover" />
        <View style={styles.body}>
          <Text style={styles.title}>{p.title}</Text>
          <Text style={styles.seller}>Sold by {p.seller_name}</Text>
          <Text style={styles.price}>₹{p.price}</Text>
          <View style={styles.stockRow}><Ionicons name="checkmark-circle" size={16} color={COLORS.success} /><Text style={styles.stock}>In stock ({p.stock} available)</Text></View>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.desc}>{p.description}</Text>
        </View>
      </ScrollView>
      <View style={styles.stickyBar}>
        <Pressable testID="add-to-cart" style={[styles.cartBtn]} onPress={addToCart} disabled={busy}>
          <Ionicons name="cart-outline" size={20} color={COLORS.brand} />
          <Text style={styles.cartBtnText}>{added ? 'Added ✓' : 'Add to Cart'}</Text>
        </Pressable>
        <Pressable testID="buy-now" style={styles.buyBtn} onPress={buyNow} disabled={busy}>
          <Text style={styles.buyBtnText}>Buy Now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  topBar: { position: 'absolute', top: 50, left: SPACING.lg, zIndex: 5 },
  iconBtn: { width: 40, height: 40, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  hero: { width: '100%', height: 360, backgroundColor: COLORS.surfaceSecondary },
  body: { padding: SPACING.lg },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  seller: { color: COLORS.muted, marginTop: SPACING.xs },
  price: { fontSize: 26, fontWeight: '800', color: COLORS.brand, marginTop: SPACING.md },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm },
  stock: { color: COLORS.success, fontSize: 13 },
  sectionTitle: { fontWeight: '700', fontSize: 15, marginTop: SPACING.xl, color: COLORS.onSurface },
  desc: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm, lineHeight: 22 },
  stickyBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: SPACING.lg, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border, flexDirection: 'row', gap: SPACING.md },
  cartBtn: { flex: 1, flexDirection: 'row', gap: SPACING.sm, borderWidth: 1.5, borderColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  cartBtnText: { color: COLORS.brand, fontWeight: '700' },
  buyBtn: { flex: 1, backgroundColor: COLORS.brand, borderRadius: RADIUS.md, paddingVertical: SPACING.md, alignItems: 'center', justifyContent: 'center' },
  buyBtnText: { color: COLORS.surface, fontWeight: '700' },
});
