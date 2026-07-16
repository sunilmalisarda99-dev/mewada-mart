import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS } from '@/src/theme';

export default function Index() {
  return (
    <View style={styles.c}>
      <ActivityIndicator color={COLORS.brand} />
    </View>
  );
}
const styles = StyleSheet.create({ c: { flex: 1, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center' } });
