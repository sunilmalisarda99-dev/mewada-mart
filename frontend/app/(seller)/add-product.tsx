import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, apiFetch } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function AddProduct() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [cats, setCats] = useState<any[]>([]);
  const [selCat, setSelCat] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [img, setImg] = useState('https://images.unsplash.com/photo-1520923642038-b4259acecbd7?w=800');
  const [stock, setStock] = useState('10');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { apiFetch(token, '/api/categories').then(setCats).catch(() => {}); }, [token]);

  const submit = async () => {
    if (!selCat) { setErr('Please pick a category'); return; }
    setErr(null); setBusy(true);
    try {
      await apiFetch(token, '/api/seller/products', {
        method: 'POST',
        body: JSON.stringify({ title, description: desc, price: parseFloat(price), category_id: selCat, image_url: img, stock: parseInt(stock, 10) || 10 }),
      });
      router.replace('/(seller)/products');
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  };

  if (user?.kyc_status !== 'approved') {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={{ padding: SPACING.lg }}>
          <Text style={styles.title}>KYC Required</Text>
          <Text style={{ color: COLORS.muted, marginTop: SPACING.md }}>Your account is still under KYC review. You cannot list products yet.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name="chevron-back" size={22} color={COLORS.onSurface} /></Pressable>
          <Text style={styles.title}>Add Product</Text>
        </View>
        <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}>
          <Text style={styles.label}>Title</Text>
          <TextInput testID="ap-title" style={styles.input} value={title} onChangeText={setTitle} placeholderTextColor={COLORS.muted} placeholder="Product title" />
          <Text style={styles.label}>Description</Text>
          <TextInput testID="ap-desc" style={[styles.input, { minHeight: 80 }]} value={desc} onChangeText={setDesc} multiline placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Price (₹)</Text>
          <TextInput testID="ap-price" style={styles.input} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Stock</Text>
          <TextInput testID="ap-stock" style={styles.input} value={stock} onChangeText={setStock} keyboardType="number-pad" placeholderTextColor={COLORS.muted} />
          <Text style={styles.label}>Image URL</Text>
          <TextInput testID="ap-image" style={styles.input} value={img} onChangeText={setImg} autoCapitalize="none" placeholderTextColor={COLORS.muted} />

          <Text style={styles.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SPACING.sm }}>
            {cats.map(c => (
              <Pressable key={c.id} testID={`ap-cat-${c.id}`} onPress={() => setSelCat(c.id)} style={[styles.chip, selCat === c.id && styles.chipActive]}>
                <Text style={[styles.chipText, selCat === c.id && styles.chipActiveText]}>{c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {err && <Text style={styles.err} testID="ap-error">{err}</Text>}
          <Pressable testID="ap-submit" style={styles.btn} onPress={submit} disabled={busy}>
            {busy ? <ActivityIndicator color={COLORS.surface} /> : <Text style={styles.btnText}>Publish Product</Text>}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  header: { flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, gap: SPACING.sm },
  back: { padding: SPACING.xs },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.onSurface },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.onSurfaceSecondary, marginTop: SPACING.md, marginBottom: SPACING.sm },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: SPACING.md, color: COLORS.onSurface },
  chip: { paddingHorizontal: SPACING.md, height: 36, borderRadius: RADIUS.pill, backgroundColor: COLORS.surfaceSecondary, alignItems: 'center', justifyContent: 'center' },
  chipActive: { backgroundColor: COLORS.brand },
  chipText: { color: COLORS.onSurfaceSecondary, fontWeight: '600' },
  chipActiveText: { color: COLORS.surface },
  err: { color: COLORS.error, marginTop: SPACING.md },
  btn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center', marginTop: SPACING.xl },
  btnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
});
