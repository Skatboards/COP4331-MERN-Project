import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../src/api/client';
import {
  readArchiveResponse,
  readAttemptSubmissionResponse,
  readBoardLayout,
  readCurrentUserResponse,
  readLoginResponse,
  readProgressResponse,
  readRegistrationResponse,
  readRuntimeConfig,
} from '../src/api/contracts';
import {
  archiveStatsFixture,
  attemptFixture,
  boardFixture,
  boardLayoutFixture,
  currentUserFixture,
} from './fixtures';

test('/api/config contract requires launchDate and boardTimezone explicitly', () => {
  assert.deepEqual(readRuntimeConfig({
    launchDate: '2026-10-15',
    boardTimezone: 'America/New_York',
  }), {
    launchDate: '2026-10-15',
    boardTimezone: 'America/New_York',
  });
  assert.throws(() => readRuntimeConfig({ launchDate: '2026-10-15' }), ApiError);
  assert.throws(() => readRuntimeConfig({ launchDate: '2026-10-15', boardTimezone: 'Not/AZone' }), ApiError);
});

test('/boards/today and /boards/:seed/layout share the validated layout contract', () => {
  assert.deepEqual(readBoardLayout(boardLayoutFixture), boardLayoutFixture);
  assert.throws(() => readBoardLayout({ ...boardLayoutFixture, mines: [4] }), ApiError);
  assert.throws(() => readBoardLayout({ ...boardLayoutFixture, adjacent: [0] }), ApiError);
});

test('authentication responses require the token/message and complete public user', () => {
  assert.deepEqual(readLoginResponse({ token: 'jwt', user: currentUserFixture }), {
    token: 'jwt', user: currentUserFixture,
  });
  assert.deepEqual(readRegistrationResponse({ message: 'Check email', user: currentUserFixture }), {
    message: 'Check email', user: currentUserFixture,
  });
  assert.deepEqual(readCurrentUserResponse({ user: currentUserFixture }), { user: currentUserFixture });
  assert.throws(() => readLoginResponse({ token: 'jwt', user: { username: 'partial' } }), ApiError);
});

test('progress accepts either an in-progress game or a finished result, never both', () => {
  const game = {
    seed: boardLayoutFixture.seed, revealed: [0], flags: [], clicks: 1,
    status: 'playing', explodedAt: null, elapsedMs: 1_000,
  };
  assert.deepEqual(readProgressResponse({ game, played: null }), { game, played: null });

  const played = {
    status: 'won', clicks: 6, efficiency: 100, completionPercentage: 100,
    timeMs: 65_000, finalState: { revealed: [0, 1, 2], flags: [3], explodedAt: null },
  };
  assert.deepEqual(readProgressResponse({ game: null, played }), { game: null, played });
  assert.throws(() => readProgressResponse({ game, played }), ApiError);
});

test('attempt submission and archive-query fixtures match backend response fields', () => {
  assert.deepEqual(readAttemptSubmissionResponse({ attempt: attemptFixture, board: boardFixture }), {
    attempt: attemptFixture,
    board: boardFixture,
  });
  assert.deepEqual(readArchiveResponse({ attempts: [attemptFixture], stats: archiveStatsFixture }), {
    attempts: [attemptFixture],
    stats: archiveStatsFixture,
  });
  assert.throws(
    () => readArchiveResponse({ attempts: [{ ...attemptFixture, mode: 'other' }], stats: archiveStatsFixture }),
    ApiError,
  );
});
