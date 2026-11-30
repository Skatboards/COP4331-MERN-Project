import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getMyAttempts } from '../api/users';
import { ApiError } from '../api/client';
import type { ArchiveStats, Attempt } from '../api/types';
import { useAuth } from '../auth/AuthProvider';
import { colors } from '../constants/sweeple';
import { formatDate } from '../game/dates';
import { firstPlayableDay } from '../game/week';
import { attemptsByDate, daysFrom, missedDays, monthRange, shiftMonth } from '../game/calendar';
import ArchiveCalendar, { openBoard, type CalendarFilter } from '../components/ArchiveCalendar';
import StatTile from '../components/StatTile';
import { useTodayBoard } from '../hooks/useTodayBoard';

const FILTERS: { value: CalendarFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
  { value: 'missed', label: 'Missed' },
];

// "2026-11" → "November 2026"
function monthTitle(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function ArchiveScreen() {
  const { token, user, logout } = useAuth();
  const { today: loadedToday, error: todayError, retry: retryToday } = useTodayBoard();
  const today = loadedToday?.date ?? '';
  const thisMonth = today.slice(0, 7);
  const launchMonth = loadedToday?.launchDate.slice(0, 7) ?? '';

  const [month, setMonth] = useState('');
  const [filter, setFilter] = useState<CalendarFilter>('all');
  const [data, setData] = useState<{ attempts: Attempt[]; stats: ArchiveStats } | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const activeMonth = month || thisMonth || '1970-01';
  const range = monthRange(activeMonth);

  useEffect(() => {
    if (loadedToday) setMonth((current) => current || loadedToday.date.slice(0, 7));
  }, [loadedToday]);

  // Load your games every time this screen comes into view, so a board you
  // just played from here shows up when you come back
  useFocusEffect(
    useCallback(() => {
      if (!token || !loadedToday) return;
      void reload;
      let active = true;
      setData(null);
      getMyAttempts(token, { limit: 100, from: range.first, to: range.last })
        .then((result) => {
          if (!active) return;
          setError('');
          setData(result);
        })
        .catch((requestError: unknown) => {
          if (!active) return;
          if (requestError instanceof ApiError && requestError.status === 401) {
            logout();
            return;
          }
          setError(requestError instanceof Error ? requestError.message : 'Could not load your archive.');
        });
      return () => {
        active = false;
      };
    }, [token, loadedToday, range.first, range.last, reload, logout]),
  );

  const days = useMemo(
    () => data && loadedToday
      ? daysFrom(
        range.first,
        range.length,
        attemptsByDate(data.attempts),
        today,
        firstPlayableDay(loadedToday.launchDate, user?.createdAt),
      )
      : [],
    [data, loadedToday, range.first, range.length, today, user?.createdAt],
  );
  const missed = missedDays(days);
  const monthStats = useMemo(() => {
    const played = days.filter((day) => day.attempt).length;
    const won = days.filter((day) => day.status === 'won');
    const best = won.reduce((top, day) => Math.max(top, day.attempt?.efficiency ?? 0), 0);
    return { played, won: won.length, best };
  }, [days]);
  const longest = data?.stats.longestStreak;

  function retry() {
    setError('');
    setReload((count) => count + 1);
    if (todayError) retryToday();
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <View style={styles.headingRow}>
          <View>
            <Text style={styles.eyebrow}>PAST PUZZLES</Text>
            <Text style={styles.title}>Board archive</Text>
          </View>
          <Link href="/random" asChild>
            <Pressable style={styles.randomButton}>
              <Ionicons name="shuffle-outline" size={16} color={colors.text} />
              <Text style={styles.randomButtonText}>Random</Text>
            </Pressable>
          </Link>
        </View>

        {!user ? (
          <View style={styles.signInCard}>
            <Text style={styles.muted}>Sign in to see your calendar, catch up on missed days and replay past boards.</Text>
            <Link href="/sign-in" style={styles.linkStrong}>Sign in</Link>
          </View>
        ) : !loadedToday ? (
          <View style={styles.signInCard}>
            <Text style={todayError ? styles.errorText : styles.muted}>
              {todayError || 'Loading the board calendar…'}
            </Text>
            {todayError ? (
              <Pressable onPress={retryToday} hitSlop={8}>
                <Text style={styles.linkStrong}>Try again</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {missed.length > 0 ? (
              <View style={styles.missedBanner}>
                <Text style={styles.missedTitle}>
                  Hey, you missed {missed.length} {missed.length === 1 ? 'day' : 'days'} in {monthTitle(activeMonth).split(' ')[0]}
                </Text>
                <Text style={styles.missedCopy}>
                  They’re still here. Catch up whenever you like (catch-ups don’t count toward your streak).
                </Text>
                <View style={styles.missedActions}>
                  {missed.slice(0, 4).map((day) => (
                    <Pressable key={day.date} style={styles.missedButton} onPress={() => openBoard(day.date)}>
                      <Text style={styles.missedButtonText}>Play {formatDate(day.date, 'short')}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            <View style={styles.statGrid}>
              <StatTile label="Played this month" value={data ? monthStats.played : '–'} />
              <StatTile label="Won" value={data ? monthStats.won : '–'} />
              <StatTile label="Missed" value={data ? missed.length : '–'} />
              <StatTile label="Best efficiency" value={data && monthStats.won ? `${monthStats.best}%` : '–'} />
              <StatTile
                label="Longest streak"
                value={longest === undefined ? '–' : `${longest} ${longest === 1 ? 'day' : 'days'}`}
              />
            </View>

            <View style={styles.card}>
              <View style={styles.monthNav}>
                <Pressable
                  onPress={() => setMonth(shiftMonth(activeMonth, -1))}
                  disabled={activeMonth <= launchMonth}
                  hitSlop={8}
                  style={activeMonth <= launchMonth ? styles.navOff : null}
                >
                  <Ionicons name="chevron-back" size={20} color={colors.text} />
                </Pressable>
                <Text style={styles.monthTitle}>{monthTitle(activeMonth)}</Text>
                <Pressable
                  onPress={() => setMonth(shiftMonth(activeMonth, 1))}
                  disabled={activeMonth >= thisMonth}
                  hitSlop={8}
                  style={activeMonth >= thisMonth ? styles.navOff : null}
                >
                  <Ionicons name="chevron-forward" size={20} color={colors.text} />
                </Pressable>
              </View>

              <View style={styles.segmented}>
                {FILTERS.map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() => setFilter(option.value)}
                    style={[styles.segment, filter === option.value && styles.segmentOn]}
                  >
                    <Text style={[styles.segmentText, filter === option.value && styles.segmentTextOn]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {error || todayError ? (
                <View style={styles.errorRow}>
                  <Text style={styles.errorText}>{error || todayError}</Text>
                  <Pressable onPress={retry} hitSlop={8}>
                    <Text style={styles.linkStrong}>Try again</Text>
                  </Pressable>
                </View>
              ) : !data ? (
                <Text style={styles.muted}>Loading your games…</Text>
              ) : (
                <ArchiveCalendar days={days} offset={range.offset} filter={filter} />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 8 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.brandText },
  headingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 16,
    marginBottom: 20,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: colors.brand },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -1, color: colors.text },
  randomButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  randomButtonText: { fontSize: 13, fontWeight: '700', color: colors.text },
  signInCard: {
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
    alignItems: 'center',
    gap: 10,
  },
  missedBanner: {
    gap: 8,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.dangerText,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
  },
  missedTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  missedCopy: { fontSize: 12, lineHeight: 18, color: colors.textSoft },
  missedActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  missedButton: {
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    backgroundColor: colors.surface,
  },
  missedButtonText: { fontSize: 13, fontWeight: '700', color: colors.text },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  card: {
    marginTop: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  monthNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.4, color: colors.text },
  navOff: { opacity: 0.25 },
  segmented: {
    flexDirection: 'row',
    padding: 3,
    marginTop: 12,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  segmentTextOn: { color: colors.text, fontWeight: '700' },
  muted: { marginTop: 12, fontSize: 14, color: colors.textSoft, textAlign: 'center' },
  linkStrong: { fontSize: 14, fontWeight: '700', color: colors.brandText, padding: 4 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  errorText: { flex: 1, fontSize: 13, color: colors.error },
});
