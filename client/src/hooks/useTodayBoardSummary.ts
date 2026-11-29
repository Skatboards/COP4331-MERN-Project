import { useMemo } from 'react';
import { boardDifficulty } from '../game/difficulty.ts';
import { useBoardStats } from './useBoardStats';
import { useTodayBoard } from './useTodayBoard';

// Shared data for the signed-in and signed-out summaries of today's board.
export function useTodayBoardSummary() {
  const boardState = useTodayBoard();
  const details = useMemo(
    () => boardState.today ? boardDifficulty(boardState.today.board) : null,
    [boardState.today],
  );
  const stats = useBoardStats(boardState.today?.seed ?? null);
  return { ...boardState, details, stats };
}
