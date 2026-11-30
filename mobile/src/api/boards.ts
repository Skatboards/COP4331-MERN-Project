import { apiRequest } from './client';
import type { Board as GameBoard } from '../game/minesweeper';
import type {
  Board,
  BoardAttempt,
  BoardLayout,
  FinishedGame,
} from './types';
import type { GameState } from '../game/state';
import { getRuntimeConfig } from './config';
import { readAttemptSubmissionResponse, readBoardLayout, readProgressResponse } from './contracts';

export function getBoards(limit = 10) {
  return apiRequest<{ boards: Board[] }>(`/boards?limit=${limit}`);
}

export function getBoard(seed: string) {
  return apiRequest<{ board: Board }>(`/boards/${encodeURIComponent(seed)}`);
}

export function getBoardAttempts(seed: string, limit = 10) {
  return apiRequest<{ seed: string; attempts: BoardAttempt[] }>(
    `/boards/${encodeURIComponent(seed)}/attempts?limit=${limit}`,
  );
}

export function submitAttempt(
  token: string,
  seed: string,
  result: FinishedGame,
) {
  return apiRequest<unknown>(
    `/boards/${encodeURIComponent(seed)}/attempts`,
    { method: 'POST', body: result, token },
  ).then(readAttemptSubmissionResponse);
}

export function getGameProgress(token: string, seed: string) {
  return apiRequest<unknown>(
    `/boards/${encodeURIComponent(seed)}/progress`, { token },
  ).then(readProgressResponse);
}

export type LoadedBoard = { seed: string; date: string; board: GameBoard };
export type TodayBoard = LoadedBoard & { launchDate: string; boardTimezone: string };

export function toLoadedBoard(layout: BoardLayout): LoadedBoard {
  const cellCount = layout.rows * layout.cols;
  const isMine = new Array<boolean>(cellCount).fill(false);
  for (const cell of layout.mines) {
    if (Number.isInteger(cell) && cell >= 0 && cell < cellCount) isMine[cell] = true;
  }
  return {
    seed: layout.seed,
    date: layout.date,
    board: {
      rows: layout.rows,
      cols: layout.cols,
      mineCount: layout.mineCount,
      isMine,
      adjacent: layout.adjacent,
      mineIndices: layout.mines,
      start: layout.start,
    },
  };
}

export async function getTodayBoard() {
  const [layoutResponse, config] = await Promise.all([
    apiRequest<unknown>('/boards/today'),
    getRuntimeConfig(),
  ]);
  return {
    ...toLoadedBoard(readBoardLayout(layoutResponse)),
    launchDate: config.launchDate,
    boardTimezone: config.boardTimezone,
  } satisfies TodayBoard;
}

export async function getBoardLayout(seed: string) {
  const response = await apiRequest<unknown>(`/boards/${encodeURIComponent(seed)}/layout`);
  return toLoadedBoard(readBoardLayout(response));
}

export function saveGameProgress(token: string, seed: string, game: GameState, completionPercentage: number) {
  return apiRequest<{ saved: boolean }>(
    `/boards/${encodeURIComponent(seed)}/progress`, { method: 'POST', body: { game, completionPercentage }, token },
  );
}
