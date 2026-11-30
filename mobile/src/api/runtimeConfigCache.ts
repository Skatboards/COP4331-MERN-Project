import type { RuntimeConfig } from './types';

export const RUNTIME_CONFIG_CACHE_KEY = 'sweeple.runtime-config.v1';
export const RUNTIME_CONFIG_TTL_MS = 24 * 60 * 60 * 1000;

export type RuntimeConfigStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export type RuntimeConfigResponse = {
  data: unknown;
  etag: string | null;
  status: number;
};

type CachedRuntimeConfig = {
  apiUrl: string;
  config: RuntimeConfig;
  etag: string | null;
  fetchedAt: number;
};

type RuntimeConfigLoaderOptions = {
  apiUrl: string;
  storage: RuntimeConfigStorage;
  request(etag: string | null): Promise<RuntimeConfigResponse>;
  parse(value: unknown): RuntimeConfig;
  isOfflineError(error: unknown): boolean;
  invalidNotModifiedError?: () => Error;
  now?: () => number;
  warn?: (message: string, error: unknown) => void;
};

export type RuntimeConfigLoader = {
  get(options?: { forceRefresh?: boolean }): Promise<RuntimeConfig>;
  refresh(): Promise<RuntimeConfig>;
};

export function createRuntimeConfigLoader({
  apiUrl,
  storage,
  request,
  parse,
  isOfflineError,
  invalidNotModifiedError = () => new Error('The server returned 304 without cached configuration.'),
  now = Date.now,
  warn = () => undefined,
}: RuntimeConfigLoaderOptions): RuntimeConfigLoader {
  let memoryCache: CachedRuntimeConfig | null = null;
  let cacheLoaded = false;
  let cacheLoad: Promise<CachedRuntimeConfig | null> | null = null;
  let inFlight: Promise<RuntimeConfig> | null = null;

  function readStoredCache(value: string | null): CachedRuntimeConfig | null {
    if (!value) return null;
    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      if (parsed.apiUrl !== apiUrl || typeof parsed.fetchedAt !== 'number' ||
          !Number.isFinite(parsed.fetchedAt) || parsed.fetchedAt < 0 ||
          !(parsed.etag === null || typeof parsed.etag === 'string')) {
        return null;
      }
      return {
        apiUrl,
        config: parse(parsed.config),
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
      cacheLoad = storage.getItem(RUNTIME_CONFIG_CACHE_KEY)
        .then((value) => {
          memoryCache = readStoredCache(value);
          cacheLoaded = true;
          return memoryCache;
        })
        .catch((error: unknown) => {
          warn('Could not read the runtime-configuration cache.', error);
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
      await storage.setItem(RUNTIME_CONFIG_CACHE_KEY, JSON.stringify(cache));
    } catch (error) {
      warn('Could not persist the runtime-configuration cache.', error);
    }
  }

  function isFresh(cache: CachedRuntimeConfig): boolean {
    const age = now() - cache.fetchedAt;
    return age >= 0 && age < RUNTIME_CONFIG_TTL_MS;
  }

  async function fetchRuntimeConfig(cached: CachedRuntimeConfig | null): Promise<RuntimeConfig> {
    try {
      const response = await request(cached?.etag ?? null);
      if (response.status === 304) {
        if (!cached) throw invalidNotModifiedError();
        const revalidated = { ...cached, fetchedAt: now() };
        await storeCachedConfig(revalidated);
        return revalidated.config;
      }

      const config = parse(response.data);
      const updated: CachedRuntimeConfig = {
        apiUrl,
        config,
        etag: response.etag,
        fetchedAt: now(),
      };
      await storeCachedConfig(updated);
      return config;
    } catch (error) {
      if (cached && isOfflineError(error)) return cached.config;
      throw error;
    }
  }

  async function get(options: { forceRefresh?: boolean } = {}): Promise<RuntimeConfig> {
    const cached = await loadCachedConfig();
    if (!options.forceRefresh && cached && isFresh(cached)) return cached.config;
    if (!inFlight) {
      inFlight = fetchRuntimeConfig(cached).finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  }

  return {
    get,
    refresh: () => get({ forceRefresh: true }),
  };
}
