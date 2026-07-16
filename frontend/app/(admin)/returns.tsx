import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const TABS = ['requested', 'approved', 'picked_up', 'refunded', 'rejected'] as const;
const STATUS_COLORS: any = {
  requested: COLORS.info,
  approved: COLORS.warning,
  picked_up: COLORS.warning,
  refunded: COLORS.success,
  rejected: COLORS.error,
};

export default function AdminReturns() {
  const { token } = useAuth();
  const [tab, setTab] = useState<typeof TABS[number]>('requested');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await apiFetch(token, `/api/returns?status_filter=${tab}`)); } catch {} finally { setLoading(false); }
  }, [token, tab]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (rid: string, action: 'approve' | 'reject' | 'pickup' | 'refund') => {
    setBusyId(rid); setMsg(null);
    try {
      if (action === 'approve' || action === 'reject') {
        await apiFetch(token, `/api/returns/${rid}/decision`, { method: 'POST', body: JSON.stringify({ approve: action === 'approve' }) });
      } else if (action === 'pickup') {
        await apiFetch(token, `/api/returns/${rid}/pickup`, { method: 'POST' });
      } else {
        await apiFetch(token, `/api/returns/${rid}/refund`, { method: 'POST', body: JSON.stringify({ note: 'admin refund' }) });
        setMsg('Refund issued');
      }
      load();
    } catch (e: any) { setMsg(e.message); }
    finally { setBusyId(null); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Returns & Refunds</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map(t => (
          <Pressable key={t} testID={`ret-tab-${t}`} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t.replace('_', ' ').toUpperCase()}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {msg && <Text style={styles.msg} testID="admin-ret-msg">{msg}</Text>}
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="checkmark-circle" size={56} color={COLORS.borderStrong} />
            <Text style={styles.emptyText}>No {tab.replace('_', ' ')} returns</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {items.map(r => (
              <View key={r.id} style={styles.card} testID={`admin-ret-${r.id}`}>
                <View style={styles.rowTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rid}>Return #{r.id.slice(0, 8).toUpperCase()}</Text>
                    <Text style={styles.buyer}>{r.user_name} • Order #{r.order_id.slice(0, 8).toUpperCase()}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: (STATUS_COLORS[r.status] || COLORS.info) + '22' }]}>
                    <Text style={[styles.badgeText, { color: STATUS_COLORS[r.status] || COLORS.info }]}>{r.status}</Text>
                  </View>
                </View>
                <Text style={styles.reason} numberOfLines={2}>{r.reason}</Text>
                <View style={styles.rowBetween}>
                  <Text style={styles.refund}>Refund ₹{r.refund_amount}</Text>
                  <Text style={styles.date}>{new Date(r.created_at).toLocaleDateString()}</Text>
                </View>
                {r.refund_txn && (
                  <Text style={styles.txnText} testID={`admin-ret-txn-${r.id}`}>{r.refund_txn}</Text>
                )}
                <View style={styles.actions}>
                  {r.status === 'requested' && (
                    <>
                      <Pressable testID={`ret-reject-${r.id}`} style={[styles.actBtn, styles.reject]} disabled={busyId === r.id} onPress={() => act(r.id, 'reject')}>
                        <Text style={styles.rejectText}>Reject</Text>
                      </Pressable>
                      <Pressable testID={`ret-approve-${r.id}`} style={[styles.actBtn, styles.approve]} disabled={busyId === r.id} onPress={() => act(r.id, 'approve')}>
                        <Text style={styles.approveText}>Approve</Text>
                      </Pressable>
                    </>
                  )}
                  {r.status === 'approved' && (
                    <>
                      <Pressable testID={`ret-pickup-${r.id}`} style={[styles.actBtn, styles.neutral]} disabled={busyId === r.id} onPress={() => act(r.id, 'pickup')}>
                        <Text style={styles.neutralText}>Mark Picked Up</Text>
                      </Pressable>
                      <Pressable testID={`ret-refund-${r.id}`} style={[styles.actBtn, styles.approve]} disabled={busyId === r.id} onPress={() => act(r.id, 'refund')}>
                        <Text style={styles.approveText}>Issue Refund</Text>
                      </Pressable>
                    </>
                  )}
                  {r.status === 'picked_up' && (
                    <Pressable testID={`ret-refund-${r.id}`} style={[styles.actBtn, styles.approve, { flex: 1 }]} disabled={busyId === r.id} onPress={() => act(r.id, 'refund')}>
                      <Text style={styles.approveText}>Issue Refund ₹{r.refund_amount}</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </ScrollView>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface, padding: SPACING.lg, paddingBottom: SPACING.sm },
  tabs: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, paddingVertical: SPACING.sm },
  tab: { height: 36, paddingHorizontal: SPACING.lg, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceSecondary, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  tabActive: { backgroundColor: COLORS.brand },
  tabText: { color: COLORS.onSurfaceSecondary, fontWeight: '700', fontSize: 11 },
  tabTextActive: { color: COLORS.surface },
  msg: { color: COLORS.success, textAlign: 'center', marginBottom: SPACING.sm },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md },
  card: { padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  rowTop: { flexDirection: 'row' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.sm },
  rid: { fontWeight: '700', color: COLORS.onSurface },
  buyer: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  reason: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.sm, fontSize: 13 },
  refund: { color: COLORS.brand, fontWeight: '700' },
  date: { color: COLORS.muted, fontSize: 12 },
  txnText: { color: COLORS.success, fontFamily: 'monospace', fontSize: 11, marginTop: SPACING.xs },
  badge: { paddingHorizontal: SPACING.md, paddingVertical: 4, borderRadius: RADIUS.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  actions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md },
  actBtn: { flex: 1, padding: SPACING.md, borderRadius: RADIUS.md, alignItems: 'center' },
  approve: { backgroundColor: COLORS.success },
  approveText: { color: COLORS.surface, fontWeight: '700' },
  reject: { borderWidth: 1.5, borderColor: COLORS.error },
  rejectText: { color: COLORS.error, fontWeight: '700' },
  neutral: { borderWidth: 1.5, borderColor: COLORS.warning },
  neutralText: { color: COLORS.warning, fontWeight: '700' },
});
