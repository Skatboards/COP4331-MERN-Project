import { useEffect } from 'react';
import { Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '../constants/sweeple';
import { useAuth } from '../auth/AuthProvider';
import { getMyAttempts } from '../api/users';
import { randomPastDate, seedDate } from '../game/dates';

// /random: picks a past day you haven't finished, then opens it in the play screen
export default function RandomScreen() {
  const { token, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    let active = true;

    function open(played: string[]) {
      if (!active) return;
      const date = randomPastDate(played);
      // No past days yet (launch day): fall back to today's board
      router.replace(date ? { pathname: '/play', params: { seed: `daily-${date}` } } : '/play');
    }

    if (!token) {
      open([]);
    } else {
      getMyAttempts(token, 100)
        .then(({ attempts }) => open(
          attempts
            .filter((attempt) => attempt.status !== 'in_progress')
            .map((attempt) => seedDate(attempt.seed))
            .filter((date): date is string => date !== null),
        ))
        .catch(() => open([]));
    }

    return () => {
      active = false;
    };
  }, [token, loading]);

  return (
    <SafeAreaView style={styles.screen}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.text}>Picking a board…</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.page },
  text: { fontSize: 14, color: colors.muted },
});