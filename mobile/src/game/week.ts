import type { Attempt } from '../api/types';
import { LAUNCH_DATE, addDays, seedDate, todayKey } from './dates';

export type DayStatus = 'won' | 'lost' | 'progress' | 'missed' | 'today' | 'unavailable';

export type WeekDay = { date: string; status: DayStatus; attempt: Attempt | null };

// The first day someone could have played: launch day, or the day their
// account was made if that's later. Earlier days don't count as "missed".
export function firstPlayableDay(createdAt?: string): string {
  if (!createdAt) return LAUNCH_DATE;
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return LAUNCH_DATE;
  const day = todayKey(created);
  return day > LAUNCH_DATE ? day : LAUNCH_DATE;
}

export function statusFor(date: string, attempt: Attempt | null, today: string, firstDay: string): DayStatus {
  if (attempt?.status === 'won') return 'won';
  if (attempt?.status === 'lost') return 'lost';
  if (attempt?.status === 'in_progress') return 'progress';
  if (date === today) return 'today';
  return date < firstDay ? 'unavailable' : 'missed';
}

// The 7 days ending today, oldest first, each with how you did
export function lastSevenDays(attempts: Attempt[], today: string, createdAt?: string): WeekDay[] {
  // Your newest game for each daily board, looked up by date
  const byDate = new Map<string, Attempt>();
  for (const attempt of attempts) {
    const date = seedDate(attempt.seed);
    if (date && !byDate.has(date)) byDate.set(date, attempt);
  }

  const firstDay = firstPlayableDay(createdAt);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6);
    const attempt = byDate.get(date) ?? null;
    return { date, attempt, status: statusFor(date, attempt, today, firstDay) };
  });
}