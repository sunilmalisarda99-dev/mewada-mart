import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const TABS = ['pending', 'approved', 'rejected'] as const;

export default function AdminKYC() {
  const { token } = useAuth();
  const [tab, setTab] = useState<typeof TABS[number]>('pending');
  const [sellers, setSellers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setSellers(await apiFetch(token, `/api/admin/sellers?status_filter=${tab}`)); } catch {} finally { setLoading(false); }
  }, [token, tab]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const decide = async (id: string, approve: boolean) => {
    await apiFetch(token, `/api/admin/sellers/${id}/kyc`, { method: 'POST', body: JSON.stringify({ approve }) });
    load();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.title}>Seller KYC</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {TABS.map(t => (
          <Pressable key={t} testID={`kyc-tab-${t}`} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t.toUpperCase()}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading ? <ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /> :
        sellers.length === 0 ? (
          <View style={styles.empty}><Ionicons name="checkmark-circle" size={56} color={COLORS.borderStrong} /><Text style={styles.emptyText}>No {tab} sellers</Text></View>
        ) : (
          <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
            {sellers.map(s => (
              <View key={s.id} style={styles.card} testID={`kyc-${s.id}`}>
                <View style={styles.rowTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.store}>{s.store_name}</Text>
                    <Text style={styles.owner}>{s.name} • {s.email}</Text>
                  </View>
                </View>
                <View style={styles.kv}><Text style={styles.k}>Aadhaar</Text><Text style={styles.v}>{s.aadhaar}</Text></View>
                <View style={styles.kv}><Text style={styles.k}>PAN</Text><Text style={styles.v}>{s.pan}</Text></View>
                {tab === 'pending' && (
                  <View style={styles.actions}>
                    <Pressable testID={`kyc-reject-${s.id}`} style={[styles.actBtn, styles.reject]} onPress={() => decide(s.id, false)}>
                      <Text style={styles.rejectText}>Reject</Text>
                    </Pressable>
                    <Pressable testID={`kyc-approve-${s.id}`} style={[styles.actBtn, styles.approve]} onPress={() => decide(s.id, true)}>
                      <Text style={styles.approveText}>Approve</Text>
                    </Pressable>
                  </View>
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
  title: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface, padding: SPACING.lg, paddingBottom: SPACING.sm },
  tabs: { paddingHorizontal: SPACING.lg, gap: SPACING.sm, paddingVertical: SPACING.sm },
  tab: { height: 36, paddingHorizontal: SPACING.lg, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  tabActive: { backgroundColor: COLORS.brand },
  tabText: { color: COLORS.onSurfaceSecondary, fontWeight: '700', fontSize: 12 },
  tabTextActive: { color: COLORS.surface },
  empty: { alignItems: 'center', marginTop: SPACING.xxl * 2 },
  emptyText: { color: COLORS.muted, marginTop: SPACING.md },
  card: { padding: SPACING.md, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.md },
  rowTop: { flexDirection: 'row' },
  store: { fontWeight: '700', color: COLORS.onSurface, fontSize: 16 },
  owner: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.sm },
  k: { color: COLORS.muted, fontSize: 12 },
  v: { color: COLORS.onSurface, fontWeight: '600', fontFamily: 'monospace' },
  actions: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md },
  actBtn: { flex: 1, padding: SPACING.md, borderRadius: RADIUS.md, alignItems: 'center' },
  approve: { backgroundColor: COLORS.success },
  approveText: { color: COLORS.surface, fontWeight: '700' },
  reject: { borderWidth: 1.5, borderColor: COLORS.error },
  rejectText: { color: COLORS.error, fontWeight: '700' },
});
