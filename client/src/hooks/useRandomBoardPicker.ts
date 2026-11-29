import { useCallback, useEffect, useState } from 'react';
import { getMyAttempts } from '../api/users';
import type { Attempt } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { randomPastDate, seedDate } from '../game/dates.ts';

const NO_BOARD = 'No unfinished past boards are available.';

function completedDates(attempts: Attempt[]): string[] {
  return attempts
    .filter((attempt) => attempt.status !== 'in_progress')
    .map((attempt) => attempt.seed && seedDate(attempt.seed))
    .filter((date): date is string => Boolean(date));
}

type PickerState = {
  date: string | null;
  completed: string[];
  error: string;
  loading: boolean;
};

// Selects only unfinished past boards for every random-board entry point.
export function useRandomBoardPicker() {
  const { token, loading: authLoading } = useAuth();
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<PickerState>({
    date: null,
    completed: [],
    error: '',
    loading: true,
  });

  useEffect(() => {
    if (authLoading) return;
    let active = true;

    const select = (attempts: Attempt[]) => {
      if (!active) return;
      const completed = completedDates(attempts);
      const date = randomPastDate(completed);
      setState({ date, completed, error: date ? '' : NO_BOARD, loading: false });
    };

    if (!token) {
      Promise.resolve().then(() => select([]));
    } else {
      getMyAttempts(token, { limit: 100 })
        .then(({ attempts }) => select(attempts))
        .catch(() => {
          if (active) {
            setState({
              date: null,
              completed: [],
              error: 'Could not check which boards you have completed.',
              loading: false,
            });
          }
        });
    }
    return () => { active = false; };
  }, [authLoading, token, reload]);

  const pickAnother = useCallback(() => {
    setState((current) => {
      if (!current.date) return current;
      const date = randomPastDate([...current.completed, current.date]);
      return date
        ? { ...current, date, error: '' }
        : { ...current, error: 'No other unfinished past boards are available.' };
    });
  }, []);

  const retry = useCallback(() => {
    setState((current) => ({ ...current, date: null, error: '', loading: true }));
    setReload((value) => value + 1);
  }, []);

  return {
    date: state.date,
    error: state.error,
    loading: authLoading || state.loading,
    pickAnother,
    retry,
  };
}
