import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const STATUS_COLORS: any = {
  requested: COLORS.info,
  approved: COLORS.warning,
  picked_up: COLORS.warning,
  refunded: COLORS.success,
  rejected: COLORS.error,
};

export default function MyReturns() {
  const { token } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await apiFetch(token, '/api/returns')); } catch {} finally { setLoading(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back} testID="mr-back"><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
        <Text style={styles.title}>My Returns</Text>
      </View>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="return-up-back-outline" size={64} color={COLORS.borderStrong} />
            <Text style={styles.emptyText}>No returns yet</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {items.map(r => (
              <Pressable
                key={r.id}
                testID={`ret-${r.id}`}
                style={styles.card}
                onPress={() => router.push(`/(customer)/return/${r.id}`)}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.rid}>Return #{r.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[r.status] || COLORS.info) + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[r.status] || COLORS.info }]}>{r.status}</Text>
                  </View>
                </View>
                <Text style={styles.reason} numberOfLines={2}>{r.reason}</Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.refund}>Refund ₹{r.refund_amount}</Text>
                  <Text style={styles.date}>{new Date(r.created_at).toLocaleDateString()}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  back: { padding: SPACING.xs },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md, fontSize: 15 },
  card: { padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: SPACING.sm },
  rid: { fontWeight: '700', color: COLORS.onSurface },
  reason: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm, fontSize: 13 },
  refund: { color: COLORS.brand, fontWeight: '700' },
  date: { color: COLORS.muted, fontSize: 12 },
  badge: { paddingHorizontal: SPACING.md, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
});
