import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Welcome() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Ionicons name="storefront" size={30} color={COLORS.surface} />
          </View>
          <Text style={styles.brandName}>Mewada Mart</Text>
        </View>

        <View style={styles.heroWrap}>
          <Image
            source="https://images.unsplash.com/photo-1666358060494-8b676cc94be7?w=1200"
            style={styles.hero}
            contentFit="cover"
            transition={300}
          />
        </View>

        <Text style={styles.title}>India's next-gen{'\n'}marketplace</Text>
        <Text style={styles.subtitle}>Shop from thousands of trusted sellers. Fast delivery, secure payments, easy returns.</Text>

        <View style={styles.features}>
          {[
            { icon: 'shield-checkmark', label: 'Secure payments' },
            { icon: 'flash', label: 'Fast delivery' },
            { icon: 'return-up-back', label: 'Easy returns' },
          ].map(f => (
            <View key={f.label} style={styles.feature} testID={`welcome-feature-${f.label.split(' ')[0].toLowerCase()}`}>
              <Ionicons name={f.icon as any} size={18} color={COLORS.brand} />
              <Text style={styles.featureText}>{f.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Link href="/(auth)/login" asChild>
            <Pressable testID="welcome-signin" style={styles.primaryBtn}>
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </Pressable>
          </Link>
          <Link href="/(auth)/register" asChild>
            <Pressable testID="welcome-register" style={styles.secondaryBtn}>
              <Text style={styles.secondaryBtnText}>Create Account</Text>
            </Pressable>
          </Link>
          <Link href="/(auth)/seller-register" asChild>
            <Pressable testID="welcome-seller" style={styles.tertiaryBtn}>
              <Ionicons name="storefront-outline" size={18} color={COLORS.brand} />
              <Text style={styles.tertiaryBtnText}>Become a Seller</Text>
            </Pressable>
          </Link>
        </View>

        <Text style={styles.legal}>By continuing you agree to our Terms & Privacy Policy.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  scroll: { padding: SPACING.xl, paddingBottom: SPACING.xxl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.lg },
  logoBox: { width: 52, height: 52, borderRadius: RADIUS.md, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 24, fontWeight: '700', color: COLORS.onSurface },
  heroWrap: { borderRadius: RADIUS.lg, overflow: 'hidden', marginTop: SPACING.md, backgroundColor: COLORS.surfaceSecondary },
  hero: { width: '100%', height: 300 },
  title: { fontSize: 30, fontWeight: '800', color: COLORS.onSurface, marginTop: SPACING.xl, lineHeight: 36 },
  subtitle: { fontSize: 15, color: COLORS.muted, marginTop: SPACING.sm, lineHeight: 22 },
  features: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.lg, flexWrap: 'wrap' },
  feature: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, backgroundColor: COLORS.brandLight, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.pill },
  featureText: { color: COLORS.brand, fontWeight: '600', fontSize: 12 },
  actions: { marginTop: SPACING.xl, gap: SPACING.md },
  primaryBtn: { backgroundColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center' },
  primaryBtnText: { color: COLORS.surface, fontWeight: '700', fontSize: 16 },
  secondaryBtn: { borderWidth: 1.5, borderColor: COLORS.brand, borderRadius: RADIUS.md, padding: SPACING.lg, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.brand, fontWeight: '700', fontSize: 16 },
  tertiaryBtn: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center', justifyContent: 'center', padding: SPACING.md },
  tertiaryBtnText: { color: COLORS.brand, fontWeight: '600' },
  legal: { textAlign: 'center', color: COLORS.muted, fontSize: 11, marginTop: SPACING.lg },
});
