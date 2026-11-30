import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, createApiClient } from '../src/api/client';

test('API client normalizes paths and sends JSON, auth, and caller headers', async () => {
  let requestedUrl = '';
  let requestedInit: RequestInit | undefined;
  const client = createApiClient({
    baseUrl: 'https://api.example.invalid/api/',
    fetchImpl: async (url, init) => {
      requestedUrl = String(url);
      requestedInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  assert.deepEqual(await client.request('/thing', {
    method: 'POST', token: 'token-1', body: { value: 2 }, headers: { 'X-Test': 'yes' },
  }), { ok: true });
  assert.equal(requestedUrl, 'https://api.example.invalid/api/thing');
  const headers = new Headers(requestedInit?.headers);
  assert.equal(headers.get('authorization'), 'Bearer token-1');
  assert.equal(headers.get('content-type'), 'application/json');
  assert.equal(headers.get('x-test'), 'yes');
  assert.equal(requestedInit?.body, JSON.stringify({ value: 2 }));
});

test('API client exposes server status/code and rejects malformed success JSON', async () => {
  const rejected = createApiClient({
    baseUrl: 'https://api.example.invalid/api',
    fetchImpl: async () => new Response(JSON.stringify({ error: 'No session', code: 'NO_SESSION' }), { status: 401 }),
  });
  await assert.rejects(rejected.request('/users/me'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 401);
    assert.equal(error.code, 'NO_SESSION');
    assert.equal(error.message, 'No session');
    return true;
  });

  const malformed = createApiClient({
    baseUrl: 'https://api.example.invalid/api',
    fetchImpl: async () => new Response('not json', { status: 200 }),
  });
  await assert.rejects(malformed.request('/config'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, 'INVALID_RESPONSE');
    return true;
  });
});

test('API client distinguishes network failures and invalid relative paths', async () => {
  const client = createApiClient({
    baseUrl: 'https://api.example.invalid/api',
    fetchImpl: async () => { throw new TypeError('offline'); },
  });
  await assert.rejects(client.request('/config'), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 0);
    assert.equal(error.code, 'NETWORK_ERROR');
    return true;
  });
  await assert.rejects(client.request('config'), /API paths must start/);
});
