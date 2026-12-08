import type { ZodType, ZodTypeDef } from 'zod';
import type { SyncBatchInput, SyncBatchResult } from '@coachos/shared';

/**
 * Fetch wrapper with JWT auth, typed envelopes and an offline signal.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5–§6.
 *
 * Callers catch `OfflineError` and fall back to Dexie; every other failure
 * is an `ApiError` with the server's error code. Response bodies are
 * validated with the Zod schema supplied by the caller.
 */

const API_BASE_URL =
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined)?.replace(
    /\/+$/,
    '',
  ) ?? 'http://127.0.0.1:8787';

const TOKEN_STORAGE_KEY = 'coachos_token';

export type { AuthUserView } from './apiTypes';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export class OfflineError extends Error {
  constructor() {
    super('You are offline. Changes will sync when the connection returns.');
    this.name = 'OfflineError';
  }
}

export function isOfflineError(error: unknown): error is OfflineError {
  return error instanceof OfflineError;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

interface RequestOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Login/register pass `false`; every other route sends the bearer token. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Validates `data` before returning it to the component layer. */
  schema?: ZodType<T, ZodTypeDef, unknown>;
}

interface ErrorEnvelope {
  ok?: boolean;
  error?: {
    code?: string;
    message?: string;
  };
}

interface SuccessEnvelope {
  ok?: boolean;
  data?: unknown;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new OfflineError();
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.auth !== false) {
    const token = getAuthToken();
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in again.');
    }
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new OfflineError();
    }
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      error instanceof Error ? error.message : 'Network request failed.',
    );
  }

  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const envelope = payload as ErrorEnvelope | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? 'REQUEST_FAILED',
      envelope?.error?.message ??
        `Request failed with status ${response.status}.`,
    );
  }

  const envelope = payload as SuccessEnvelope | null;
  if (!envelope || envelope.ok !== true || envelope.data === undefined) {
    throw new ApiError(
      response.status,
      'INVALID_RESPONSE',
      'The server returned an unexpected response.',
    );
  }

  if (options.schema) {
    const parsed = options.schema.safeParse(envelope.data);
    if (!parsed.success) {
      throw new ApiError(
        response.status,
        'INVALID_RESPONSE',
        'The server returned data in an unexpected shape.',
      );
    }
    return parsed.data;
  }

  return envelope.data as T;
}

export function sendSyncBatch(
  batch: SyncBatchInput,
): Promise<SyncBatchResult> {
  return apiRequest<SyncBatchResult>('/api/sync/batch', {
    method: 'POST',
    body: batch,
  });
}
