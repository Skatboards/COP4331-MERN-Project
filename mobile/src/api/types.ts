export type CurrentUser = {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  emailVerified: boolean;
  totalClicks: number;
  boardsCompleted: number;
  efficiency: number;
  createdAt?: string;
};



export type Player = {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  totalClicks: number;
  boardsCompleted: number;
  efficiency: number;
};

export type Board = {
  _id?: string;
  seed: string;
  totalAttempts: number;
  totalCompletions: number;
  globalCompletionPercentage: number;
  averageClicks: number;
  averageEfficiency: number;
  createdAt: string | null;
};

export type PlayMode = 'daily' | 'archive' | 'random';

export type FinalState = {
  revealed: number[];
  flags: number[];
  explodedAt: number | null;
};

export type Attempt = {
  id: string;
  seed: string | null;
  clicks: number;
  completed: boolean;
  efficiency: number;
  completionPercentage: number;
  status: 'in_progress' | 'won' | 'lost';
  completedAt: string | null;
  timeMs: number | null;
  onTime: boolean;
  mode: PlayMode;
};

export type PlayedGame = {
  status: 'won' | 'lost';
  clicks: number;
  efficiency: number;
  completionPercentage: number;
  timeMs: number | null;
  finalState: FinalState | null;
};

export type FinishedGame = {
  clicks: number;
  status: 'won' | 'lost';
  efficiency?: number;
  completionPercentage: number;
  timeMs?: number;
  mode?: PlayMode;
  finalState?: FinalState;
};

export type ArchiveStats = {
  gamesPlayed: number;
  gamesWon: number;
  winRate: number;
  averageEfficiency: number;
  totalClicks: number;
  bestEfficiency?: number;
  currentStreak?: number;
  longestStreak?: number;
  efficiencyRank?: number | null;
  playersRanked?: number;
};

export type BoardAttempt = Pick<Attempt, 'clicks' | 'completed' | 'efficiency' | 'status' | 'completedAt' | 'completionPercentage' | 'timeMs' | 'onTime'> & {
  username: string | null;
};
