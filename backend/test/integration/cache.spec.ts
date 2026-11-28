import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { BaseListCacheService } from '../../libs/infrastructure/cache/base/base-list-cache.service.js';
import { BaseObjectCacheService } from '../../libs/infrastructure/cache/base/base-object-cache.service.js';
import { RedisCache } from '../../libs/infrastructure/cache/redis-cache.service.js';
import { createTestNamespace } from '../support/namespace.js';

class TestObjectCache extends BaseObjectCacheService<{
  id: string;
  name: string;
}> {
  protected readonly namespace: string;
  protected readonly ttlSec = 60;

  constructor(cache: RedisCache, ns: string) {
    super(cache);
    this.namespace = ns;
  }
}

class TestListCache extends BaseListCacheService<string[], { status: string }> {
  protected readonly namespace: string;
  protected readonly ttlSec = 60;

  constructor(cache: RedisCache, ns: string) {
    super(cache);
    this.namespace = ns;
  }
}

describe('RedisCache, BaseObjectCacheService, BaseListCacheService (real Redis)', () => {
  const ns = createTestNamespace();
  let redis: Redis;
  let cache: RedisCache;

  beforeAll(() => {
    const cfg = loadEnv();
    redis = new Redis({ host: cfg.REDIS_HOST, port: cfg.REDIS_PORT });
    cache = new RedisCache(redis);
  });

  afterAll(async () => {
    await cache.delByPrefix(`cache:${ns.runId}`);
    await redis.quit();
  });

  it('calls loader once under 50 concurrent remember() callers (stampede protection)', async () => {
    const objCache = new TestObjectCache(cache, ns.runId);
    let loadCalls = 0;

    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        objCache.getOrLoad('item-1', async () => {
          loadCalls++;
          await new Promise((r) => setTimeout(r, 30));
          return { id: 'item-1', name: 'Camera 1' };
        }),
      ),
    );

    expect(loadCalls).toBe(1);
    expect(results).toHaveLength(50);
    expect(results[0]).toEqual({ id: 'item-1', name: 'Camera 1' });

    await objCache.invalidate('item-1');
    expect(await objCache.get('item-1')).toBeNull();
  });

  it('invalidates list cache in O(1) by bumping version counter', async () => {
    const listCache = new TestListCache(cache, ns.runId);
    let version = 1;

    const first = await listCache.getOrLoad({ status: 'active' }, async () => [
      `v${version}`,
    ]);
    expect(first).toEqual(['v1']);

    version = 2;
    const cached = await listCache.getOrLoad({ status: 'active' }, async () => [
      `v${version}`,
    ]);
    expect(cached).toEqual(['v1']);

    await listCache.invalidateAll();
    const fresh = await listCache.getOrLoad({ status: 'active' }, async () => [
      `v${version}`,
    ]);
    expect(fresh).toEqual(['v2']);
  });
});
