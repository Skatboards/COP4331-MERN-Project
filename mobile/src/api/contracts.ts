import { ApiError } from './client';
import type { GameState } from '../game/state';
import type {
  ArchiveStats,
  Attempt,
  Board,
  BoardLayout,
  CurrentUser,
  FinalState,
  PlayedGame,
  RuntimeConfig,
} from './types';

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

function validTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function readRuntimeConfig(value: unknown): RuntimeConfig {
  const candidate = record(value);
  if (!candidate || !validDate(candidate.launchDate) || !validTimezone(candidate.boardTimezone)) {
    throw new ApiError(
      'The server returned invalid public configuration.',
      200,
      'INVALID_RUNTIME_CONFIG',
    );
  }
  return {
    launchDate: candidate.launchDate,
    boardTimezone: candidate.boardTimezone,
  };
}

function integer(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
}

function finiteNumber(value: unknown, min = -Infinity, max = Infinity): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function contractError(message: string, code: string): never {
  throw new ApiError(message, 200, code);
}

function string(value: unknown): value is string {
  return typeof value === 'string';
}

function cellList(value: unknown): value is number[] {
  return Array.isArray(value) && value.length <= 4096 &&
    value.every((cell) => integer(cell, 0, 4095));
}

export function readBoardLayout(value: unknown): BoardLayout {
  const layout = record(value);
  if (!layout || typeof layout.seed !== 'string' || !layout.seed || !validDate(layout.date) ||
      !integer(layout.rows, 1, 64) || !integer(layout.cols, 1, 64)) {
    throw new ApiError('The server returned an invalid board layout.', 200, 'INVALID_BOARD_LAYOUT');
  }

  const cellCount = layout.rows * layout.cols;
  const mines = layout.mines;
  const adjacent = layout.adjacent;
  if (!integer(layout.mineCount, 0, cellCount) || !Array.isArray(mines) ||
      mines.length !== layout.mineCount || new Set(mines).size !== mines.length ||
      !mines.every((cell) => integer(cell, 0, cellCount - 1)) || !Array.isArray(adjacent) ||
      adjacent.length !== cellCount || !adjacent.every((count) => integer(count, 0, 8)) ||
      !integer(layout.start, 0, cellCount - 1) || mines.includes(layout.start)) {
    throw new ApiError('The server returned an invalid board layout.', 200, 'INVALID_BOARD_LAYOUT');
  }

  return {
    seed: layout.seed,
    date: layout.date,
    rows: layout.rows,
    cols: layout.cols,
    mineCount: layout.mineCount,
    mines,
    adjacent,
    start: layout.start,
  };
}

