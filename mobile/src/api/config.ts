import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, apiRequestWithResponse } from './client';
import { readRuntimeConfig } from './contracts';
import type { RuntimeConfig } from './types';
import { publicConfig } from '../config/public';
import { createRuntimeConfigLoader, RUNTIME_CONFIG_TTL_MS } from './runtimeConfigCache';

// Board policy changes rarely. Revalidate daily while allowing an explicit
// refresh when a screen needs to check for a policy update immediately.
export { RUNTIME_CONFIG_TTL_MS };

function cacheWarning(message: string, error: unknown) {
  if (__DEV__) console.warn(message, error);
}

const runtimeConfigLoader = createRuntimeConfigLoader({
  apiUrl: publicConfig.apiUrl,
  storage: AsyncStorage,
  parse: readRuntimeConfig,
  isOfflineError: (error) => error instanceof ApiError && error.status === 0,
  invalidNotModifiedError: () => new ApiError(
    'The server returned 304 without cached configuration.',
    304,
    'INVALID_RESPONSE',
  ),
  warn: cacheWarning,
  request: async (etag) => {
    const response = await apiRequestWithResponse<unknown>('/config', {
      headers: etag ? { 'If-None-Match': etag } : undefined,
      acceptedStatuses: [304],
    });
    return {
      data: response.data,
      etag: response.headers.get('etag'),
      status: response.status,
    };
  },
});

export async function getRuntimeConfig(
  options: { forceRefresh?: boolean } = {},
): Promise<RuntimeConfig> {
  return runtimeConfigLoader.get(options);
}

export function refreshRuntimeConfig(): Promise<RuntimeConfig> {
  return runtimeConfigLoader.refresh();
}
