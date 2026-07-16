import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function SellerDashboard() {
  const { token, user } = useAuth();
  const [d, setD] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setD(await apiFetch(token, '/api/seller/dashboard')); } catch {} finally { setLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) return <SafeAreaView style={styles.safe}><ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /></SafeAreaView>;

  const kyc = user?.kyc_status;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
        <Text style={styles.hi}>Hi, {user?.name?.split(' ')[0]}</Text>
        <Text style={styles.store}>{user?.store_name}</Text>

        {kyc !== 'approved' && (
          <View style={[styles.kycBanner, kyc === 'pending' ? styles.pending : styles.rejected]}>
            <Ionicons name={kyc === 'pending' ? 'time' : 'close-circle'} size={20} color={kyc === 'pending' ? COLORS.warning : COLORS.error} />
            <Text style={styles.kycText}>KYC {kyc?.toUpperCase()} — {kyc === 'pending' ? 'Awaiting admin approval to list products' : 'Your KYC was rejected. Contact support.'}</Text>
          </View>
        )}

        <View style={styles.grid}>
          <View style={styles.card}>
            <Ionicons name="cash" size={20} color={COLORS.brand} />
            <Text style={styles.metric}>₹{d?.total_sales ?? 0}</Text>
            <Text style={styles.metricLabel}>Total Sales</Text>
          </View>
          <View style={styles.card}>
            <Ionicons name="cube" size={20} color={COLORS.info} />
            <Text style={styles.metric}>{d?.total_orders ?? 0}</Text>
            <Text style={styles.metricLabel}>Orders</Text>
          </View>
          <View style={styles.card}>
            <Ionicons name="pricetag" size={20} color={COLORS.success} />
            <Text style={styles.metric}>{d?.products_count ?? 0}</Text>
            <Text style={styles.metricLabel}>Products</Text>
          </View>
          <View style={styles.card}>
            <Ionicons name="shield-checkmark" size={20} color={kyc === 'approved' ? COLORS.success : COLORS.warning} />
            <Text style={[styles.metric, { fontSize: 14 }]}>{kyc?.toUpperCase()}</Text>
            <Text style={styles.metricLabel}>KYC Status</Text>
          </View>
        </View>

        <Text style={styles.section}>Recent Orders</Text>
        {(d?.recent_orders || []).length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyText}>No orders yet</Text></View>
        ) : (d?.recent_orders || []).map((o: any) => (
          <View key={o.id} style={styles.orderCard}>
            <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
            <Text style={styles.oval}>₹{o.total} • {o.status}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  hi: { color: COLORS.muted, fontSize: 13 },
  store: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.xs },
  kycBanner: { flexDirection: 'row', gap: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS.md, marginTop: SPACING.md, alignItems: 'center' },
  pending: { backgroundColor: '#FEF3C7' },
  rejected: { backgroundColor: '#FEE2E2' },
  kycText: { flex: 1, fontSize: 12, color: COLORS.onSurface },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md, marginTop: SPACING.xl },
  card: { width: '47%', backgroundColor: COLORS.surfaceSecondary, padding: SPACING.md, borderRadius: RADIUS.md },
  metric: { fontSize: 22, fontWeight: '800', color: COLORS.onSurface, marginTop: SPACING.sm },
  metricLabel: { color: COLORS.muted, fontSize: 12, marginTop: SPACING.xs },
  section: { fontSize: 13, fontWeight: '700', color: COLORS.onSurfaceSecondary, marginTop: SPACING.xl, marginBottom: SPACING.md, textTransform: 'uppercase' },
  empty: { padding: SPACING.lg, alignItems: 'center' },
  emptyText: { color: COLORS.muted },
  orderCard: { flexDirection: 'row', justifyContent: 'space-between', padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.sm },
  oid: { fontWeight: '700', color: COLORS.onSurface },
  oval: { color: COLORS.brand, fontWeight: '600' },
});
