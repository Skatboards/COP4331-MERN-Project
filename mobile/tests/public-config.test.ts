import assert from 'node:assert/strict';
import test from 'node:test';
import { readPublicConfig } from '../src/config/public';

test('public configuration rejects a missing or malformed API URL', () => {
  assert.throws(() => readPublicConfig({ apiUrl: undefined, environment: 'development' }), /is required/);
  assert.throws(() => readPublicConfig({ apiUrl: 'api.example.com', environment: 'development' }), /absolute/);
  assert.throws(() => readPublicConfig({ apiUrl: 'ftp://example.com/api', environment: 'development' }), /http/);
  assert.throws(() => readPublicConfig({ apiUrl: 'https://user:pass@example.com/api', environment: 'development' }), /credentials/);
  assert.throws(() => readPublicConfig({ apiUrl: 'https://example.com/api?secret=no', environment: 'development' }), /query/);
});

test('development, preview, and production public API URLs normalize independently', () => {
  for (const environment of ['development', 'preview', 'production'] as const) {
    assert.deepEqual(readPublicConfig({
      apiUrl: `https://${environment}.example.com/api///`,
      environment,
    }), {
      apiUrl: `https://${environment}.example.com/api`,
      environment,
    });
  }
  assert.throws(
    () => readPublicConfig({ apiUrl: 'https://api.example.com', environment: 'staging' }),
    /must be one of/,
  );
});
