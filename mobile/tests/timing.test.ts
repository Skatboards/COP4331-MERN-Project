import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameState } from '../src/game/state';
import { captureElapsed, elapsedAt, MAX_GAME_TIME_MS } from '../src/game/timing';

const playing: GameState = {
  seed: 'daily-2026-11-30', revealed: [0], flags: [], clicks: 1,
  status: 'playing', explodedAt: null, elapsedMs: 1_000,
};

test('elapsed timing accumulates only an active interval and caps at one day', () => {
  assert.equal(elapsedAt(1_000, null, 9_000), 1_000);
  assert.equal(elapsedAt(1_000, 5_000, 9_000), 5_000);
  assert.equal(elapsedAt(MAX_GAME_TIME_MS - 1_000, 0, 10_000), MAX_GAME_TIME_MS);
  assert.equal(elapsedAt(1_000, 10_000, 9_000), 1_000);
});

test('capturing elapsed time pauses finished games and keeps active games running', () => {
  const active = captureElapsed(playing, { ...playing, clicks: 2 }, 10_000, 12_500);
  assert.equal(active.game.elapsedMs, 3_500);
  assert.equal(active.runStartedAt, 12_500);

  const finished = captureElapsed(playing, { ...playing, status: 'won', clicks: 2 }, 10_000, 12_500);
  assert.equal(finished.game.elapsedMs, 3_500);
  assert.equal(finished.runStartedAt, null);

  const untouched = captureElapsed({ ...playing, clicks: 0 }, { ...playing, clicks: 0 }, null, 12_500);
  assert.equal(untouched.game.elapsedMs, 1_000);
  assert.equal(untouched.runStartedAt, null);
});
