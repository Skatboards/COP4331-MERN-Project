import { ApiError } from './client';
import type { BoardLayout, RuntimeConfig } from './types';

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
