import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../constants/sweeple';

type Props = { label: string; value: string | number; hint?: string };

// One small box: a label, a big number, and an optional note under it
export default function StatTile({ label, value, hint }: Props) {
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  label: { fontSize: 11, color: colors.muted },
  value: { fontSize: 22, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  hint: { fontSize: 11, color: colors.muted },
});