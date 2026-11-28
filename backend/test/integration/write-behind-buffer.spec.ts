import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { CacheKeys } from '../../libs/infrastructure/cache/constants/cache-keys.js';
import { WriteBehindBuffer } from '../../libs/infrastructure/messaging/write-behind.buffer.js';
import { createTestNamespace } from '../support/namespace.js';

describe('WriteBehindBuffer (real Redis)', () => {
  const ns = createTestNamespace();
  let redis: Redis;
  let buffer: WriteBehindBuffer;

  beforeAll(() => {
    const cfg = loadEnv();
    redis = new Redis({ host: cfg.REDIS_HOST, port: cfg.REDIS_PORT });
    buffer = new WriteBehindBuffer(redis);
  });

  afterAll(async () => {
    await redis.del(
      CacheKeys.buffer(`${ns.runId}:hits`),
      `${CacheKeys.buffer(`${ns.runId}:hits`)}:processing`,
      CacheKeys.buffer(`${ns.runId}:crash`),
      `${CacheKeys.buffer(`${ns.runId}:crash`)}:processing`,
    );
    await redis.quit();
  });

  it('accumulates 100 increments and drains them as one update', async () => {
    const name = `${ns.runId}:hits`;
    await Promise.all(
      Array.from({ length: 100 }, () => buffer.add(name, 'cam-1', 1)),
    );

    let drainCalls = 0;
    let drainedEntries: Record<string, string> = {};
    const count = await buffer.drain(name, async (entries) => {
      drainCalls++;
      drainedEntries = entries;
    });

    expect(count).toBe(1);
    expect(drainCalls).toBe(1);
    expect(drainedEntries['cam-1']).toBe('100');

    // Second drain is empty
    expect(await buffer.drain(name, async () => {})).toBe(0);
  });

  it('preserves data on crash during drain and recovers on next drain', async () => {
    const name = `${ns.runId}:crash`;
    await buffer.add(name, 'cam-2', 5);

    await expect(
      buffer.drain(name, async () => {
        throw new Error('simulated DB crash');
      }),
    ).rejects.toThrow(/simulated DB crash/);

    let recovered: Record<string, string> = {};
    const count = await buffer.drain(name, async (entries) => {
      recovered = entries;
    });

    expect(count).toBe(1);
    expect(recovered['cam-2']).toBe('5');
  });
});
