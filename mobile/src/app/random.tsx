import { useCallback, useState } from 'react';
import { Text, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { colors } from '../constants/sweeple';
import { useAuth } from '../auth/AuthProvider';
import { getMyAttempts } from '../api/users';
import { randomPastDate, seedDate } from '../game/dates';
import { getTodayBoard } from '../api/boards';

// /random: picks a past day you haven't finished, then opens it in the play screen
export default function RandomScreen() {
  const { token, loading } = useAuth();
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useFocusEffect(useCallback(() => {
    if (loading) return;
    void reload;
    let active = true;

    function open(played: string[], today: string, availableFrom: string) {
      if (!active) return;
      const date = randomPastDate(availableFrom, played, today);
      // No past days yet (launch day): fall back to today's board
      router.replace(date
        ? { pathname: '/play', params: { seed: `daily-${date}`, mode: 'random' } }
        : '/play');
    }

    const attemptsRequest = token
      ? getMyAttempts(token, { limit: 100 }).then(({ attempts }) => attempts)
      : Promise.resolve([]);

    Promise.all([getTodayBoard(), attemptsRequest])
      .then(([today, attempts]) => open(
        attempts
          .filter((attempt) => attempt.status !== 'in_progress')
          .map((attempt) => seedDate(attempt.seed))
          .filter((date): date is string => date !== null),
        today.date,
        today.launchDate,
      ))
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(requestError instanceof Error ? requestError.message : 'Could not pick a random board.');
      });

    return () => {
      active = false;
    };
  }, [token, loading, reload]));

  return (
    <SafeAreaView style={styles.screen}>
      <ActivityIndicator color={colors.brand} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {error ? (
        <Pressable onPress={() => { setError(''); setReload((value) => value + 1); }}>
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      ) : null}
      <Text style={styles.text}>Picking a board…</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.page },
  text: { fontSize: 14, color: colors.muted },
  error: { paddingHorizontal: 24, textAlign: 'center', fontSize: 14, color: colors.error },
  retry: { padding: 8, fontSize: 14, fontWeight: '700', color: colors.brandText },
});
