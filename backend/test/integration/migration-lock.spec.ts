import mongoose, { type Connection } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { RedisMigrationLock } from '../../libs/infrastructure/database/migration.lock.js';
import { MongoMigrationRunner } from '../../libs/infrastructure/database/migration.runner.js';
import { baselineMigration } from '../../libs/infrastructure/database/migrations/0001-baseline.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Migration Redis lock (real Redis + MongoDB Atlas)', () => {
  const ns = createTestNamespace();
  let conn: Connection;
  let lock: RedisMigrationLock;
  const lockKey = `lock:migrate:${ns.runId}`;

  beforeAll(async () => {
    const cfg = loadEnv();
    lock = new RedisMigrationLock(cfg.REDIS_HOST, cfg.REDIS_PORT);
    const url = new URL(cfg.MONGODB_URI);
    url.pathname = `/${ns.mongoDb}`;
    conn = await mongoose
      .createConnection(url.toString(), { autoIndex: false })
      .asPromise();
  }, 30000);

  afterAll(async () => {
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
  }, 30000);

  it('allows only one concurrent migrate:up run to hold the lock and apply migrations once', async () => {
    const db = conn.db!;
    const runner = new MongoMigrationRunner(db, [baselineMigration]);

    const runWithLock = async (): Promise<string[]> => {
      const token = await lock.acquire(lockKey, 60000);
      if (!token) {
        throw new Error('LOCK_HELD');
      }
      try {
        return await runner.up();
      } finally {
        await lock.release(token, lockKey);
      }
    };

    const results = await Promise.allSettled([runWithLock(), runWithLock()]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect(fulfilled[0].value).toEqual(['0001-baseline']);

    const records = await db.collection('migrations').find({}).toArray();
    expect(records.length).toBe(1);
  }, 20000);
});
