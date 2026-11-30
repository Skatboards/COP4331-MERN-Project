import { useCallback, useEffect, useState } from 'react';
import { getTodayBoard, type TodayBoard } from '../api/boards';

export function useTodayBoard() {
  const [today, setToday] = useState<TodayBoard | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    getTodayBoard()
      .then((loaded) => {
        if (!active) return;
        setToday(loaded);
        setError('');
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setError(requestError instanceof Error ? requestError.message : "Could not load today's board.");
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const retry = useCallback(() => {
    setToday(null);
    setError('');
    setReload((value) => value + 1);
  }, []);

  const refresh = useCallback(() => {
    setReload((value) => value + 1);
  }, []);

  return { today, error, retry, refresh };
}
