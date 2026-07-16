import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('customer@mewadamart.com');
  const [password, setPassword] = useState('Customer@123');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null); setBusy(true);
    try { await login(email.trim(), password); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const quickFill = (e: string, p: string) => { setEmail(e); setPassword(p); };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandRow}>
            <View style={styles.logoBox}><Ionicons name="storefront" size={28} color={COLORS.surface} /></View>
            <Text style={styles.brandName}>Mewada Mart</Text>
          </View>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to continue shopping</Text>

          <Text style={styles.label}>Email</Text>
          <TextInput testID="login-email" style={styles.input} value={email} onChangeText={setEmail}
            placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Password</Text>
          <TextInput testID="login-password" style={styles.input} value={password} onChangeText={setPassword}
            placeholder="••••••••" secureTextEntry placeholderTextColor={COLORS.muted} />

          {err && <Text style={styles.error} testID="login-error">{err}</Text>}

          <Pressable testID="login-submit" style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]} onPress={submit} disabled={busy}>
            <Text style={styles.btnText}>{busy ? 'Signing in…' : 'Sign In'}</Text>
          </Pressable>

          <Link href="/(auth)/login-otp" asChild>
            <Pressable testID="go-otp" style={styles.otpBtn}>
              <Ionicons name="phone-portrait-outline" size={18} color={COLORS.brand} />
              <Text style={styles.otpBtnText}>Login with OTP</Text>
            </Pressable>
          </Link>

          <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerText}>Demo accounts</Text><View style={styles.line} /></View>

          {[
            { label: 'Customer', e: 'customer@mewadamart.com', p: 'Customer@123' },
            { label: 'Seller', e: 'seller@mewadamart.com', p: 'Seller@123' },
            { label: 'Admin', e: 'admin@mewadamart.com', p: 'Admin@123' },
          ].map(d => (
            <Pressable key={d.label} testID={`demo-${d.label.toLowerCase()}`} style={styles.demoBtn} onPress={() => quickFill(d.e, d.p)}>
              <Text style={styles.demoLabel}>{d.label}</Text>
              <Text style={styles.demoEmail}>{d.e}</Text>
            </Pressable>
          ))}

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account?</Text>
            <Link href="/(auth)/register" asChild><Pressable testID="go-register"><Text style={styles.linkText}> Register</Text></Pressable></Link>
          </View>
          <View style={styles.footer}>
            <Text style={styles.footerText}>Want to sell on Mewada Mart?</Text>
            <Link href="/(auth)/seller-register" asChild><Pressable testID="go-seller-register"><Text style={styles.linkText}> Become a Seller</Text></Pressable></Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.xl },
  logoBox: { width: 48, height: 48, borderRadius: RADIUS.md, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  title: { fontSize: 28, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  subtitle: { fontSize: 15, color: COLORS.muted, marginTop: SPACING.xs, marginBottom: SPACING.xl },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, fontSize: 15, color: COLORS.onSurface, backgroundColor: COLORS.surface },
  error: { color: COLORS.error, marginTop: SPACING.md, fontSize: 13 },
  btn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', marginTop: SPACING.xl },
  btnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
  otpBtn: { flexDirection: 'row', gap: SPACING.sm, borderWidth: 1.5, borderColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.md },
  otpBtnText: { color: COLORS.brand, fontWeight: '700', fontSize: 15 },
  divider: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xl, marginBottom: SPACING.md, gap: SPACING.md },
  line: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { color: COLORS.muted, fontSize: 12 },
  demoBtn: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, marginTop: SPACING.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  demoLabel: { color: COLORS.onSurface, fontWeight: '600' },
  demoEmail: { color: COLORS.muted, fontSize: 12 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: SPACING.lg },
  footerText: { color: COLORS.muted },
  linkText: { color: COLORS.brand, fontWeight: '600' },
});
