import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function SellerRegister() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [pan, setPan] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null); setBusy(true);
    try {
      await register({
        name, email: email.trim(), password, role: 'seller',
        store_name: storeName, aadhaar, pan: pan.toUpperCase(),
      });
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={24} color={COLORS.onSurface} /></Pressable>
          <Text style={styles.title}>Become a Seller</Text>
          <Text style={styles.subtitle}>KYC required — Aadhaar & PAN. Approval by admin.</Text>

          <Text style={styles.label}>Owner Name</Text>
          <TextInput testID="sreg-name" style={styles.input} value={name} onChangeText={setName} placeholder="Ramesh Mewada" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Store Name</Text>
          <TextInput testID="sreg-store" style={styles.input} value={storeName} onChangeText={setStoreName} placeholder="Mewada Fashion Store" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Email</Text>
          <TextInput testID="sreg-email" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholderTextColor={COLORS.muted} placeholder="store@example.com" />
          <Text style={styles.label}>Password</Text>
          <TextInput testID="sreg-password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 6 chars" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Aadhaar (12 digits)</Text>
          <TextInput testID="sreg-aadhaar" style={styles.input} value={aadhaar} onChangeText={setAadhaar} keyboardType="number-pad" maxLength={12} placeholder="123456789012" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>PAN (ABCDE1234F)</Text>
          <TextInput testID="sreg-pan" style={styles.input} value={pan} onChangeText={t => setPan(t.toUpperCase())} autoCapitalize="characters" maxLength={10} placeholder="ABCDE1234F" placeholderTextColor={COLORS.muted} />

          {err && <Text style={styles.error} testID="sreg-error">{err}</Text>}

          <View style={styles.info}>
            <Ionicons name="information-circle" size={18} color={COLORS.info} />
            <Text style={styles.infoText}>Your store will be reviewed by admin. Once KYC is approved, you can list products.</Text>
          </View>

          <Pressable testID="sreg-submit" style={styles.btn} onPress={submit} disabled={busy}>
            <Text style={styles.btnText}>{busy ? 'Submitting…' : 'Submit for KYC'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
  back: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.sm },
  subtitle: { fontSize: 14, color: COLORS.muted, marginTop: SPACING.xs, marginBottom: SPACING.lg },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, fontSize: 15, color: COLORS.onSurface },
  error: { color: COLORS.error, marginTop: SPACING.md },
  info: { flexDirection: 'row', gap: SPACING.sm, backgroundColor: '#ECFEFF', padding: SPACING.md, borderRadius: RADIUS.md, marginTop: SPACING.lg },
  infoText: { flex: 1, color: COLORS.info, fontSize: 13 },
  btn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', marginTop: SPACING.xl },
  btnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
});
