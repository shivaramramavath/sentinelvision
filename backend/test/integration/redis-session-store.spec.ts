import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Redis } from 'ioredis';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { RedisSessionStore } from '../../modules/auth/infrastructure/security/redis-session.store.js';
import { createTestNamespace } from '../support/namespace.js';

describe('RedisSessionStore (real Redis)', () => {
  const ns = createTestNamespace();
  let redis: Redis;
  let store: RedisSessionStore;

  beforeAll(() => {
    redis = new Redis({
      host: process.env.REDIS_HOST ?? '127.0.0.1',
      port: Number(process.env.REDIS_PORT ?? 6379),
      db: 15,
      keyPrefix: ns.redisPrefix,
    });
    store = new RedisSessionStore(redis, {
      REFRESH_TTL_SEC: 604800,
    } as AppConfig);
  });

  afterAll(async () => {
    await redis.quit();
    await ns.cleanup();
  });

  it('creates, finds by refreshHash, rotates, lists, and deletes sessions', async () => {
    const userId = `u-${ns.runId}`;
    await store.create({
      userId,
      sid: 'sid-1',
      family: 'fam-1',
      refreshHash: 'hash-1',
      deviceLabel: 'Chrome on Windows',
      ip: '127.0.0.1',
      userAgent: 'vitest',
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      aud: 'web',
    });

    expect((await store.get(userId, 'sid-1'))?.refreshHash).toBe('hash-1');
    expect((await store.findByRefreshHash('hash-1'))?.sid).toBe('sid-1');

    const rotated = await store.rotate(userId, 'sid-1', 'hash-2');
    expect(rotated?.refreshHash).toBe('hash-2');
    expect(rotated?.prevRefreshHash).toBe('hash-1');
    expect(await store.findByRefreshHash('hash-1')).toBeNull();
    expect((await store.findByRefreshHash('hash-2'))?.sid).toBe('sid-1');

    const list = await store.listByUser(userId);
    expect(list).toHaveLength(1);

    await store.delete(userId, 'sid-1');
    expect(await store.get(userId, 'sid-1')).toBeNull();
    expect(await store.listByUser(userId)).toEqual([]);
  });
});
