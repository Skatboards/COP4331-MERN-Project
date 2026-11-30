import { publicConfig } from '../config/public';

const DEFAULT_TIMEOUT_MS = 10_000;

export type ApiErrorBody = {
  error?: string;
  code?: string;
};

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD';

export type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  token?: string | null;
  headers?: HeadersInit;
  acceptedStatuses?: readonly number[];
  timeoutMs?: number;
};

export type ApiResponse<T> = {
  data: T;
  headers: Headers;
  status: number;
};

export type ApiClient = {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
  requestWithResponse<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
};

type ApiClientOptions = {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

function errorBody(value: unknown): ApiErrorBody {
  if (!value || typeof value !== 'object') return {};
  const body = value as Record<string, unknown>;
  return {
    error: typeof body.error === 'string' ? body.error : undefined,
    code: typeof body.code === 'string' ? body.code : undefined,
  };
}

async function responseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (response.ok) {
      throw new ApiError('The server returned an invalid JSON response.', response.status, 'INVALID_RESPONSE');
    }
    return undefined;
  }
}

function requestPath(path: string): string {
  if (!path.startsWith('/')) {
    throw new Error(`API paths must start with "/": ${path}`);
  }
  return path;
}

export function createApiClient({
  baseUrl,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: ApiClientOptions): ApiClient {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');

  async function requestWithResponse<T>(
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const headers = new Headers(options.headers);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    if (options.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (options.token) headers.set('Authorization', `Bearer ${options.token}`);

    const url = `${normalizedBaseUrl}${requestPath(path)}`;
    const controller = new AbortController();
    const requestTimeout = options.timeoutMs ?? timeoutMs;
    const timer = setTimeout(() => controller.abort(), requestTimeout);
    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ApiError('The server took too long to respond. Try again.', 0, 'REQUEST_TIMEOUT');
      }
      throw new ApiError(
        'Could not reach the server. Check your connection and try again.',
        0,
        'NETWORK_ERROR',
      );
    } finally {
      clearTimeout(timer);
    }

    const accepted = response.ok || options.acceptedStatuses?.includes(response.status);
    const data = await responseBody(response);
    if (!accepted) {
      const body = errorBody(data);
      throw new ApiError(
        body.error || `Request failed (${response.status})`,
        response.status,
        body.code,
      );
    }

    return { data: data as T, headers: response.headers, status: response.status };
  }

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return (await requestWithResponse<T>(path, options)).data;
  }

  return { request, requestWithResponse };
}

export const apiClient = createApiClient({ baseUrl: publicConfig.apiUrl });
export const apiRequest = apiClient.request;
export const apiRequestWithResponse = apiClient.requestWithResponse;
