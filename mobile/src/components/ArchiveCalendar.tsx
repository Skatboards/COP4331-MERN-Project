import { View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors } from '../constants/sweeple';
import type { CalendarDay, CalendarStatus } from '../game/calendar';
import { LOOK } from './WeekStrip';

export type CalendarFilter = 'all' | 'won' | 'lost' | 'missed';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// Days after today: an empty white square
const FUTURE = { mark: '', background: colors.surface, border: colors.line, text: colors.muted };

function lookFor(status: CalendarStatus) {
  return status === 'future' ? FUTURE : LOOK[status];
}

// Opens a day's board. Today's date falls back to today's board in play.tsx.
export function openBoard(date: string) {
  router.push({ pathname: '/play', params: { seed: `daily-${date}`, mode: 'archive' } });
}

type Props = { days: CalendarDay[]; offset: number; filter: CalendarFilter };

export default function ArchiveCalendar({ days, offset, filter }: Props) {
  // Blank squares before the 1st and after the last day, so every week has 7
  const cells: (CalendarDay | null)[] = [...Array(offset).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  return (
    <View style={styles.calendar}>
      <View style={styles.week}>
        {WEEKDAYS.map((label, index) => (
          <Text key={index} style={styles.weekday}>{label}</Text>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.week}>
          {week.map((day, dayIndex) => {
            if (!day) return <View key={dayIndex} style={styles.blank} />;
            const look = lookFor(day.status);
            const shown = filter === 'all' || day.status === filter;
            const playable = day.status !== 'unavailable' && day.status !== 'future';
            return (
              <Pressable
                key={day.date}
                disabled={!shown || !playable}
                onPress={() => openBoard(day.date)}
                style={[
                  styles.day,
                  { backgroundColor: look.background, borderColor: look.border },
                  shown ? null : styles.faded,
                ]}
              >
                <Text style={styles.dayNumber}>{Number(day.date.slice(8))}</Text>
                <Text style={[styles.mark, { color: look.text }]}>{look.mark}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { gap: 4, marginTop: 12 },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.muted },
  blank: { flex: 1, aspectRatio: 1 },
  day: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderWidth: 1,
    borderRadius: 8,
  },
  dayNumber: { fontSize: 11, fontWeight: '700', color: colors.text },
  mark: { fontSize: 11, fontWeight: '800' },
  faded: { opacity: 0.25 },
});