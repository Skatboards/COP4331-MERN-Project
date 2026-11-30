import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, apiRequestWithResponse } from './client';
import { readRuntimeConfig } from './contracts';
import type { RuntimeConfig } from './types';
import { publicConfig } from '../config/public';

const CACHE_KEY = 'sweeple.runtime-config.v1';

// Board policy changes rarely. Revalidate daily while allowing an explicit
// refresh when a screen needs to check for a policy update immediately.
export const RUNTIME_CONFIG_TTL_MS = 24 * 60 * 60 * 1000;

type CachedRuntimeConfig = {
  apiUrl: string;
  config: RuntimeConfig;
  etag: string | null;
  fetchedAt: number;
};

type RuntimeConfigOptions = {
  forceRefresh?: boolean;
};

let memoryCache: CachedRuntimeConfig | null = null;
let cacheLoaded = false;
let cacheLoad: Promise<CachedRuntimeConfig | null> | null = null;
let inFlight: Promise<RuntimeConfig> | null = null;

function cacheWarning(message: string, error: unknown) {
  if (__DEV__) console.warn(message, error);
}

function readStoredCache(value: string | null): CachedRuntimeConfig | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    if (typeof parsed.apiUrl !== 'string' || parsed.apiUrl !== publicConfig.apiUrl ||
        typeof parsed.fetchedAt !== 'number' || !Number.isFinite(parsed.fetchedAt) ||
        parsed.fetchedAt < 0 || !(parsed.etag === null || typeof parsed.etag === 'string')) {
      return null;
    }
    return {
      apiUrl: parsed.apiUrl,
      config: readRuntimeConfig(parsed.config),
      etag: parsed.etag,
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return null;
  }
}

async function loadCachedConfig(): Promise<CachedRuntimeConfig | null> {
  if (cacheLoaded) return memoryCache;
  if (!cacheLoad) {
    cacheLoad = AsyncStorage.getItem(CACHE_KEY)
      .then((value) => {
        memoryCache = readStoredCache(value);
        cacheLoaded = true;
        return memoryCache;
      })
      .catch((error: unknown) => {
        cacheWarning('Could not read the runtime-configuration cache.', error);
        cacheLoaded = true;
        return null;
      })
      .finally(() => {
        cacheLoad = null;
      });
  }
  return cacheLoad;
}

async function storeCachedConfig(cache: CachedRuntimeConfig): Promise<void> {
  memoryCache = cache;
  cacheLoaded = true;
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    cacheWarning('Could not persist the runtime-configuration cache.', error);
  }
}

function isFresh(cache: CachedRuntimeConfig, now: number): boolean {
  const age = now - cache.fetchedAt;
  return age >= 0 && age < RUNTIME_CONFIG_TTL_MS;
}

async function fetchRuntimeConfig(
  cached: CachedRuntimeConfig | null,
): Promise<RuntimeConfig> {
  const headers = cached?.etag ? { 'If-None-Match': cached.etag } : undefined;

  try {
    const response = await apiRequestWithResponse<unknown>('/config', {
      headers,
      acceptedStatuses: [304],
    });
    if (response.status === 304) {
      if (!cached) {
        throw new ApiError(
          'The server returned 304 without cached configuration.',
          304,
          'INVALID_RESPONSE',
        );
      }
      const revalidated = { ...cached, fetchedAt: Date.now() };
      await storeCachedConfig(revalidated);
      return revalidated.config;
    }

    const config = readRuntimeConfig(response.data);
    const updated: CachedRuntimeConfig = {
      apiUrl: publicConfig.apiUrl,
      config,
      etag: response.headers.get('etag'),
      fetchedAt: Date.now(),
    };
    await storeCachedConfig(updated);
    return config;
  } catch (error) {
    // A validated stale value keeps archive/calendar behavior available when
    // the device is offline. Server and contract errors remain visible.
    if (cached && error instanceof ApiError && error.status === 0) return cached.config;
    throw error;
  }
}

export async function getRuntimeConfig(
  options: RuntimeConfigOptions = {},
): Promise<RuntimeConfig> {
  const cached = await loadCachedConfig();
  if (!options.forceRefresh && cached && isFresh(cached, Date.now())) return cached.config;

  if (!inFlight) {
    inFlight = fetchRuntimeConfig(cached).finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

export function refreshRuntimeConfig(): Promise<RuntimeConfig> {
  return getRuntimeConfig({ forceRefresh: true });
}
