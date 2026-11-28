import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { serverFetch } from '@/server/fetch';
import { HealthService } from '@/server/health.service';

describe('serverFetch & HealthService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forces cache: no-store when Authorization or Cookie headers are present', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { ok: true } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await serverFetch('/api/v1/private', {
      headers: { Authorization: 'Bearer secret-token' },
      revalidate: 60,
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit & { next?: unknown }];
    expect(init.cache).toBe('no-store');
    expect(init.next).toBeUndefined();
  });

  it('allows revalidate for unauthenticated public requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { items: [] } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await serverFetch('/api/v1/public', { revalidate: 120 });

    const [, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { next?: { revalidate?: number } },
    ];
    expect(init.next?.revalidate).toBe(120);
  });

  it('HealthService.getReadiness calls /api/v1/health/ready with no-store', async () => {
    const mockReport = {
      status: 'ok' as const,
      service: 'api',
      time: '2026-11-28T00:00:00.000Z',
      checks: { redis: { status: 'up' as const, latencyMs: 2 } },
    };
    const fetchSpy = vi.fn().mockResolvedValue(mockReport);
    const service = new HealthService(fetchSpy);

    const report = await service.getReadiness();
    expect(report).toEqual(mockReport);
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/health/ready', { cache: 'no-store' });
  });
});
