import { describe, expect, it, vi } from 'vitest';
import { AnalyticsCacheListener } from '../../modules/analytics/application/listeners/analytics-cache.listener.js';
import { OverviewService } from '../../modules/analytics/application/services/overview.service.js';
import { GetActionQueueUseCase } from '../../modules/analytics/application/use-cases/get-action-queue.use-case.js';
import type { IOverviewProvider } from '../../modules/analytics/domain/interfaces/overview-provider.interface.js';
import { ANALYTICS_CACHE_KEYS } from '../../modules/analytics/infrastructure/cache/analytics-cache.keys.js';

describe('Phase 47: Analytics overview & cache invalidation', () => {
  it('OverviewService matches DB counts and caches with 15s TTL', async () => {
    const store = new Map<string, string>();
    const setCalls: Array<{ key: string; ttl: number }> = [];
    const redis = {
      get: vi.fn(async (key: string) => store.get(key) ?? null),
      set: vi.fn(async (key: string, val: string, _ex: string, ttl: number) => {
        store.set(key, val);
        setCalls.push({ key, ttl });
        return 'OK';
      }),
      del: vi.fn(async (key: string) => {
        store.delete(key);
        return 1;
      }),
    };

    let countCalls = 0;
    const connection = {
      db: {
        collection: vi.fn((name: string) => ({
          countDocuments: vi.fn(async (filter: Record<string, unknown>) => {
            countCalls += 1;
            if (name === 'cases') {
              return filter.priority === 'critical' ? 3 : 12;
            }
            if (name === 'sightings') return 5;
            if (name === 'cameras') {
              return filter.status === 'online' ? 8 : 10;
            }
            if (name === 'camera_devices') return 2;
            if (name === 'notifications') return 4;
            if (name === 'candidates') return 1;
            return 0;
          }),
        })),
      },
    };

    const service = new OverviewService(connection as never, redis as never);

    const first = await service.overview();
    expect(first).toEqual({
      openCases: 12,
      criticalCases: 3,
      pendingReviews: 5,
      onlineCameras: 8,
      totalCameras: 10,
      pendingDevices: 2,
      alertsToday: 4,
      failedEvidence: 1,
    });
    expect(countCalls).toBe(8);
    expect(setCalls).toEqual([
      { key: ANALYTICS_CACHE_KEYS.overviewKey, ttl: 15 },
    ]);

    const second = await service.overview();
    expect(second).toEqual(first);
    expect(countCalls).toBe(8);
  });

  it('AnalyticsCacheListener invalidates cache:analytics:overview', async () => {
    const store = new Map<string, string>([
      [ANALYTICS_CACHE_KEYS.overviewKey, JSON.stringify({ openCases: 1 })],
    ]);
    const redis = {
      del: vi.fn(async (key: string) => {
        store.delete(key);
        return 1;
      }),
    };

    const listener = new AnalyticsCacheListener(redis as never);
    await listener.invalidateOverview();

    expect(redis.del).toHaveBeenCalledWith(ANALYTICS_CACHE_KEYS.overviewKey);
    expect(store.has(ANALYTICS_CACHE_KEYS.overviewKey)).toBe(false);
  });

  it('GetActionQueueUseCase maps overview counts to action items', async () => {
    const provider: IOverviewProvider = {
      overview: vi.fn(async () => ({
        openCases: 10,
        criticalCases: 2,
        pendingReviews: 7,
        onlineCameras: 4,
        totalCameras: 5,
        pendingDevices: 3,
        alertsToday: 6,
        failedEvidence: 1,
      })),
    };

    const useCase = new GetActionQueueUseCase(provider);
    const items = await useCase.execute(undefined);

    expect(items).toEqual([
      {
        kind: 'pending_reviews',
        label: 'Pending reviews',
        count: 7,
        href: '/review',
      },
      {
        kind: 'pending_devices',
        label: 'Pending devices',
        count: 3,
        href: '/cameras',
      },
      {
        kind: 'failed_evidence',
        label: 'Failed evidence',
        count: 1,
        href: '/evidence',
      },
    ]);
  });
});
