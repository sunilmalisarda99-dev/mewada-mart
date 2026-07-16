import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

const STEPS = ['placed', 'shipped', 'delivered'];
const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [o, setO] = useState<any>(null);
  const [showReturn, setShowReturn] = useState(false);
  const [reason, setReason] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [existingReturn, setExistingReturn] = useState<any>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    try { setO(await apiFetch(token, `/api/orders/${id}`)); } catch { setO(null); }
    try {
      const rs = await apiFetch(token, '/api/returns');
      const found = (rs || []).find((r: any) => r.order_id === id);
      setExistingReturn(found || null);
    } catch {}
  }, [id, token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleItem = (pid: string) => {
    setSelectedItems(prev => prev.includes(pid) ? prev.filter(p => p !== pid) : [...prev, pid]);
  };

  const submitReturn = async () => {
    setMsg(null);
    try {
      const body: any = { order_id: id, reason };
      if (selectedItems.length > 0) body.item_product_ids = selectedItems;
      await apiFetch(token, '/api/returns', { method: 'POST', body: JSON.stringify(body) });
      setMsg('Return request submitted');
      setShowReturn(false); setReason(''); setSelectedItems([]);
      load();
    } catch (e: any) { setMsg(e.message); }
  };

  const openInvoice = async () => {
    setDownloading(true);
    try {
      const url = `${API}/api/orders/${id}/invoice`;
      // Use an in-app browser or system browser with Bearer via a tokenized preview URL.
      // For simplicity we fetch as blob (web) and open, or Linking on native.
      if (Platform.OS === 'web') {
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        window.open(objUrl, '_blank');
      } else {
        // On native, use expo-web-browser style — since we can't send Bearer via Linking,
        // fall back to sharing the PDF via a data URI.
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const blob = await res.blob();
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          Linking.openURL(dataUrl).catch(() => setMsg('Could not open invoice'));
        };
        reader.readAsDataURL(blob);
      }
    } catch (e: any) { setMsg(e.message); }
    finally { setDownloading(false); }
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

          <Pressable testID="download-invoice" style={styles.invoiceBtn} onPress={openInvoice} disabled={downloading}>
            <Ionicons name="document-text-outline" size={18} color={COLORS.onSurface} />
            <Text style={styles.invoiceBtnText}>{downloading ? 'Preparing…' : 'Download Invoice (PDF)'}</Text>
          </Pressable>

          {existingReturn && (
            <View style={styles.returnBanner} testID="existing-return">
              <View style={styles.rowBetween}>
                <Text style={styles.retBannerTitle}>Return {existingReturn.status.toUpperCase()}</Text>
                {existingReturn.refund_status === 'refunded' && (
                  <View style={styles.refundedPill}><Text style={styles.refundedText}>REFUNDED</Text></View>
                )}
              </View>
              <Text style={styles.retBannerLine}>Reason: {existingReturn.reason}</Text>
              <Text style={styles.retBannerLine}>Refund: ₹{existingReturn.refund_amount ?? 0} • {existingReturn.refund_status}</Text>
              {existingReturn.refund_txn && <Text style={styles.retBannerTxn}>{existingReturn.refund_txn}</Text>}
              <Pressable testID="view-return" style={styles.viewRetBtn} onPress={() => router.push(`/(customer)/return/${existingReturn.id}`)}>
                <Text style={styles.viewRetText}>View return details</Text>
                <Ionicons name="chevron-forward" size={16} color={COLORS.brand} />
              </Pressable>
            </View>
          )}

          {o.status === 'delivered' && !existingReturn && (
            <Pressable testID="request-return" style={styles.retBtn} onPress={() => setShowReturn(v => !v)}>
              <Ionicons name="return-up-back" size={18} color={COLORS.brand} />
              <Text style={styles.retBtnText}>Request Return</Text>
            </Pressable>
          )}
          {showReturn && (
            <View style={styles.retBox}>
              <Text style={styles.retFormLabel}>Select items to return (leave empty for entire order)</Text>
              {o.items.map((it: any) => {
                const sel = selectedItems.includes(it.product_id);
                return (
                  <Pressable
                    key={it.product_id}
                    testID={`ret-item-${it.product_id}`}
                    onPress={() => toggleItem(it.product_id)}
                    style={styles.retItem}
                  >
                    <Ionicons name={sel ? 'checkbox' : 'square-outline'} size={22} color={sel ? COLORS.brand : COLORS.muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.retItemTitle} numberOfLines={1}>{it.title}</Text>
                      <Text style={styles.retItemSub}>₹{it.price} × {it.qty}</Text>
                    </View>
                  </Pressable>
                );
              })}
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
  invoiceBtn: { flexDirection: 'row', gap: SPACING.sm, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.lg, backgroundColor: COLORS.surfaceSecondary },
  invoiceBtnText: { color: COLORS.onSurface, fontWeight: '600' },
  returnBanner: { marginTop: SPACING.lg, padding: SPACING.md, backgroundColor: COLORS.brandLight, borderRadius: RADIUS.md, borderLeftWidth: 3, borderLeftColor: COLORS.brand },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  retBannerTitle: { fontWeight: '700', color: COLORS.onSurface },
  retBannerLine: { color: COLORS.onSurfaceSecondary, marginTop: SPACING.xs, fontSize: 13 },
  retBannerTxn: { color: COLORS.muted, marginTop: SPACING.xs, fontSize: 11, fontFamily: 'monospace' },
  refundedPill: { backgroundColor: COLORS.success, paddingHorizontal: SPACING.sm, paddingVertical: 2, borderRadius: RADIUS.pill },
  refundedText: { color: COLORS.surface, fontSize: 10, fontWeight: '800' },
  viewRetBtn: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm, alignSelf: 'flex-start' },
  viewRetText: { color: COLORS.brand, fontWeight: '600', fontSize: 13 },
  retFormLabel: { fontSize: 12, color: COLORS.muted, marginBottom: SPACING.sm },
  retItem: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  retItemTitle: { color: COLORS.onSurface, fontWeight: '500' },
  retItemSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  retBox: { marginTop: SPACING.md },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, minHeight: 80, color: COLORS.onSurface },
  submitRet: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', marginTop: SPACING.sm },
  submitRetText: { color: COLORS.surface, fontWeight: '700' },
  msg: { color: COLORS.success, marginTop: SPACING.md, textAlign: 'center' },
});
