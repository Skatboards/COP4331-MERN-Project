import type { ArchiveStats, Attempt, Board, BoardLayout, CurrentUser } from '../src/api/types';

export const currentUserFixture: CurrentUser = {
  id: '507f1f77bcf86cd799439011',
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada',
  email: 'ada@example.com',
  emailVerified: true,
  role: 'user',
  providers: ['github'],
  totalClicks: 42,
  boardsCompleted: 3,
  efficiency: 91.5,
  createdAt: '2026-10-15T12:00:00.000Z',
};

export const boardLayoutFixture: BoardLayout = {
  seed: 'daily-2026-11-30',
  date: '2026-11-30',
  rows: 2,
  cols: 2,
  mineCount: 1,
  mines: [3],
  adjacent: [1, 1, 1, 0],
  start: 0,
};

export const attemptFixture: Attempt = {
  id: '507f1f77bcf86cd799439012',
  seed: boardLayoutFixture.seed,
  clicks: 6,
  completed: true,
  efficiency: 100,
  completionPercentage: 100,
  status: 'won',
  completedAt: '2026-11-30T12:05:00.000Z',
  timeMs: 65_000,
  onTime: true,
  mode: 'daily',
};

export const boardFixture: Board = {
  _id: '507f1f77bcf86cd799439013',
  seed: boardLayoutFixture.seed,
  totalAttempts: 1,
  totalCompletions: 1,
  globalCompletionPercentage: 100,
  averageClicks: 6,
  averageEfficiency: 100,
  createdAt: '2026-11-30T12:05:00.000Z',
};

export const archiveStatsFixture: ArchiveStats = {
  gamesPlayed: 1,
  gamesWon: 1,
  winRate: 100,
  averageEfficiency: 100,
  totalClicks: 6,
  bestEfficiency: 100,
  currentStreak: 1,
  longestStreak: 1,
  efficiencyRank: 1,
  playersRanked: 1,
};
