import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function LoginOtp() {
  const router = useRouter();
  const { refreshMe } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [hint, setHint] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setErr(null); setBusy(true);
    try {
      const res = await apiFetch(null, '/api/auth/otp/send', { method: 'POST', body: JSON.stringify({ phone }) });
      setHint(res.mock_hint || 'OTP sent'); setStep('otp');
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const verify = async () => {
    setErr(null); setBusy(true);
    try {
      const res = await apiFetch(null, '/api/auth/otp/verify', {
        method: 'POST', body: JSON.stringify({ phone, code, name: name || undefined }),
      });
      // Persist and force refresh
      const persist = async (k: string, v: string) => Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v);
      await persist('mm_token', res.access_token);
      await persist('mm_user', JSON.stringify(res.user));
      await refreshMe();
      // Route gate will redirect
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={24} color={COLORS.onSurface} /></Pressable>
          <Text style={styles.title}>Login with OTP</Text>
          <Text style={styles.subtitle}>Enter your mobile number to receive a one-time code</Text>

          <Text style={styles.label}>Mobile Number</Text>
          <TextInput
            testID="otp-phone"
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={step === 'phone'}
            placeholder="10-digit mobile"
            placeholderTextColor={COLORS.muted}
          />

          {step === 'otp' && (
            <>
              <Text style={styles.label}>OTP Code</Text>
              <TextInput
                testID="otp-code"
                style={styles.input}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="6-digit code"
                placeholderTextColor={COLORS.muted}
              />
              <Text style={styles.label}>Your Name (new users only)</Text>
              <TextInput
                testID="otp-name"
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Optional"
                placeholderTextColor={COLORS.muted}
              />
            </>
          )}

          {hint && <Text style={styles.hint} testID="otp-hint">{hint}</Text>}
          {err && <Text style={styles.err} testID="otp-err">{err}</Text>}

          <Pressable
            testID={step === 'phone' ? 'otp-send' : 'otp-verify'}
            style={styles.btn}
            onPress={step === 'phone' ? send : verify}
            disabled={busy || (step === 'phone' ? phone.length < 10 : code.length < 4)}
          >
            <Text style={styles.btnText}>{busy ? '...' : step === 'phone' ? 'Send OTP' : 'Verify & Sign In'}</Text>
          </Pressable>

          {step === 'otp' && (
            <Pressable testID="otp-change-phone" onPress={() => { setStep('phone'); setCode(''); setHint(null); }} style={styles.changeBtn}>
              <Text style={styles.changeText}>Change number</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { padding: SPACING.xl },
  back: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '700', color: COLORS.onSurface, marginTop: SPACING.md },
  subtitle: { fontSize: 14, color: COLORS.muted, marginTop: SPACING.xs, marginBottom: SPACING.xl },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, fontSize: 15, color: COLORS.onSurface },
  hint: { color: COLORS.info, marginTop: SPACING.md, fontSize: 12, fontStyle: 'italic' },
  err: { color: COLORS.error, marginTop: SPACING.md },
  btn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', marginTop: SPACING.xl },
  btnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
  changeBtn: { alignSelf: 'center', marginTop: SPACING.md, padding: SPACING.sm },
  changeText: { color: COLORS.brand, fontWeight: '600' },
});
