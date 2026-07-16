import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Checkout() {
  const { token } = useAuth();
  const router = useRouter();
  const [address, setAddress] = useState('123, MG Road, Bengaluru, KA 560001');
  const [phone, setPhone] = useState('9876543210');
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/28');
  const [cvv, setCvv] = useState('123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pay = async () => {
    setErr(null); setBusy(true);
    try {
      // Step 1: create Razorpay order (mock)
      const rz = await apiFetch(token, '/api/payments/razorpay/order', {
        method: 'POST', body: JSON.stringify({ address, phone }),
      });
      // Step 2: mock signature (in a real app, Razorpay Checkout SDK returns this)
      const razorpay_payment_id = `pay_MOCK${Math.random().toString(36).slice(2, 14)}`;
      const razorpay_signature = `mock_sig_${Math.random().toString(36).slice(2, 20)}`;
      const order = await apiFetch(token, '/api/payments/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify({
          order_id: rz.razorpay_order_id,
          razorpay_order_id: rz.razorpay_order_id,
          razorpay_payment_id,
          razorpay_signature,
        }),
      });
      router.replace(`/(customer)/order/${order.id}`);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
        <Text style={styles.title}>Checkout</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}>
          <Text style={styles.section}>Delivery Address</Text>
          <TextInput testID="co-address" value={address} onChangeText={setAddress} multiline style={[styles.input, { minHeight: 80 }]} placeholderTextColor={COLORS.muted} />
          <Text style={styles.section}>Phone</Text>
          <TextInput testID="co-phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={styles.input} placeholderTextColor={COLORS.muted} />

          <Text style={styles.section}>Payment (Mock)</Text>
          <View style={styles.card}>
            <View style={styles.cardHead}><Ionicons name="card" size={22} color={COLORS.brand} /><Text style={styles.cardHeadText}>Razorpay (Test Mode)</Text></View>
            <TextInput testID="co-card" value={card} onChangeText={setCard} style={styles.input} placeholder="Card number" placeholderTextColor={COLORS.muted} />
            <View style={{ flexDirection: 'row', gap: SPACING.md }}>
              <TextInput testID="co-expiry" value={expiry} onChangeText={setExpiry} style={[styles.input, { flex: 1 }]} placeholder="MM/YY" placeholderTextColor={COLORS.muted} />
              <TextInput testID="co-cvv" value={cvv} onChangeText={setCvv} style={[styles.input, { flex: 1 }]} placeholder="CVV" secureTextEntry placeholderTextColor={COLORS.muted} />
            </View>
            <Text style={styles.note}>* Razorpay test mode — no real charges. In production, swap `mock_sig_` verification for HMAC-SHA256 on server.</Text>
          </View>
          {err && <Text style={styles.err} testID="co-error">{err}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
      <View style={styles.sticky}>
        <Pressable testID="co-pay" style={styles.pay} onPress={pay} disabled={busy}>
          {busy ? <ActivityIndicator color={COLORS.surface} /> : <Text style={styles.payText}>Pay & Place Order</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  back: { padding: SPACING.xs },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.onSurface },
  section: { fontSize: 13, fontWeight: '700', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, fontSize: 15, color: COLORS.onSurface, marginBottom: SPACING.sm },
  card: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, backgroundColor: COLORS.surfaceSecondary },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.md },
  cardHeadText: { fontWeight: '700', color: COLORS.onSurface },
  note: { fontSize: 11, color: COLORS.muted, marginTop: SPACING.xs, fontStyle: 'italic' },
  err: { color: COLORS.error, marginTop: SPACING.md },
  sticky: { padding: SPACING.lg, borderTopWidth: 1, borderTopColor: COLORS.border, backgroundColor: COLORS.surface },
  pay: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center' },
  payText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
});
