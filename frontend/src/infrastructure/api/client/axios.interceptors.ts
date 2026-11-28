import type { AxiosError, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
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

export function attachEnvelopeInterceptors(instance: AxiosInstance): void {
  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    if (!config.headers.has('x-request-id')) {
      config.headers.set('x-request-id', createRequestId());
    }
    if (!config.headers.has('traceparent')) {
      config.headers.set('traceparent', `00-${createHex(16)}-${createHex(8)}-01`);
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
    (error: AxiosError<EnvelopeBody>) => {
      if (!error.response) {
        return Promise.reject(
          new ApiError(0, 'NETWORK_ERROR', error.message || 'Network request failed'),
        );
      }

      const status = error.response.status;
      const body = error.response.data;
      if (body?.error) {
        return Promise.reject(
          new ApiError(
            status,
            body.error.code,
            body.error.message,
            body.error.details,
            body.meta?.requestId,
          ),
        );
      }

      return Promise.reject(
        new ApiError(status, `HTTP_${status}`, error.message || 'Request failed'),
      );
    },
  );
}
