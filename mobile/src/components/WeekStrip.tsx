import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors } from '../constants/sweeple';
import { formatDate } from '../game/dates';
import type { DayStatus, WeekDay } from '../game/week';

// The symbol and colors for each kind of day
export const LOOK: Record<DayStatus, { mark: string; background: string; border: string; text: string }> = {
  won: { mark: '✓', background: colors.brandSoft, border: colors.brand, text: colors.brandText },
  lost: { mark: '✕', background: colors.surfaceAlt, border: colors.line, text: colors.textSoft },
  progress: { mark: '…', background: colors.amberSoft, border: colors.amberText, text: colors.amberText },
  missed: { mark: '!', background: colors.dangerSoft, border: colors.dangerText, text: colors.dangerText },
  today: { mark: '•', background: colors.surface, border: colors.brand, text: colors.text },
  unavailable: { mark: '', background: colors.surfaceAlt, border: colors.line, text: colors.muted },
};

// The last seven days as a row of small tiles
export default function WeekStrip({ days }: { days: WeekDay[] }) {
  return (
    <View style={styles.row}>
      {days.map((day) => {
        const look = LOOK[day.status];
        return (
          <Pressable
            key={day.date}
            disabled={day.status === 'unavailable'}
            onPress={() => router.push(day.status === 'today' ? '/play' : '/archive')}
            style={[styles.tile, { backgroundColor: look.background, borderColor: look.border }]}
          >
            <Text style={styles.day}>{formatDate(day.date, 'weekday')}</Text>
            <Text style={[styles.mark, { color: look.text }]}>{look.mark}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, marginTop: 12 },
  tile: {
    flex: 1,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
  },
  day: { fontSize: 11, fontWeight: '700', color: colors.muted },
  mark: { fontSize: 14, fontWeight: '800' },
});