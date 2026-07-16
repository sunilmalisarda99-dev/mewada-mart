import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const STEPS = ['placed', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [o, setO] = useState<any>(null);
  const [showReturn, setShowReturn] = useState(false);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setO(await apiFetch(token, `/api/orders/${id}`)); } catch { setO(null); }
  }, [id, token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const submitReturn = async () => {
    try {
      await apiFetch(token, '/api/returns', { method: 'POST', body: JSON.stringify({ order_id: id, reason }) });
      setMsg('Return request submitted'); setShowReturn(false); setReason('');
    } catch (e: any) { setMsg(e.message); }
  };

  if (!o) return <SafeAreaView style={styles.safe}><ActivityIndicator color={COLORS.brand} style={{ marginTop: 40 }} /></SafeAreaView>;

  const currentIdx = STEPS.indexOf(o.status);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
          <Text style={styles.title}>Order Details</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
          <View style={styles.summary}>
            <Text style={styles.oid}>#{o.id.slice(0, 8).toUpperCase()}</Text>
            <Text style={styles.total}>₹{o.total}</Text>
            <Text style={styles.txn}>Payment: {o.payment_status} • {o.payment_txn}</Text>
            {o.tracking_number && (
              <View style={styles.trackBox} testID="tracking-number">
                <Ionicons name="location" size={16} color={COLORS.brand} />
                <Text style={styles.trackText}>Tracking: {o.tracking_number}</Text>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>Tracking</Text>
          <View style={styles.timeline}>
            {STEPS.map((s, i) => (
              <View key={s} style={styles.step}>
                <View style={[styles.dot, i <= currentIdx && { backgroundColor: COLORS.brand, borderColor: COLORS.brand }]}>
                  {i <= currentIdx && <Ionicons name="checkmark" size={14} color={COLORS.surface} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.stepLabel, i <= currentIdx && { color: COLORS.onSurface, fontWeight: '700' }]}>{s.toUpperCase()}</Text>
                  {o.timeline?.filter((t: any) => t.status === s).map((t: any, ix: number) => (
                    <Text key={ix} style={styles.stepTime}>{new Date(t.at).toLocaleString()}</Text>
                  ))}
                </View>
                {i < STEPS.length - 1 && <View style={[styles.line, i < currentIdx && { backgroundColor: COLORS.brand }]} />}
              </View>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Items ({o.items.length})</Text>
          {o.items.map((it: any, ix: number) => (
            <View key={ix} style={styles.item}>
              {it.image_url && <Image source={it.image_url} style={styles.itemImg} contentFit="cover" />}
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{it.title}</Text>
                <Text style={styles.itemSub}>Qty {it.qty} • ₹{it.price}</Text>
              </View>
            </View>
          ))}

          <Text style={styles.sectionTitle}>Delivery</Text>
          <Text style={styles.desc}>{o.address}</Text>
          <Text style={styles.desc}>{o.phone}</Text>

          {o.status === 'delivered' && (
            <Pressable testID="request-return" style={styles.retBtn} onPress={() => setShowReturn(v => !v)}>
              <Ionicons name="return-up-back" size={18} color={COLORS.brand} />
              <Text style={styles.retBtnText}>Request Return</Text>
            </Pressable>
          )}
          {showReturn && (
            <View style={styles.retBox}>
              <TextInput testID="return-reason" style={styles.input} value={reason} onChangeText={setReason} multiline placeholder="Reason for return" placeholderTextColor={COLORS.muted} />
              <Pressable testID="return-submit" style={styles.submitRet} onPress={submitReturn}><Text style={styles.submitRetText}>Submit</Text></Pressable>
            </View>
          )}
          {msg && <Text style={styles.msg} testID="return-msg">{msg}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  back: { padding: SPACING.xs },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.onSurface },
  summary: { padding: SPACING.lg, backgroundColor: COLORS.surfaceSecondary, borderRadius: RADIUS.md },
  oid: { color: COLORS.muted, fontSize: 13 },
  total: { fontSize: 26, fontWeight: '800', color: COLORS.brand, marginTop: SPACING.xs },
  txn: { color: COLORS.success, marginTop: SPACING.xs, fontSize: 12 },
  trackBox: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm, backgroundColor: COLORS.brandLight, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.sm, alignSelf: 'flex-start' },
  trackText: { color: COLORS.brand, fontWeight: '700', fontSize: 13, fontFamily: 'monospace' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: COLORS.onSurfaceSecondary, marginTop: SPACING.xl, marginBottom: SPACING.md, textTransform: 'uppercase', letterSpacing: 0.5 },
  timeline: { paddingLeft: SPACING.sm },
  step: { flexDirection: 'row', gap: SPACING.md, position: 'relative', paddingBottom: SPACING.lg },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: COLORS.border, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 11, top: 24, width: 2, bottom: 0, backgroundColor: COLORS.border },
  stepLabel: { color: COLORS.muted, fontWeight: '600' },
  stepTime: { color: COLORS.muted, fontSize: 11, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, marginBottom: SPACING.sm },
  itemImg: { width: 50, height: 50, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceSecondary },
  itemTitle: { fontWeight: '600', color: COLORS.onSurface },
  itemSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  desc: { color: COLORS.onSurfaceSecondary, marginBottom: SPACING.xs },
  retBtn: { flexDirection: 'row', gap: SPACING.sm, borderWidth: 1.5, borderColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.lg },
  retBtnText: { color: COLORS.brand, fontWeight: '700' },
  retBox: { marginTop: SPACING.md },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, minHeight: 80, color: COLORS.onSurface },
  submitRet: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', marginTop: SPACING.sm },
  submitRetText: { color: COLORS.surface, fontWeight: '700' },
  msg: { color: COLORS.success, marginTop: SPACING.md, textAlign: 'center' },
});
