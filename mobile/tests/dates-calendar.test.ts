import assert from 'node:assert/strict';
import test from 'node:test';
import { attemptsByDate, daysFrom, missedDays, monthRange, shiftMonth } from '../src/game/calendar';
import { addDays, formatDate, randomPastDate, seedDate } from '../src/game/dates';
import { firstPlayableDay, lastSevenDays } from '../src/game/week';
import { attemptFixture } from './fixtures';

test('daily seed and UTC date helpers handle calendar boundaries', () => {
  assert.equal(seedDate('daily-2026-11-30'), '2026-11-30');
  assert.equal(seedDate('random-2026-11-30'), null);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(formatDate('2026-11-30', 'weekday'), 'Mon');
});

test('random past dates prefer unplayed dates and stop at launch', (t) => {
  t.mock.method(Math, 'random', () => 0);
  assert.equal(randomPastDate('2026-11-28', ['2026-11-28'], '2026-12-01'), '2026-11-29');
  assert.equal(randomPastDate('2026-12-01', [], '2026-12-01'), null);
});

test('archive month ranges and statuses remain stable across year boundaries', () => {
  assert.deepEqual(monthRange('2026-11'), { first: '2026-11-01', last: '2026-11-30', length: 30, offset: 0 });
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');

  const inProgress = { ...attemptFixture, id: 'progress', status: 'in_progress' as const, completed: false };
  const byDate = attemptsByDate([inProgress]);
  const days = daysFrom('2026-11-29', 4, byDate, '2026-11-30', '2026-11-29');
  assert.deepEqual(days.map((day) => day.status), ['missed', 'progress', 'future', 'future']);
  assert.deepEqual(missedDays(days).map((day) => day.date), ['2026-11-29']);
});

test('week status starts at the later of launch and account creation', () => {
  assert.equal(firstPlayableDay('2026-10-15', '2026-11-28T23:00:00.000Z'), '2026-11-28');
  const days = lastSevenDays([attemptFixture], '2026-11-30', '2026-10-15', '2026-11-28T00:00:00.000Z');
  assert.deepEqual(days.map((day) => day.status), [
    'unavailable', 'unavailable', 'unavailable', 'unavailable', 'missed', 'missed', 'won',
  ]);
});
