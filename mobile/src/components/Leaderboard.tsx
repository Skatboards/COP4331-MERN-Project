import { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Link } from 'expo-router';
import { colors } from '../constants/sweeple';
import { useAuth } from '../auth/AuthProvider';
import { getBoardAttempts } from '../api/boards';
import { getLeaderboard } from '../api/users';
import { ApiError } from '../api/client';
import type { BoardAttempt, Player } from '../api/types';

type Sort = 'boardsCompleted' | 'efficiency';

type Props = {
  // One board's best games. Leave it out for the all-time player leaderboard.
  seed?: string;
  title?: string;
  // All-time leaderboard only: Boards / Efficiency tabs
  tabs?: boolean;
  limit?: number;
  // Change this number to fetch again (e.g. after your own game is recorded)
  reloadKey?: number;
};

// One line of the list, whichever kind of leaderboard it is
type Row = { key: string; name: string; value: string; detail?: string; mine: boolean };
type LeaderboardResult = { requestKey: string; rows: Row[]; error: string };

const TABS: { sort: Sort; label: string }[] = [
  { sort: 'boardsCompleted', label: 'Boards' },
  { sort: 'efficiency', label: 'Efficiency' },
];

function playerRows(players: Player[], sort: Sort, me?: string): Row[] {
  return players.map((player) => ({
    key: player._id,
    name: player.username,
    value: sort === 'efficiency'
      ? `${player.efficiency.toFixed(1)}%`
      : `${player.boardsCompleted} ${player.boardsCompleted === 1 ? 'board' : 'boards'}`,
    mine: player.username === me,
  }));
}

function attemptRows(attempts: BoardAttempt[], me?: string): Row[] {
  return attempts.map((attempt, index) => ({
    key: `${attempt.username ?? 'deleted'}-${index}`,
    name: attempt.username ?? 'Deleted player',
    value: attempt.status === 'won' ? `${attempt.clicks} clicks` : 'Not solved',
    detail: attempt.status === 'won' ? `${Math.round(attempt.efficiency)}%` : '–',
    mine: attempt.username === me,
  }));
}

export default function Leaderboard({ seed, title, tabs = false, limit = 10, reloadKey = 0 }: Props) {
  const { user } = useAuth();
  const me = user?.username;
  const [sort, setSort] = useState<Sort>('boardsCompleted');
  const [retries, setRetries] = useState(0);
  const requestKey = [seed ?? 'all', sort, limit, me ?? 'anonymous', retries, reloadKey].join(':');
  const [result, setResult] = useState<LeaderboardResult | null>(null);

  useEffect(() => {
    let active = true;
    const request = seed
      ? getBoardAttempts(seed, limit).then(({ attempts }) => attemptRows(attempts, me))
      : getLeaderboard(sort, limit).then(({ users }) => playerRows(users, sort, me));
    request
      .then((next) => {
        if (active) setResult({ requestKey, rows: next, error: '' });
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        // The server says 404 for a board nobody has finished yet
        if (seed && requestError instanceof ApiError && requestError.status === 404) {
          setResult({ requestKey, rows: [], error: '' });
        } else {
          setResult({
            requestKey,
            rows: [],
            error: requestError instanceof Error ? requestError.message : 'Could not load the leaderboard.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [seed, sort, limit, me, requestKey]);

  function retry() {
    setRetries((count) => count + 1);
  }

  function pickTab(next: Sort) {
    if (next === sort) return;
    setSort(next);
  }

  const currentResult = result?.requestKey === requestKey ? result : null;
  const loading = currentResult === null;
  const rows = currentResult?.rows ?? [];
  const error = currentResult?.error ?? '';
  const heading = title ?? (seed ? 'Leaderboard for this board' : 'Player leaderboard');

  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text style={styles.title}>{heading}</Text>
        <Text style={styles.columns}>{seed ? 'clicks · efficiency' : '✦'}</Text>
      </View>

      {tabs && !seed ? (
        <View style={styles.segmented}>
          {TABS.map((tab) => (
            <Pressable
              key={tab.sort}
              onPress={() => pickTab(tab.sort)}
              style={[styles.segment, sort === tab.sort && styles.segmentOn]}
            >
              <Text style={[styles.segmentText, sort === tab.sort && styles.segmentTextOn]}>{tab.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.brand} style={styles.spinner} />
      ) : error ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={retry} hitSlop={8}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : rows.length === 0 ? (
        <Text style={styles.empty}>
          {seed ? 'Nobody has finished this board yet.' : 'No leaderboard results yet.'}
        </Text>
      ) : (
        rows.map((row, index) => (
          <View key={row.key} style={[styles.row, row.mine && styles.rowMine]}>
            <Text style={[styles.rank, index < 3 && styles.rankTop]}>{String(index + 1).padStart(2, '0')}</Text>
            <Text style={[styles.name, row.mine && styles.nameMine]} numberOfLines={1}>
              {row.name}{row.mine ? ' (you)' : ''}
            </Text>
            <Text style={styles.value}>{row.value}</Text>
            {seed ? <Text style={styles.detail}>{row.detail}</Text> : null}
          </View>
        ))
      )}

      {user ? null : (
        <Text style={styles.signInNote}>
          <Link href="/sign-in" style={styles.signInLink}>Sign in</Link> to see your own rank.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  title: { fontSize: 17, fontWeight: '800', letterSpacing: -0.4, color: colors.text },
  columns: { fontSize: 11, color: colors.muted },
  segmented: {
    flexDirection: 'row',
    padding: 3,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segment: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  segmentTextOn: { color: colors.text, fontWeight: '700' },
  spinner: { paddingVertical: 16 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  errorText: { flex: 1, fontSize: 13, color: colors.error },
  retry: { fontSize: 13, fontWeight: '700', color: colors.brandText },
  empty: { paddingVertical: 12, fontSize: 13, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  rowMine: { backgroundColor: colors.surfaceTint },
  rank: { width: 22, fontSize: 12, fontWeight: '800', color: colors.muted, fontVariant: ['tabular-nums'] },
  rankTop: { color: colors.brand },
  name: { flex: 1, fontSize: 14, color: colors.text },
  nameMine: { fontWeight: '700' },
  value: { fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  detail: { minWidth: 40, textAlign: 'right', fontSize: 12, color: colors.textSoft, fontVariant: ['tabular-nums'] },
  signInNote: { marginTop: 12, fontSize: 12, color: colors.muted },
  signInLink: { fontWeight: '700', color: colors.brandText },
});
