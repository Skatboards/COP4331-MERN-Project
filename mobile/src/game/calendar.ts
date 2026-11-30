import type { Attempt } from '../api/types';
import { addDays, seedDate } from './dates';
import { statusFor, type DayStatus } from './week';

// The week strip never shows the future; a month can
export type CalendarStatus = DayStatus | 'future';

export type CalendarDay = { date: string; status: CalendarStatus; attempt: Attempt | null };

// "2026-11" → its first and last day, how many days it has, and how many
// blank squares come before the 1st (0 = the month starts on a Sunday)
export function monthRange(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const first = `${month}-01`;
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const offset = new Date(`${first}T00:00:00Z`).getUTCDay();
  return { first, last: addDays(first, length - 1), length, offset };
}

// "2026-11" moved by whole months: shiftMonth("2026-11", -1) → "2026-10"
export function shiftMonth(month: string, by: number): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + by, 1)).toISOString().slice(0, 7);
}

// Your newest game for each daily board, looked up by date
export function attemptsByDate(attempts: Attempt[]): Map<string, Attempt> {
  const byDate = new Map<string, Attempt>();
  for (const attempt of attempts) {
    const date = seedDate(attempt.seed);
    if (date && !byDate.has(date)) byDate.set(date, attempt);
  }
  return byDate;
}

// `length` days starting at `first`, each with how you did
export function daysFrom(
  first: string,
  length: number,
  byDate: Map<string, Attempt>,
  today: string,
  firstDay: string,
): CalendarDay[] {
  return Array.from({ length }, (_, index) => {
    const date = addDays(first, index);
    const attempt = byDate.get(date) ?? null;
    const status: CalendarStatus = date > today ? 'future' : statusFor(date, attempt, today, firstDay);
    return { date, attempt, status };
  });
}

export function missedDays(days: CalendarDay[]): CalendarDay[] {
  return days.filter((day) => day.status === 'missed');
}