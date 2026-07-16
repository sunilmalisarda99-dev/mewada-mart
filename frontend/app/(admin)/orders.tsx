import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const SC: any = { placed: COLORS.info, shipped: COLORS.warning, delivered: COLORS.success, cancelled: COLORS.error };

export default function AdminOrders() {
  const { token } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setOrders(await apiFetch(token, '/api/admin/orders')); } catch {} finally { setLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>All Orders</Text>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        orders.length === 0 ? (
          <View style={styles.empty}><Ionicons name="cube-outline" size={64} color={COLORS.borderStrong} /><Text style={styles.emptyText}>No orders</Text></View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {orders.map(o => (
              <View key={o.id} style={styles.card}>
                <View style={styles.rowTop}>
                  <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[styles.badge, { backgroundColor: SC[o.status] + '22' }]}>
                    <Text style={[styles.badgeText, { color: SC[o.status] }]}>{o.status}</Text>
                  </View>
                </View>
                <Text style={styles.buyer}>{o.user_name}</Text>
                <Text style={styles.detail}>{o.items.length} item(s) • ₹{o.total}</Text>
                <Text style={styles.date}>{new Date(o.created_at).toLocaleString()}</Text>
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
  rowTop: { flexDirection: 'row', justifyContent: 'space-between' },
  oid: { fontWeight: '700', color: COLORS.onSurface },
  buyer: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm },
  detail: { color: COLORS.brand, fontWeight: '600', marginTop: SPACING.xs },
  date: { color: COLORS.muted, fontSize: 12, marginTop: SPACING.xs },
  badge: { paddingHorizontal: SPACING.md, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
});
