import { Redis } from 'ioredis';
import mongoose, { type Connection } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { RedisCache } from '../../libs/infrastructure/cache/redis-cache.service.js';
import { MongoUnitOfWork } from '../../libs/infrastructure/database/transactions/mongo.unit-of-work.js';
import type { IOutboxDispatcher } from '../../libs/infrastructure/messaging/outbox/dispatchers/outbox-dispatcher.interface.js';
import {
  OutboxMessage,
  OutboxMessageSchema,
  type OutboxMessageDocument,
} from '../../libs/infrastructure/messaging/outbox/outbox.entity.js';
import { OutboxPublisher } from '../../libs/infrastructure/messaging/outbox/outbox.publisher.js';
import { OutboxRelay } from '../../libs/infrastructure/messaging/outbox/outbox.relay.js';
import { OutboxRepository } from '../../libs/infrastructure/messaging/outbox/outbox.repository.js';
import { RedisLock } from '../../libs/infrastructure/redis/redis-lock.service.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Outbox delivery guarantees (real MongoDB Atlas + Redis)', () => {
  const ns = createTestNamespace();
  const cfg = loadEnv();
  let conn: Connection;
  let redis: Redis;
  let cache: RedisCache;
  let lock: RedisLock;
  let uow: MongoUnitOfWork;
  let repo: OutboxRepository;
  let publisher: OutboxPublisher;
  let model: mongoose.Model<OutboxMessageDocument>;

  beforeAll(async () => {
    const url = new URL(cfg.MONGODB_URI);
    url.pathname = `/${ns.mongoDb}`;
    conn = await mongoose
      .createConnection(url.toString(), { autoIndex: false })
      .asPromise();
    await conn.createCollection('outbox');
    model = conn.model<OutboxMessageDocument>(
      OutboxMessage.name,
      OutboxMessageSchema,
    );
    uow = new MongoUnitOfWork(conn);
    repo = new OutboxRepository(model);
    publisher = new OutboxPublisher(repo);

    redis = new Redis({ host: cfg.REDIS_HOST, port: cfg.REDIS_PORT });
    cache = new RedisCache(redis);
    lock = new RedisLock(redis);
  }, 30000);

  afterAll(async () => {
    await cache.delByPrefix(`evt:${ns.runId}:`);
    await redis.quit();
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
  }, 30000);

  beforeEach(async () => {
    await model.deleteMany({});
  });

  it('delivers committed outbox message once to idempotent consumer', async () => {
    const delivered: string[] = [];
    const idempotentDispatcher: IOutboxDispatcher = {
      type: 'domain.event',
      dispatch: async (msg) => {
        const firstTime = await cache.setNx(
          `evt:${ns.runId}:${msg.messageId}`,
          '1',
          60,
        );
        if (firstTime) {
          delivered.push(msg.messageId);
        }
      },
    };

    const relay = new OutboxRelay(cfg, repo, [idempotentDispatcher], lock);

    await uow.run(async (ctx) => {
      await publisher.add(
        {
          messageId: `${ns.runId}-msg-1`,
          type: 'domain.event',
          destination: 'case.created',
          payload: { caseId: 'c1' },
        },
        ctx,
      );
    });

    const count = await relay.processBatch(10);
    expect(count).toBe(1);
    expect(delivered).toEqual([`${ns.runId}-msg-1`]);
  }, 20000);

  it('never double-sends when two worker relays race on the same database', async () => {
    const sentIds: string[] = [];
    const dispatcher: IOutboxDispatcher = {
      type: 'domain.event',
      dispatch: async (msg) => {
        await new Promise((r) => setTimeout(r, 10));
        sentIds.push(msg.messageId);
      },
    };

    const relayA = new OutboxRelay(cfg, repo, [dispatcher], lock);
    const relayB = new OutboxRelay(cfg, repo, [dispatcher], lock);

    for (let i = 0; i < 5; i++) {
      await publisher.add({
        messageId: `${ns.runId}-race-${i}`,
        type: 'domain.event',
        destination: 'case.updated',
        payload: { i },
      });
    }

    const [a, b] = await Promise.all([
      relayA.processBatch(10),
      relayB.processBatch(10),
    ]);
    expect(a + b).toBe(5);
    expect(new Set(sentIds).size).toBe(5);
  }, 20000);

  it('reclaims stale claimed rows after a worker crash/restart', async () => {
    const delivered: string[] = [];
    const relay = new OutboxRelay(
      cfg,
      repo,
      [
        {
          type: 'domain.event',
          dispatch: async (msg) => {
            delivered.push(msg.messageId);
          },
        },
      ],
      lock,
    );

    await model.create({
      messageId: `${ns.runId}-stale-1`,
      type: 'domain.event',
      destination: 'case.updated',
      payload: {},
      state: 'claimed',
      claimedBy: 'dead-worker',
      claimedAt: new Date(Date.now() - 120_000),
      attempts: 0,
    });

    const count = await relay.processBatch(10, 5, 1000);
    expect(count).toBe(1);
    expect(delivered).toEqual([`${ns.runId}-stale-1`]);
  }, 20000);

  it('marks permanently failing messages as failed and exports metrics', async () => {
    const failingDispatcher: IOutboxDispatcher = {
      type: 'domain.event',
      dispatch: async () => {
        throw new Error('downstream unavailable');
      },
    };

    const relay = new OutboxRelay(cfg, repo, [failingDispatcher], lock);

    await publisher.add({
      messageId: `${ns.runId}-fail-1`,
      type: 'domain.event',
      destination: 'case.updated',
      payload: {},
    });

    // Attempt 1 -> scheduled retry
    await relay.processBatch(10, 2);
    // Force due immediately for attempt 2
    await model.updateOne(
      { messageId: `${ns.runId}-fail-1` },
      { $set: { nextAttemptAt: new Date(Date.now() - 1000) } },
    );
    // Attempt 2 -> permanently failed
    await relay.processBatch(10, 2);

    const row = await model.findOne({ messageId: `${ns.runId}-fail-1` }).lean();
    expect(row?.state).toBe('failed');
    expect(row?.attempts).toBe(2);

    const metrics = await relay.getMetrics();
    expect(metrics.failedCount).toBe(1);
    expect(metrics.pendingCount).toBe(0);
  }, 20000);
});
