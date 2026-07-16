import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/auth/AuthContext';
import { COLORS, SPACING, RADIUS } from '@/src/theme';

export default function Profile() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const menu: { icon: string; label: string; route?: string; testID?: string }[] = [
    { icon: 'cube-outline', label: 'My Orders', route: user?.role === 'customer' ? '/(customer)/orders' : undefined, testID: 'menu-orders' },
  ];
  if (user?.role === 'customer') {
    menu.push({ icon: 'return-up-back-outline', label: 'My Returns & Refunds', route: '/(customer)/returns', testID: 'menu-returns' });
  }
  menu.push(
    { icon: 'location-outline', label: 'Addresses' },
    { icon: 'card-outline', label: 'Payment Methods' },
    { icon: 'help-circle-outline', label: 'Help & Support' },
    { icon: 'shield-checkmark-outline', label: 'Privacy' },
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: SPACING.lg }}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase()}</Text></View>
        <Text style={styles.name}>{user?.name}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.rolePill}><Text style={styles.roleText}>{user?.role?.toUpperCase()}</Text></View>

        <View style={styles.menu}>
          {menu.map((m) => (
            <Pressable
              key={m.label}
              testID={m.testID}
              onPress={() => m.route && router.push(m.route as any)}
              disabled={!m.route}
              style={({ pressed }) => [styles.item, pressed && m.route && styles.itemPressed]}
            >
              <Ionicons name={m.icon as any} size={20} color={COLORS.onSurfaceSecondary} />
              <Text style={styles.itemText}>{m.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
            </Pressable>
          ))}
        </View>

        <Pressable testID="logout-btn" style={styles.logout} onPress={logout}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.error} />
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: SPACING.lg },
  avatarText: { color: COLORS.surface, fontSize: 34, fontWeight: '800' },
  name: { fontSize: 20, fontWeight: '700', color: COLORS.onSurface, textAlign: 'center', marginTop: SPACING.md },
  email: { color: COLORS.muted, textAlign: 'center', marginTop: 2 },
  rolePill: { alignSelf: 'center', backgroundColor: COLORS.brandLight, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.pill, marginTop: SPACING.sm },
  roleText: { color: COLORS.brand, fontWeight: '700', fontSize: 11 },
  menu: { marginTop: SPACING.xl, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  itemPressed: { backgroundColor: COLORS.surfaceSecondary },
  itemText: { flex: 1, color: COLORS.onSurface, fontWeight: '500' },
  logout: { flexDirection: 'row', gap: SPACING.sm, borderWidth: 1, borderColor: COLORS.error, borderRadius: RADIUS.md, padding: SPACING.md, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.xl },
  logoutText: { color: COLORS.error, fontWeight: '700' },
});
