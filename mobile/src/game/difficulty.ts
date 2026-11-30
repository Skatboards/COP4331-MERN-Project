import { optimalClicks, type Board } from './minesweeper';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

// Same cutoffs as the website, so both show the same label
export const MEDIUM_FROM = 58;
export const HARD_FROM = 68;

export function difficultyFor(minClicks: number): Difficulty {
  if (minClicks >= HARD_FROM) return 'Hard';
  if (minClicks >= MEDIUM_FROM) return 'Medium';
  return 'Easy';
}

export function boardDifficulty(board: Board) {
  const minClicks = optimalClicks(board);
  return { minClicks, difficulty: difficultyFor(minClicks) };
}