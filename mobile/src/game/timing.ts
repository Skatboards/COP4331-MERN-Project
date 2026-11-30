import type { GameState } from './state';

export const MAX_GAME_TIME_MS = 24 * 60 * 60 * 1000;

export function elapsedAt(
  savedElapsedMs: number | undefined,
  runStartedAt: number | null,
  now: number,
): number {
  const runningElapsed = runStartedAt === null ? 0 : Math.max(0, now - runStartedAt);
  return Math.min(MAX_GAME_TIME_MS, Math.max(0, savedElapsedMs ?? 0) + runningElapsed);
}

export function captureElapsed(
  previous: GameState,
  next: GameState,
  runStartedAt: number | null,
  now: number,
): { game: GameState; runStartedAt: number | null } {
  const elapsedMs = previous.clicks > 0
    ? elapsedAt(next.elapsedMs, runStartedAt, now)
    : Math.max(0, next.elapsedMs ?? 0);
  const game = next.clicks > 0 ? { ...next, elapsedMs: Math.round(elapsedMs) } : next;
  return {
    game,
    runStartedAt: game.status === 'playing' && game.clicks > 0 ? now : null,
  };
}