function readCurrentUser(value: unknown): CurrentUser {
  const user = record(value);
  const roles = ['user', 'admin', 'siteadmin'];
  const providers = ['github', 'google'];
  if (!user || !string(user.id) || !string(user.firstName) || !string(user.lastName) ||
      !string(user.username) || !string(user.email) || typeof user.emailVerified !== 'boolean' ||
      !roles.includes(String(user.role)) || !Array.isArray(user.providers) ||
      !user.providers.every((provider) => providers.includes(String(provider))) ||
      !integer(user.totalClicks, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(user.boardsCompleted, 0, Number.MAX_SAFE_INTEGER) ||
      !finiteNumber(user.efficiency, 0, 100) ||
      !(user.createdAt === undefined || string(user.createdAt))) {
    contractError('The server returned an invalid user.', 'INVALID_USER');
  }
  return user as CurrentUser;
}

function readAttempt(value: unknown): Attempt {
  const attempt = record(value);
  const statuses = ['in_progress', 'won', 'lost'];
  const modes = ['daily', 'archive', 'random'];
  if (!attempt || !string(attempt.id) || !(attempt.seed === null || string(attempt.seed)) ||
      !integer(attempt.clicks, 0, Number.MAX_SAFE_INTEGER) || typeof attempt.completed !== 'boolean' ||
      !finiteNumber(attempt.efficiency, 0, 100) || !finiteNumber(attempt.completionPercentage, 0, 100) ||
      !statuses.includes(String(attempt.status)) ||
      !(attempt.completedAt === null || string(attempt.completedAt)) ||
      !(attempt.timeMs === null || integer(attempt.timeMs, 0, 86_400_000)) ||
      typeof attempt.onTime !== 'boolean' || !modes.includes(String(attempt.mode))) {
    contractError('The server returned an invalid attempt.', 'INVALID_ATTEMPT');
  }
  return attempt as Attempt;
}

function readBoard(value: unknown): Board {
  const board = record(value);
  if (!board || !(board._id === undefined || string(board._id)) || !string(board.seed) ||
      !integer(board.totalAttempts, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(board.totalCompletions, 0, Number.MAX_SAFE_INTEGER) ||
      !finiteNumber(board.globalCompletionPercentage, 0, 100) ||
      !finiteNumber(board.averageClicks, 0) || !finiteNumber(board.averageEfficiency, 0, 100) ||
      !(board.createdAt === null || string(board.createdAt))) {
    contractError('The server returned invalid board statistics.', 'INVALID_BOARD');
  }
  return board as Board;
}

function readFinalState(value: unknown): FinalState | null {
  if (value === null) return null;
  const state = record(value);
  if (!state || !cellList(state.revealed) || !cellList(state.flags) ||
      !(state.explodedAt === null || integer(state.explodedAt, 0, 4095))) {
    contractError('The server returned an invalid final game state.', 'INVALID_FINAL_STATE');
  }
  return state as FinalState;
}

function readGameState(value: unknown): GameState | null {
  if (value === null) return null;
  const game = record(value);
  if (!game || !string(game.seed) || !cellList(game.revealed) || !cellList(game.flags) ||
      !integer(game.clicks, 0, Number.MAX_SAFE_INTEGER) ||
      !['playing', 'won', 'lost'].includes(String(game.status)) ||
      !(game.explodedAt === null || integer(game.explodedAt, 0, 4095)) ||
      !(game.elapsedMs === undefined || finiteNumber(game.elapsedMs, 0, 86_400_000))) {
    contractError('The server returned invalid game progress.', 'INVALID_GAME_PROGRESS');
  }
  return game as unknown as GameState;
}

export function readLoginResponse(value: unknown): { token: string; user: CurrentUser } {
  const response = record(value);
  if (!response || !string(response.token)) {
    contractError('The server returned an invalid login response.', 'INVALID_LOGIN_RESPONSE');
  }
  return { token: response.token, user: readCurrentUser(response.user) };
}

export function readCurrentUserResponse(value: unknown): { user: CurrentUser } {
  const response = record(value);
  if (!response) contractError('The server returned an invalid user response.', 'INVALID_USER');
  return { user: readCurrentUser(response.user) };
}

export function readRegistrationResponse(value: unknown): { message: string; user: CurrentUser } {
  const response = record(value);
  if (!response || !string(response.message)) {
    contractError('The server returned an invalid registration response.', 'INVALID_REGISTRATION_RESPONSE');
  }
  return { message: response.message, user: readCurrentUser(response.user) };
}

export function readProgressResponse(value: unknown): { game: GameState | null; played: PlayedGame | null } {
  const response = record(value);
  if (!response) contractError('The server returned invalid game progress.', 'INVALID_GAME_PROGRESS');
  const game = readGameState(response.game);
  let played: PlayedGame | null = null;
  if (response.played !== null) {
    const result = record(response.played);
    if (!result || !['won', 'lost'].includes(String(result.status)) ||
        !integer(result.clicks, 0, Number.MAX_SAFE_INTEGER) || !finiteNumber(result.efficiency, 0, 100) ||
        !finiteNumber(result.completionPercentage, 0, 100) ||
        !(result.timeMs === null || integer(result.timeMs, 0, 86_400_000))) {
      contractError('The server returned invalid finished-game progress.', 'INVALID_GAME_PROGRESS');
    }
    played = { ...result, finalState: readFinalState(result.finalState) } as PlayedGame;
  }
  if (game && played) contractError('The server returned conflicting game progress.', 'INVALID_GAME_PROGRESS');
  return { game, played };
}

export function readArchiveResponse(value: unknown): { attempts: Attempt[]; stats: ArchiveStats } {
  const response = record(value);
  const stats = record(response?.stats);
  if (!response || !Array.isArray(response.attempts) || !stats ||
      !integer(stats.gamesPlayed, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(stats.gamesWon, 0, Number.MAX_SAFE_INTEGER) || !finiteNumber(stats.winRate, 0, 100) ||
      !finiteNumber(stats.averageEfficiency, 0, 100) ||
      !integer(stats.totalClicks, 0, Number.MAX_SAFE_INTEGER) ||
      !finiteNumber(stats.bestEfficiency, 0, 100) ||
      !integer(stats.currentStreak, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(stats.longestStreak, 0, Number.MAX_SAFE_INTEGER) ||
      !(stats.efficiencyRank === null || integer(stats.efficiencyRank, 1, Number.MAX_SAFE_INTEGER)) ||
      !integer(stats.playersRanked, 0, Number.MAX_SAFE_INTEGER)) {
    contractError('The server returned invalid archive data.', 'INVALID_ARCHIVE_RESPONSE');
  }
  return {
    attempts: response.attempts.map(readAttempt),
    stats: stats as ArchiveStats,
  };
}

export function readAttemptSubmissionResponse(value: unknown): { attempt: Attempt; board: Board } {
  const response = record(value);
  if (!response) contractError('The server returned an invalid attempt response.', 'INVALID_ATTEMPT');
  return { attempt: readAttempt(response.attempt), board: readBoard(response.board) };
}
