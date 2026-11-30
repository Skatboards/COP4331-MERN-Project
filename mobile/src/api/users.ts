import { apiRequest } from './client';
import type { Player } from './types';
import { readArchiveResponse, readCurrentUserResponse } from './contracts';

export function getCurrentUser(token: string) {
  return apiRequest<unknown>('/users/me', { token }).then(readCurrentUserResponse);
}

export function getMyAttempts(
  token: string,
  options: { limit?: number; from?: string; to?: string } = {},
) {
  const query = new URLSearchParams({ limit: String(options.limit ?? 100) });
  if (options.from) query.set('from', options.from);
  if (options.to) query.set('to', options.to);
  return apiRequest<unknown>(`/users/me/attempts?${query}`, { token }).then(readArchiveResponse);
}

export function getLeaderboard(sort: 'boardsCompleted' | 'efficiency' | 'totalClicks' = 'boardsCompleted', limit = 10) {
  const query = new URLSearchParams({ sort, limit: String(limit) });
  return apiRequest<{ sort: string; users: Player[] }>(`/users/leaderboard?${query}`);
}

export function searchUsers(query: string, limit = 20) {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  return apiRequest<{ users: Player[] }>(`/users/search?${params}`);
}
