const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://sweeple.natreese.dev/api';
const TIMEOUT_MS = 10000

export type ApiErrorBody = {
    error?: string;
    code?: string;
};

export class ApiError extends Error {
    status: number;
    code?: string;

    constructor(message: string, status: number, code?: string){
        super(message);
        this.name = 'APIError';
        this.status = status;
        this.code = code;
    }
}

type RequestOptions = {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string | null;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const headers = new Headers({ Accept: 'application/json'});
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  const controller = new AbortController();
  const timer = setTimeout(()=> controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  } finally{
    clearTimeout(timer)
  }

  const data = await response.json().catch(() => ({})) as ApiErrorBody;
  if (!response.ok) {
    throw new ApiError(data.error || `Request failed (${response.status})`, response.status, data.code);
  }
  return data as T;
}
