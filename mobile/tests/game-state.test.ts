import assert from 'node:assert/strict';
import test from 'node:test';
import type { Board } from '../src/game/minesweeper';
import { neighbors, openingReveal } from '../src/game/minesweeper';
import { chordCell, newGame, parseSavedGame, revealCell, toggleFlag } from '../src/game/state';
import { boardLayoutFixture } from './fixtures';
import { toLoadedBoard } from '../src/api/boards';

const dividedBoard: Board = {
  rows: 4,
  cols: 4,
  mineCount: 4,
  isMine: [false, false, false, false, false, false, false, false, true, true, true, true, false, false, false, false],
  adjacent: [0, 0, 0, 0, 2, 3, 3, 2, 1, 2, 2, 1, 2, 3, 3, 2],
  mineIndices: [8, 9, 10, 11],
  start: 0,
};

test('board layouts convert to the game representation without regenerating a board', () => {
  const loaded = toLoadedBoard(boardLayoutFixture);
  assert.equal(loaded.seed, boardLayoutFixture.seed);
  assert.deepEqual(loaded.board.isMine, [false, false, false, true]);
  assert.deepEqual(loaded.board.mineIndices, [3]);
  assert.strictEqual(loaded.board.adjacent, boardLayoutFixture.adjacent);
});

test('opening, reveal, flag, loss, and win transitions preserve click semantics', () => {
  assert.deepEqual(neighbors(0, 2, 2), [1, 2, 3]);
  assert.equal(openingReveal(dividedBoard).size, 8);

  let state = newGame(dividedBoard, 'daily-2026-11-30');
  state = toggleFlag(state, 8);
  assert.deepEqual(state.flags, [8]);
  assert.strictEqual(revealCell(dividedBoard, state, 8), state);
  state = toggleFlag(state, 8);
  const lost = revealCell(dividedBoard, state, 8);
  assert.equal(lost.status, 'lost');
  assert.equal(lost.clicks, 1);
  assert.equal(lost.explodedAt, 8);

  state = newGame(dividedBoard, 'daily-2026-11-30');
  for (const index of [12, 13, 14, 15]) state = revealCell(dividedBoard, state, index);
  assert.equal(state.status, 'won');
  assert.equal(state.clicks, 4);
});

test('chording opens safe neighbors with a correct flag and loses with a wrong one', () => {
  const board = toLoadedBoard(boardLayoutFixture).board;
  const correct = chordCell(board, toggleFlag(newGame(board, boardLayoutFixture.seed), 3), 0);
  assert.equal(correct.status, 'won');
  assert.equal(correct.clicks, 1);

  const wrong = chordCell(board, toggleFlag(newGame(board, boardLayoutFixture.seed), 1), 0);
  assert.equal(wrong.status, 'lost');
  assert.equal(wrong.explodedAt, 3);
});

test('saved game parsing rejects stale, out-of-range, and malformed state', () => {
  const valid = JSON.stringify({
    seed: 'daily-2026-11-30', revealed: [0], flags: [3], clicks: 2,
    status: 'playing', explodedAt: null, elapsedMs: 1234,
  });
  assert.equal(parseSavedGame(valid, 'daily-2026-11-30', 4)?.elapsedMs, 1234);
  assert.equal(parseSavedGame(valid, 'daily-2026-11-29', 4), null);
  assert.equal(parseSavedGame(valid.replace('[3]', '[9]'), 'daily-2026-11-30', 4), null);
  assert.equal(parseSavedGame('{', 'daily-2026-11-30', 4), null);
});
