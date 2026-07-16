import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Cart() {
  const { token } = useAuth();
  const router = useRouter();
  const [cart, setCart] = useState<any>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setCart(await apiFetch(token, '/api/cart')); } catch {} finally { setLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const remove = async (pid: string) => {
    await apiFetch(token, '/api/cart/remove', { method: 'POST', body: JSON.stringify({ product_id: pid, qty: 1 }) });
    load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>My Cart</Text>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        cart.items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="cart-outline" size={64} color={COLORS.borderStrong} />
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Pressable testID="cart-shop" style={styles.shopBtn} onPress={() => router.push('/(customer)/home')}>
              <Text style={styles.shopBtnText}>Start Shopping</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ScrollView contentContainerStyle={{ paddingBottom: 140, paddingHorizontal: SPACING.lg }}>
              {cart.items.map((it: any) => (
                <View key={it.product_id} style={styles.row} testID={`cart-item-${it.product_id}`}>
                  <Image source={it.product.image_url} style={styles.img} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={2}>{it.product.title}</Text>
                    <Text style={styles.rowSub}>Qty: {it.qty}</Text>
                    <Text style={styles.rowPrice}>₹{it.line_total}</Text>
                  </View>
                  <Pressable testID={`cart-remove-${it.product_id}`} onPress={() => remove(it.product_id)} style={styles.trash}>
                    <Ionicons name="trash-outline" size={20} color={COLORS.error} />
                  </Pressable>
                </View>
              ))}
              <View style={styles.summary}>
                <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>₹{cart.total}</Text></View>
                <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Shipping</Text><Text style={styles.summaryValue}>Free</Text></View>
                <View style={[styles.summaryRow, { marginTop: SPACING.sm }]}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>₹{cart.total}</Text></View>
              </View>
            </ScrollView>
            <View style={styles.sticky}>
              <Pressable testID="checkout-btn" style={styles.checkout} onPress={() => router.push('/(customer)/checkout')}>
                <Text style={styles.checkoutText}>Proceed to Checkout • ₹{cart.total}</Text>
              </Pressable>
            </View>
          </>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface, padding: SPACING.lg },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyTitle: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, fontSize: 16, fontWeight: '600' },
  shopBtn: { backgroundColor: COLORS.brand, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, borderRadius: RADIUS.md, marginTop: SPACING.lg },
  shopBtnText: { color: COLORS.surface, fontWeight: '700' },
  row: { flexDirection: 'row', gap: SPACING.md, padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md, marginBottom: SPACING.sm, alignItems: 'center' },
  img: { width: 70, height: 70, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceTertiary },
  rowTitle: { fontWeight: '600', color: COLORS.onSurface },
  rowSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  rowPrice: { color: COLORS.brand, fontWeight: '700', marginTop: SPACING.xs },
  trash: { padding: SPACING.sm },
  summary: { marginTop: SPACING.lg, padding: SPACING.lg, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SPACING.xs },
  summaryLabel: { color: COLORS.muted },
  summaryValue: { color: COLORS.onSurface, fontWeight: '600' },
  totalLabel: { color: COLORS.onSurface, fontWeight: '700', fontSize: 16 },
  totalValue: { color: COLORS.brand, fontWeight: '800', fontSize: 18 },
  sticky: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: SPACING.lg, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border },
  checkout: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center' },
  checkoutText: { color: COLORS.surface, fontWeight: '700', fontSize: 15 },
});
