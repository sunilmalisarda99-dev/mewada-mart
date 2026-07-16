import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const NEXT: any = { placed: 'shipped', shipped: 'delivered' };
const STATUS_COLORS: any = { placed: COLORS.info, shipped: COLORS.warning, delivered: COLORS.success };

export default function SellerOrders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setOrders(await apiFetch(token, '/api/orders')); } catch {} finally { setLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const advance = async (o: any) => {
    const next = NEXT[o.status];
    if (!next) return;
    await apiFetch(token, `/api/orders/${o.id}/status`, { method: 'POST', body: JSON.stringify({ status: next }) });
    load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Orders</Text>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        orders.length === 0 ? (
          <View style={styles.empty}><Ionicons name="cube-outline" size={64} color={COLORS.borderStrong} /><Text style={styles.emptyText}>No orders yet</Text></View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {orders.map(o => (
              <View key={o.id} style={styles.card} testID={`so-${o.id}`}>
                <View style={styles.rowTop}>
                  <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[styles.badge, { backgroundColor: STATUS_COLORS[o.status] + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[o.status] }]}>{o.status}</Text>
                  </View>
                </View>
                <Text style={styles.buyer}>{o.user_name}</Text>
                <Text style={styles.items}>{o.items.length} item(s) • ₹{o.total}</Text>
                {NEXT[o.status] && (
                  <Pressable testID={`so-advance-${o.id}`} style={styles.advance} onPress={() => advance(o)}>
                    <Text style={styles.advanceText}>Mark as {NEXT[o.status]}</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </ScrollView>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface, padding: SPACING.lg },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md },
  card: { padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  oid: { fontWeight: '700', color: COLORS.onSurface },
  buyer: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm },
  items: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: SPACING.md, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  advance: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.sm, alignItems: 'center', marginTop: SPACING.md },
  advanceText: { color: COLORS.surface, fontWeight: '700' },
});
