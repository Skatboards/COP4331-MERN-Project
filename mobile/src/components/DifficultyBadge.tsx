import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../constants/sweeple';
import type { Difficulty } from '../game/difficulty';

// Background and text color for each difficulty
const tones = {
  Easy: { background: colors.brandSoft, text: colors.brandText },
  Medium: { background: colors.amberSoft, text: colors.amberText },
  Hard: { background: colors.dangerSoft, text: colors.dangerText },
};

type Props = { difficulty: Difficulty; minClicks?: number };

// "Medium" plus, optionally, "Min. 61 clicks"
export default function DifficultyBadge({ difficulty, minClicks }: Props) {
  const tone = tones[difficulty];
  return (
    <View style={styles.row}>
      <View style={[styles.pill, { backgroundColor: tone.background }]}>
        <Text style={[styles.text, { color: tone.text }]}>{difficulty}</Text>
      </View>
      {minClicks !== undefined ? (
        <View style={[styles.pill, styles.quiet]}>
          <Text style={[styles.text, { color: colors.textSoft }]}>Min. {minClicks} clicks</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
  quiet: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceAlt },
  text: { fontSize: 11, fontWeight: '700' },
});