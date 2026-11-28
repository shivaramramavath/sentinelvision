import { describe, expect, it, vi } from 'vitest';
import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { PrometheusMetricsRegistry } from '../../libs/common/observability/metrics.js';
import { MetricsInterceptor } from '../../libs/common/observability/metrics.interceptor.js';

describe('MetricsInterceptor slow request logging', () => {
  it('logs a warning when request duration exceeds 300ms', async () => {
    const registry = new PrometheusMetricsRegistry();
    const interceptor = new MetricsInterceptor(registry);
    const warnSpy = vi
      .spyOn(
        (interceptor as unknown as { logger: { warn: (m: string) => void } })
          .logger,
        'warn',
      )
      .mockImplementation(() => {});

    const mockContext = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          path: '/api/v1/slow',
          route: { path: '/api/v1/slow' },
        }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    } as unknown as ExecutionContext;

    const hrSpy = vi.spyOn(process.hrtime, 'bigint');
    hrSpy.mockReturnValueOnce(0n).mockReturnValueOnce(350_000_000n); // 350 ms

    const next: CallHandler = { handle: () => of({ ok: true }) };
    await lastValueFrom(interceptor.intercept(mockContext, next));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain(
      'Slow request: GET /api/v1/slow',
    );

    hrSpy.mockRestore();
    warnSpy.mockRestore();
  });
});
