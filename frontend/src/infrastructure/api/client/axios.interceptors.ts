import type { AxiosError, AxiosInstance, AxiosResponse } from 'axios';
import { ApiError } from '../errors/api-error';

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
