import assert from 'node:assert/strict';
import test from 'node:test';
import { readRuntimeConfig } from '../src/api/contracts';
import {
  createRuntimeConfigLoader,
  RUNTIME_CONFIG_CACHE_KEY,
  RUNTIME_CONFIG_TTL_MS,
  type RuntimeConfigResponse,
  type RuntimeConfigStorage,
} from '../src/api/runtimeConfigCache';

const apiUrl = 'https://api.example.invalid/api';
const config = { launchDate: '2026-10-15', boardTimezone: 'America/New_York' };

class MemoryStorage implements RuntimeConfigStorage {
  values = new Map<string, string>();
  async getItem(key: string) { return this.values.get(key) ?? null; }
  async setItem(key: string, value: string) { this.values.set(key, value); }
}

function stored(fetchedAt: number, etag = '"v1"') {
  return JSON.stringify({ apiUrl, config, etag, fetchedAt });
}

function loader(options: {
  storage: MemoryStorage;
  now: () => number;
  request: (etag: string | null) => Promise<RuntimeConfigResponse>;
}) {
  return createRuntimeConfigLoader({
    apiUrl,
    storage: options.storage,
    now: options.now,
    request: options.request,
    parse: readRuntimeConfig,
    isOfflineError: (error) => error instanceof Error && error.message === 'offline',
  });
}

test('a fresh validated cache avoids a configuration request', async () => {
  const storage = new MemoryStorage();
  storage.values.set(RUNTIME_CONFIG_CACHE_KEY, stored(1_000));
  let requests = 0;
  const subject = loader({
    storage,
    now: () => 1_000 + RUNTIME_CONFIG_TTL_MS - 1,
    request: async () => { requests++; throw new Error('should not request'); },
  });
  assert.deepEqual(await subject.get(), config);
  assert.equal(requests, 0);
});

test('TTL expiry sends the ETag and a 304 refreshes the stored timestamp', async () => {
  const storage = new MemoryStorage();
  storage.values.set(RUNTIME_CONFIG_CACHE_KEY, stored(1_000));
  let seenEtag: string | null = null;
  const now = 1_000 + RUNTIME_CONFIG_TTL_MS;
  const subject = loader({
    storage,
    now: () => now,
    request: async (etag) => {
      seenEtag = etag;
      return { status: 304, data: undefined, etag: null };
    },
  });
  assert.deepEqual(await subject.get(), config);
  assert.equal(seenEtag, '"v1"');
  assert.equal(JSON.parse(storage.values.get(RUNTIME_CONFIG_CACHE_KEY)!).fetchedAt, now);
});

test('explicit refresh bypasses a fresh cache and stores a changed valid response', async () => {
  const storage = new MemoryStorage();
  storage.values.set(RUNTIME_CONFIG_CACHE_KEY, stored(1_000));
  const changed = { launchDate: '2026-11-01', boardTimezone: 'UTC' };
  const subject = loader({
    storage,
    now: () => 2_000,
    request: async (etag) => {
      assert.equal(etag, '"v1"');
      return { status: 200, data: changed, etag: '"v2"' };
    },
  });
  assert.deepEqual(await subject.refresh(), changed);
  assert.equal(JSON.parse(storage.values.get(RUNTIME_CONFIG_CACHE_KEY)!).etag, '"v2"');
});

test('malformed responses are rejected and never replace a valid stale cache', async () => {
  const storage = new MemoryStorage();
  const original = stored(1_000);
  storage.values.set(RUNTIME_CONFIG_CACHE_KEY, original);
  const subject = loader({
    storage,
    now: () => 1_000 + RUNTIME_CONFIG_TTL_MS,
    request: async () => ({ status: 200, data: { launchDate: 'not-a-date', boardTimezone: 'UTC' }, etag: '"bad"' }),
  });
  await assert.rejects(subject.get(), /invalid public configuration/i);
  assert.equal(storage.values.get(RUNTIME_CONFIG_CACHE_KEY), original);
});

test('offline revalidation falls back to a validated stale cache', async () => {
  const storage = new MemoryStorage();
  storage.values.set(RUNTIME_CONFIG_CACHE_KEY, stored(1_000));
  const subject = loader({
    storage,
    now: () => 1_000 + RUNTIME_CONFIG_TTL_MS,
    request: async () => { throw new Error('offline'); },
  });
  assert.deepEqual(await subject.get(), config);
});

test('304 without a cached response is rejected', async () => {
  const subject = loader({
    storage: new MemoryStorage(),
    now: () => 1_000,
    request: async () => ({ status: 304, data: undefined, etag: null }),
  });
  await assert.rejects(subject.get(), /304 without cached configuration/);
});
