import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const defaultContractPath = fileURLToPath(new URL('../../backend/openapi.yaml', import.meta.url));
const openapi = readFileSync(process.env.BACKEND_OPENAPI_PATH ?? defaultContractPath, 'utf8');

function indentedBlock(header: string, spaces: number): string {
  const indentation = ' '.repeat(spaces);
  const startMarker = `${indentation}${header}:`;
  const start = openapi.indexOf(startMarker);
  assert.notEqual(start, -1, `OpenAPI contract is missing ${header}`);
  const rest = openapi.slice(start + startMarker.length);
  const next = rest.search(new RegExp(`\\n${indentation}\\S[^\\n]*:\\r?\\n`));
  return next === -1 ? rest : rest.slice(0, next);
}

function assertFields(block: string, fields: string[]) {
  for (const field of fields) {
    assert.match(block, new RegExp(`\\b${field}:`), `OpenAPI contract is missing ${field}`);
  }
}

test('OpenAPI keeps every mobile-consumed endpoint and public configuration field', () => {
  const paths = [
    '/api/config',
    '/api/auth/login',
    '/api/auth/register',
    '/api/users/me',
    '/api/users/me/attempts',
    '/api/boards/today',
    '/api/boards/{seed}/layout',
    '/api/boards/{seed}/attempts',
    '/api/boards/{seed}/progress',
  ];
  for (const path of paths) assert.match(openapi, new RegExp(`^  ${path.replace(/[{}]/g, '\\$&')}:`, 'm'));

  assertFields(indentedBlock('/api/config', 2), ['launchDate', 'boardTimezone']);
  assertFields(indentedBlock('/api/boards/{seed}/progress', 2), ['game', 'played']);
});

test('OpenAPI component schemas retain the fields validated by mobile readers', () => {
  assertFields(indentedBlock('CurrentUser', 4), [
    'id', 'firstName', 'lastName', 'username', 'email', 'emailVerified', 'role', 'providers',
    'totalClicks', 'boardsCompleted', 'efficiency', 'createdAt',
  ]);
  assertFields(indentedBlock('BoardLayout', 4), [
    'seed', 'date', 'rows', 'cols', 'mineCount', 'mines', 'adjacent', 'start',
  ]);
  assertFields(indentedBlock('Board', 4), [
    'seed', 'totalAttempts', 'totalCompletions', 'globalCompletionPercentage',
    'averageClicks', 'averageEfficiency', 'createdAt',
  ]);
  assertFields(indentedBlock('Attempt', 4), [
    'id', 'seed', 'clicks', 'completed', 'efficiency', 'status', 'completionPercentage',
    'completedAt', 'timeMs', 'onTime', 'mode',
  ]);
  assertFields(indentedBlock('GameState', 4), [
    'seed', 'status', 'revealed', 'flags', 'clicks', 'explodedAt',
  ]);
  assertFields(indentedBlock('FinalState', 4), ['revealed', 'flags', 'explodedAt']);
});
