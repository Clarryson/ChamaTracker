import type {
  ApiErrorPayload,
  ApiSuccessResponse,
  PaginatedResponse,
} from '@/types/api.types';

const DEFAULT_API_BASE = '/api/v1';

const rawApiBase = (
  import.meta.env.VITE_API_URL || DEFAULT_API_BASE
).replace(/\/+$/, '');

export const API_BASE_URL: string = /\/api\/v\d+$/.test(rawApiBase)
  ? rawApiBase
  : `${rawApiBase}/api/v1`;

export class ApiError extends Error {
  readonly statusCode: number;
  readonly error?: string;
  readonly details?: string[];

  constructor(
    message: string,
    statusCode: number,
    error?: string,
    details?: string[],
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
    this.details = details;
  }
}

let accessTokenGetter: () => string | null = () => null;
let tokenRefresher: (() => Promise<string | null>) | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function configureApiClient(handlers: {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onUnauthorized: () => void;
}): void {
  accessTokenGetter = handlers.getAccessToken;
  tokenRefresher = handlers.refreshAccessToken;
  unauthorizedHandler = handlers.onUnauthorized;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  signal?: AbortSignal;
}

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${cleanPath}`;
  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(query)) {
    if (val !== undefined && val !== null && val !== '') {
      params.set(key, String(val));
    }
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let payload: Partial<ApiErrorPayload> | null = null;
  try {
    payload = (await response.json()) as Partial<ApiErrorPayload>;
  } catch {
    // Non-JSON error body
  }

  const rawMessage = payload?.message;
  const details = Array.isArray(rawMessage) ? rawMessage : undefined;
  const message = Array.isArray(rawMessage)
    ? rawMessage.join('; ')
    : rawMessage || response.statusText || 'Request failed';

  return new ApiError(
    message,
    payload?.statusCode ?? response.status,
    payload?.error,
    details,
  );
}

let refreshInFlight: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  if (!tokenRefresher) return null;
  if (!refreshInFlight) {
    refreshInFlight = tokenRefresher().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function apiRequestRaw<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    query,
    skipAuth = false,
    skipRefresh = false,
    signal,
  } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = skipAuth ? null : accessTokenGetter();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'include',
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the Chama Tracker backend API. Please confirm the NestJS server is running on port 3000 or switch to Demo Preview Mode.',
      0,
      'NetworkError',
    );
  }

  if (response.status === 401 && !skipAuth && !skipRefresh) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      return apiRequestRaw<T>(path, { ...options, skipRefresh: true });
    }
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return { success: true, data: undefined } as T;
  }

  return (await response.json()) as T;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestOptions,
): Promise<T> {
  const res = await apiRequestRaw<ApiSuccessResponse<T>>(path, options);
  return res.data;
}

export async function apiPaginatedRequest<T>(
  path: string,
  options?: RequestOptions,
): Promise<PaginatedResponse<T>> {
  return apiRequestRaw<PaginatedResponse<T>>(path, options);
}

export async function apiDownloadBlob(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): Promise<Blob> {
  const headers: Record<string, string> = {};
  const token = accessTokenGetter();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(buildUrl(path, query), {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return response.blob();
}
