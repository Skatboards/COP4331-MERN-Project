import { dateKey } from './minesweeper';

// The first daily board, same as the website. Days before it can't be played.
export const LAUNCH_DATE = '2026-10-15';

const DAY_MS = 24 * 60 * 60 * 1000;

// Today on the phone's clock, as "2026-11-28"
export function todayKey(now = new Date()): string {
  return dateKey(now);
}

// "2026-11-28" from "daily-2026-11-28", or null for any other seed
export function seedDate(seed: string | null | undefined): string | null {
  return seed?.match(/^daily-(\d{4}-\d{2}-\d{2})$/)?.[1] ?? null;
}

// Adds whole days to a "YYYY-MM-DD" date (negative goes back)
export function addDays(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  return new Date(parsed.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

type DateStyle = 'short' | 'weekday' | 'weekdayLong';

const FORMATS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  short: { month: 'short', day: 'numeric' },                       // "Nov 28"
  weekday: { weekday: 'short' },                                   // "Sat"
  weekdayLong: { weekday: 'long', month: 'long', day: 'numeric' }, // "Saturday, November 28"
};

export function formatDate(date: string, style: DateStyle): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...FORMATS[style], timeZone: 'UTC' });
}