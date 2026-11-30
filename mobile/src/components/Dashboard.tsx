import { useCallback, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '../constants/sweeple';
import { useAuth } from '../auth/AuthProvider';
import { getMyAttempts } from '../api/users';
import { ApiError } from '../api/client';
import type { ArchiveStats, Attempt } from '../api/types';
import { formatDate, addDays } from '../game/dates';
import { lastSevenDays } from '../game/week';
import StatTile from './StatTile';
import { getBoard } from '../api/boards';
import { boardDifficulty } from '../game/difficulty';
import BoardPreview from './BoardPreview';
import DifficultyBadge from './DifficultyBadge';
import WeekStrip from './WeekStrip';
import Leaderboard from './Leaderboard';
import { useTodayBoard } from '../hooks/useTodayBoard';

// Home screen for signed-in players (the website's DashboardPage)
export default function Dashboard() {
  const { token, user, logout, refreshUser } = useAuth();
  const { today: loadedToday, error: boardError, retry: retryBoard, refresh: refreshBoard } = useTodayBoard();
  const today = loadedToday?.date;
  const seed = loadedToday?.seed ?? null;
  const details = useMemo(() => loadedToday ? boardDifficulty(loadedToday.board) : null, [loadedToday]);
  const [data, setData] = useState<{ attempts: Attempt[]; stats: ArchiveStats } | null>(null);
  const [error, setError] = useState('');
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [solvedBy, setSolvedBy] = useState<number | null>(null);
  const [reload, setReload] = useState(0);
  const focusedOnce = useRef(false);

  // Refresh account stats and board summaries whenever the dashboard regains focus.
  useFocusEffect(useCallback(() => {
    void reload;
    if (focusedOnce.current) refreshBoard();
    else focusedOnce.current = true;
    if (!token) return;
    let active = true;
    setError('');
    void refreshUser();
    getMyAttempts(token, { limit: 20 })
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        if (requestError instanceof ApiError && requestError.status === 401) {
          logout();
          return;
        }
        setError(requestError instanceof Error ? requestError.message : 'Could not load your stats.');
      });
    if (seed) {
      getBoard(seed)
        .then(({ board }) => {
          if (active) setSolvedBy(board.totalCompletions);
        })
        .catch((requestError: unknown) => {
          if (!active) return;
          if (requestError instanceof ApiError && requestError.status === 404) {
            setSolvedBy(0);
          } else {
            setSolvedBy(null);
            setError(requestError instanceof Error ? requestError.message : 'Could not load today’s board summary.');
          }
        });
    }
    return () => {
      active = false;
    };
  }, [token, logout, refreshUser, refreshBoard, seed, reload]));

  function retrySummary() {
    setError('');
    setReload((value) => value + 1);
    if (boardError) retryBoard();
  }

  const week = useMemo(
    () => loadedToday
      ? lastSevenDays(data?.attempts ?? [], loadedToday.date, loadedToday.launchDate, user?.createdAt)
      : [],
    [data, loadedToday, user?.createdAt],
  );
  const todayGame = week[week.length - 1];
  const playedToday = todayGame?.status === 'won' || todayGame?.status === 'lost';

  // The most recent day you missed this week, if any
  const nudge = data ? week.filter((day) => day.status === 'missed').pop() : undefined;
  const stats = data?.stats;
  const streak = stats?.currentStreak;
  // Empty until the server sends streaks
  const streakLine = streak === undefined || !todayGame ? ''
    : streak === 0
      ? playedToday ? 'Win tomorrow’s board to start a streak.' : 'Clear today’s board to start a streak.'
      : todayGame.status === 'won' ? `${streak}-day streak. See you tomorrow!`
        : `${streak}-day streak. Clear today’s board to make it ${streak + 1}.`;
  const playLabel = playedToday ? 'See your board'
  : todayGame?.status === 'progress' ? 'Resume today’s puzzle'
    : 'Play today’s puzzle';
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.wordmark}>
            sweeple<Text style={{ color: colors.brand }}>.</Text>
          </Text>
          <View style={styles.navRow}>
            <Link href="/archive" style={styles.navLink}>Archive</Link>
            <Link href="/random" style={styles.navLink}>Random</Link>
            <Link href="/settings" style={styles.navLink}>Settings</Link>
          </View>
        </View>

        {/* Welcome, streak and highlights */}
        <Text style={styles.eyebrow}>
          {today ? formatDate(today, 'weekdayLong').toUpperCase() : 'TODAY'}
        </Text>
        <Text style={styles.welcome}>Welcome back, {user?.firstName || user?.username}</Text>
        {streakLine ? (
          <View style={styles.streakRow}>
            <Ionicons name="flame" size={16} color={colors.flame} />
            <Text style={styles.streakText}>{streakLine}</Text>
          </View>
        ) : null}

        <View style={styles.statGrid}>
          <StatTile label="Best efficiency" value={stats?.bestEfficiency ? `${stats.bestEfficiency}%` : '–'} />
          <StatTile
            label="Efficiency rank"
            value={stats?.efficiencyRank ? `#${stats.efficiencyRank}` : '–'}
            hint={stats?.efficiencyRank ? `of ${stats.playersRanked}` : 'Win a board to rank'}
          />
          <StatTile label="Boards won" value={stats?.gamesWon ?? '–'} />
          <StatTile label="Win rate" value={stats ? `${stats.winRate}%` : '–'} />
        </View>
        {error ? (
          <View style={styles.errorRow}>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={retrySummary}><Text style={styles.textLink}>Try again</Text></Pressable>
          </View>
        ) : null}
        {/* Today's board */}
        <View style={styles.todayCard}>
        {loadedToday ? (
          <Link href="/play" asChild>
              <Pressable style={styles.previewLink}>
              <BoardPreview board={loadedToday.board} />
              </Pressable>
          </Link>
        ) : null}
        <Text style={styles.cardEyebrow}>DAILY PUZZLE</Text>
        <Text style={styles.cardTitle}>Today’s board</Text>
        {details ? <DifficultyBadge difficulty={details.difficulty} minClicks={details.minClicks} /> : null}
        {boardError ? (
          <View style={styles.boardError}>
            <Text style={styles.error}>{boardError}</Text>
            <Pressable onPress={retryBoard}><Text style={styles.textLink}>Try again</Text></Pressable>
          </View>
        ) : null}
        <Text style={styles.solvedBy}>
            Solved by{' '}
            <Text style={styles.solvedByCount}>{solvedBy === null ? '–' : solvedBy.toLocaleString('en-US')}</Text>
            {' '}{solvedBy === 1 ? 'player' : 'players'} today.
        </Text>
        {playedToday && todayGame?.attempt ? (
            <Text style={styles.todayResult}>
            {todayGame.status === 'won'
                ? `You won in ${todayGame.attempt.clicks} clicks · ${todayGame.attempt.efficiency}% efficiency`
                : `You cleared ${todayGame.attempt.completionPercentage}% before a mine.`}
            </Text>
        ) : null}
        <Link href="/play" asChild>
            <Pressable style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{playLabel} →</Text>
            </Pressable>
        </Link>
        </View>
        {/* This week */}
            <View style={styles.card}>
            <View style={styles.cardHeading}>
                <Text style={styles.sectionTitle}>This week</Text>
                <Link href="/archive" style={styles.textLink}>Full archive →</Link>
            </View>
            {data ? <WeekStrip days={week} /> : <Text style={styles.muted}>Loading…</Text>}
            {nudge && dismissed !== nudge.date ? (
                <View style={styles.nudge}>
                <Text style={styles.nudgeText}>
                    Hey, you missed {today && nudge.date === addDays(today, -1) ? 'yesterday' : formatDate(nudge.date, 'weekdayLong').split(',')[0]}.
                    Catch up from the archive to keep it complete.
                </Text>
                <View style={styles.nudgeActions}>
                    <Link href="/archive" style={styles.textLink}>Open archive</Link>
                    <Pressable onPress={() => setDismissed(nudge.date)} hitSlop={8}>
                    <Text style={styles.notNow}>Not now</Text>
                    </Pressable>
                </View>
                </View>
            ) : null}
            </View>
            {/* Your stats */}
                <View style={styles.card}>
                <Text style={styles.sectionTitle}>Your stats</Text>
                {[
                    { label: 'Games played', value: stats ? String(stats.gamesPlayed) : '–' },
                    { label: 'Games won', value: stats ? String(stats.gamesWon) : '–' },
                    { label: 'Average efficiency', value: stats ? `${stats.averageEfficiency.toFixed(1)}%` : '–' },
                    {
                    label: 'Longest streak',
                    value: stats?.longestStreak === undefined ? '–'
                        : `${stats.longestStreak} ${stats.longestStreak === 1 ? 'day' : 'days'}`,
                    },
                    { label: 'Total clicks', value: stats ? stats.totalClicks.toLocaleString('en-US') : '–' },
                ].map((item) => (
                    <View key={item.label} style={styles.statRow}>
                    <Text style={styles.statLabel}>{item.label}</Text>
                    <Text style={styles.statValue}>{item.value}</Text>
                    </View>
                ))}
                </View>

                <Leaderboard title="Leaderboard" tabs reloadKey={reload} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { paddingHorizontal: 24, paddingBottom: 40 },
  header: { alignItems: 'center', marginTop: 24, marginBottom: 16 },
  wordmark: { fontSize: 36, fontWeight: '800', letterSpacing: -1.8, color: colors.text },
  navRow: { flexDirection: 'row', gap: 24, marginTop: 4 },
  navLink: { padding: 8, fontSize: 14, fontWeight: '700', color: colors.text },

  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.35, color: colors.muted },
  welcome: { marginTop: 6, fontSize: 26, lineHeight: 30, fontWeight: '800', letterSpacing: -1, color: colors.text },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  streakText: { flex: 1, fontSize: 13, color: colors.textSoft },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  error: { marginTop: 12, fontSize: 13, color: colors.error },
    todayCard: {
        gap: 10,
        marginTop: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 18,
        backgroundColor: colors.surface,
  },
  previewLink: { alignSelf: 'stretch', alignItems: 'center', marginBottom: 6 },
  cardEyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.35, color: colors.muted },
  cardTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.8, color: colors.text },
  solvedBy: { fontSize: 12, color: colors.textSoft },
  solvedByCount: { fontSize: 14, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  todayResult: { fontSize: 12, fontWeight: '600', color: colors.brandText },
  primaryButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  primaryButtonText: { fontSize: 14, fontWeight: '700', color: colors.onPrimary },
    card: {
    marginTop: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  cardHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.4, color: colors.text },
  textLink: { fontSize: 13, fontWeight: '700', color: colors.brandText },
  muted: { marginTop: 12, fontSize: 13, color: colors.muted },

  nudge: {
    gap: 10,
    marginTop: 14,
    padding: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.dangerText,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
  },
  nudgeText: { fontSize: 12, lineHeight: 18, color: colors.text },
  nudgeActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  notNow: { fontSize: 13, fontWeight: '600', color: colors.muted },
    statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  statLabel: { fontSize: 13, color: colors.textSoft },
  statValue: { fontSize: 13, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  boardError: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
