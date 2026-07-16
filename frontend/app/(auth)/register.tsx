import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Register() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setErr(null); setBusy(true);
    try { await register({ name, email: email.trim(), password, role: 'customer' }); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={24} color={COLORS.onSurface} /></Pressable>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join Mewada Mart as a Customer</Text>

          <Text style={styles.label}>Full Name</Text>
          <TextInput testID="reg-name" style={styles.input} value={name} onChangeText={setName} placeholder="Priya Sharma" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Email</Text>
          <TextInput testID="reg-email" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Password</Text>
          <TextInput testID="reg-password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 6 chars" placeholderTextColor={COLORS.muted} />
          {err && <Text style={styles.error} testID="reg-error">{err}</Text>}
          <Pressable testID="reg-submit" style={styles.btn} onPress={submit} disabled={busy}>
            <Text style={styles.btnText}>{busy ? 'Creating…' : 'Create Account'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { padding: SPACING.xl },
  back: { width: 40, height: 40, alignItems: 'flex-start', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  subtitle: { fontSize: 15, color: COLORS.muted, marginTop: SPACING.xs, marginBottom: SPACING.xl },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, fontSize: 15, color: COLORS.onSurface },
  error: { color: COLORS.error, marginTop: SPACING.md },
  btn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', marginTop: SPACING.xl },
  btnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
});
