import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const STEPS = ['requested', 'approved', 'picked_up', 'refunded'];
const STATUS_COLORS: any = {
  requested: COLORS.info,
  approved: COLORS.warning,
  picked_up: COLORS.warning,
  refunded: COLORS.success,
  rejected: COLORS.error,
};

export default function ReturnDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [r, setR] = useState<any>(null);

  const load = useCallback(async () => {
    try { setR(await apiFetch(token, `/api/returns/${id}`)); } catch { setR(null); }
  }, [id, token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!r) return <SafeAreaView style={styles.safe}><ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /></SafeAreaView>;

  const isRejected = r.status === 'rejected';
  const currentIdx = isRejected ? -1 : STEPS.indexOf(r.status);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back} testID="rd-back"><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
        <Text style={styles.title}>Return Details</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
        <View style={styles.summary}>
          <View style={styles.rowBetween}>
            <Text style={styles.rid}>#{r.id.slice(0, 8).toUpperCase()}</Text>
            <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[r.status] || COLORS.info) + '22' }]}>
              <Text style={[styles.badgeText, { color: STATUS_COLORS[r.status] || COLORS.info }]}>{r.status}</Text>
            </View>
          </View>
          <Text style={styles.refundAmount}>₹{r.refund_amount}</Text>
          <Text style={styles.refundLabel}>Refund amount</Text>
          {r.refund_txn && (
            <View style={styles.txnBox} testID="refund-txn">
              <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
              <Text style={styles.txnText}>{r.refund_txn}</Text>
            </View>
          )}
        </View>

        <Text style={styles.section}>Timeline</Text>
        {isRejected ? (
          <View style={styles.rejectedBox}>
            <Ionicons name="close-circle" size={20} color={COLORS.error} />
            <Text style={styles.rejectedText}>Return was rejected{r.note ? `: ${r.note}` : ''}</Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {STEPS.map((s, i) => (
              <View key={s} style={styles.step}>
                <View style={[styles.dot, i <= currentIdx && { backgroundColor: COLORS.brand, borderColor: COLORS.brand }]}>
                  {i <= currentIdx && <Ionicons name="checkmark" size={14} color={COLORS.surface} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepLabel, i <= currentIdx && { color: COLORS.onSurface, fontWeight: '700' }]}>{s.toUpperCase()}</Text>
                  {r.timeline?.filter((t: any) => t.status === s).map((t: any, ix: number) => (
                    <Text key={ix} style={styles.stepTime}>{new Date(t.at).toLocaleString()}</Text>
                  ))}
                </View>
                {i < STEPS.length - 1 && <View style={[styles.line, i < currentIdx && { backgroundColor: COLORS.brand }]} />}
              </View>
            ))}
          </View>
        )}

        <Text style={styles.section}>Reason</Text>
        <Text style={styles.desc}>{r.reason}</Text>

        {r.order && (
          <>
            <Text style={styles.section}>Order</Text>
            <Pressable
              testID="ret-view-order"
              style={styles.orderCard}
              onPress={() => router.push(`/(customer)/order/${r.order_id}`)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.oid}>#{r.order_id.slice(0, 8).toUpperCase()}</Text>
                <Text style={styles.oTotal}>Order Total ₹{r.order.total}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  back: { padding: SPACING.xs },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  summary: { padding: SPACING.lg, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rid: { color: COLORS.muted, fontSize: 13 },
  refundAmount: { fontSize: 28, fontWeight: '800', color: COLORS.brand, marginTop: SPACING.sm },
  refundLabel: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: SPACING.md, paddingVertical: 4, borderRadius: RADIUS.pill },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  txnBox: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.md, alignSelf: 'flex-start', backgroundColor: '#DCFCE7', paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.sm },
  txnText: { color: COLORS.success, fontFamily: 'monospace', fontSize: 12, fontWeight: '700' },
  section: { fontSize: 13, fontWeight: '700', color: COLORS.onSurfaceSecondary, marginTop: SPACING.xl, marginBottom: SPACING.md, textTransform: 'uppercase', letterSpacing: 0.5 },
  timeline: { paddingLeft: SPACING.sm },
  step: { flexDirection: 'row', gap: SPACING.md, position: 'relative', paddingBottom: SPACING.lg },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 11, top: 24, width: 2, bottom: 0, backgroundColor: COLORS.border },
  stepLabel: { color: COLORS.muted, fontWeight: '600' },
  stepTime: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  rejectedBox: { flexDirection: 'row', gap: SPACING.sm, padding: SPACING.md, backgroundColor: '#FEE2E2', borderRadius: RADIUS.md, alignItems: 'center' },
  rejectedText: { flex: 1, color: COLORS.error, fontWeight: '600' },
  desc: { color: COLORS.onSurfaceSecondary, lineHeight: 22 },
  orderCard: { flexDirection: 'row', alignItems: 'center', padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md },
  oid: { fontWeight: '700', color: COLORS.onSurface },
  oTotal: { color: COLORS.muted, marginTop: 2, fontSize: 12 },
});
