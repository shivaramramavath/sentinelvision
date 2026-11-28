import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { RedisLock } from '../../libs/infrastructure/redis/redis-lock.service.js';
import { createTestNamespace } from '../support/namespace.js';

describe('RedisLock (real Redis)', () => {
  const ns = createTestNamespace();
  let redis: Redis;
  let lock: RedisLock;

  beforeAll(() => {
    const cfg = loadEnv();
    redis = new Redis({ host: cfg.REDIS_HOST, port: cfg.REDIS_PORT });
    lock = new RedisLock(redis);
  });

  afterAll(async () => {
    await redis.quit();
  });

  it('prevents two clients from holding the same lock and frees after expiry', async () => {
    const name = `${ns.runId}:cron`;
    const first = await lock.acquire(name, 200);
    expect(first).not.toBeNull();

    const second = await lock.acquire(name, 200);
    expect(second).toBeNull();

    // Wait for TTL expiry
    await new Promise((r) => setTimeout(r, 250));
    const afterExpiry = await lock.acquire(name, 500);
    expect(afterExpiry).not.toBeNull();
    expect(await afterExpiry!.extend(500)).toBe(true);
    await afterExpiry!.release();
  });
});
