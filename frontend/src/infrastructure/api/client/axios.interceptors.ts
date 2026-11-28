import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import {
  applyAuthSession,
  clearAuthSession,
  getAccessToken,
} from '@/features/auth/stores/auth.store';
import { requestStepUp } from '@/features/auth/stores/step-up.store';
import type { AuthSessionResult } from '@/features/auth/types/auth.types';
import { ApiError } from '../errors/api-error';

function createHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function createRequestId(): string {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${createHex(4)}-${createHex(2)}-4${createHex(2).slice(1)}-8${createHex(2).slice(1)}-${createHex(6)}`;
}

interface EnvelopeBody<T = unknown> {
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  } | null;
  meta?: {
    requestId?: string;
  };
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _stepUpRetry?: boolean;
}

const AUTH_SKIP_REFRESH_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/register',
  '/auth/mobile/login',
  '/auth/mobile/register',
];

let refreshPromise: Promise<string | null> | null = null;

function toApiError(error: AxiosError<EnvelopeBody>): ApiError {
  if (!error.response) {
    return new ApiError(0, 'NETWORK_ERROR', error.message || 'Network request failed');
  }
  const status = error.response.status;
  const body = error.response.data;
  if (body?.error) {
    return new ApiError(
      status,
      body.error.code,
      body.error.message,
      body.error.details,
      body.meta?.requestId,
    );
  }
  return new ApiError(status, `HTTP_${status}`, error.message || 'Request failed');
}

async function runSingleFlightRefresh(instance: AxiosInstance): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = instance
      .post<AuthSessionResult>('/auth/refresh')
      .then((res) => {
        const session = res.data;
        if (session?.accessToken && session?.user) {
          applyAuthSession(session.accessToken, session.user);
          return session.accessToken;
        }
        clearAuthSession();
        return null;
      })
      .catch(() => {
        clearAuthSession();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export function attachEnvelopeInterceptors(instance: AxiosInstance): void {
  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (!config.headers.has('x-request-id')) {
      config.headers.set('x-request-id', createRequestId());
    }
    if (!config.headers.has('traceparent')) {
      config.headers.set('traceparent', `00-${createHex(16)}-${createHex(8)}-01`);
    }
    const token = getAccessToken();
    if (token && !config.headers.has('Authorization')) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
    return config;
  });

  instance.interceptors.response.use(
    (response: AxiosResponse<EnvelopeBody>) => {
      const body = response.data;
      if (body && typeof body === 'object' && 'data' in body && 'error' in body) {
        if (body.error) {
          throw new ApiError(
            response.status,
            body.error.code,
            body.error.message,
            body.error.details,
            body.meta?.requestId,
          );
        }
        return { ...response, data: body.data } as AxiosResponse;
      }
      return response;
    },
    async (error: AxiosError<EnvelopeBody>) => {
      const original = error.config as RetryableRequestConfig | undefined;
      const status = error.response?.status;
      const url = original?.url ?? '';
      const skipRefresh = AUTH_SKIP_REFRESH_PATHS.some((p) => url.includes(p));

      if (status === 401 && original && !original._retry && !skipRefresh) {
        original._retry = true;
        const nextToken = await runSingleFlightRefresh(instance);
        if (nextToken) {
          original.headers.set('Authorization', `Bearer ${nextToken}`);
          return instance.request(original);
        }
      }

      if (
        status === 403 &&
        error.response?.data?.error?.code === 'AUTH_STEP_UP_REQUIRED' &&
        original &&
        !original._stepUpRetry
      ) {
        original._stepUpRetry = true;
        const verified = await requestStepUp();
        if (verified) {
          return instance.request(original);
        }
      }

      return Promise.reject(toApiError(error));
    },
  );
}
