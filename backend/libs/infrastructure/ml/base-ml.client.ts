import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../core/application/exceptions/base.exception.js';

export interface MlRequestOptions {
  timeoutMs?: number;
  retries?: number;
}

export abstract class BaseMLClient {
  protected constructor(
    protected readonly baseUrl: string,
    protected readonly serviceToken: string,
  ) {}

  protected async requestJson<T>(
    path: string,
    init: RequestInit,
    opts: MlRequestOptions = {},
  ): Promise<T> {
    const timeoutMs = opts.timeoutMs ?? 8000;
    const retries = opts.retries ?? 2;

    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.baseUrl}${path}`, {
          ...init,
          headers: {
            'x-service-token': this.serviceToken,
            ...(init.headers ?? {}),
          },
          signal: controller.signal,
        });

        if (res.status >= 500 && attempt < retries) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          continue;
        }

        if (!res.ok) {
          const text = await res.text().catch(() => '');
          throw new AppException(
            'ML_REQUEST_FAILED',
            `ML service error (${res.status}): ${text}`,
            res.status >= 500 ? HttpStatus.BAD_GATEWAY : HttpStatus.BAD_REQUEST,
          );
        }

        return (await res.json()) as T;
      } catch (err) {
        lastErr = err;
        if (err instanceof AppException && err.status < 500) {
          throw err;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
          continue;
        }
      } finally {
        clearTimeout(timer);
      }
    }

    if (lastErr instanceof AppException) throw lastErr;
    throw new AppException(
      'ML_SERVICE_UNAVAILABLE',
      'ML service request failed after retries.',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
