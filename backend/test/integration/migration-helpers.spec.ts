import mongoose, { type Connection } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import {
  createIndexSafe,
  createTtlIndex,
  ensureValidator,
} from '../../libs/infrastructure/database/migration.helpers.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Migration helpers (real MongoDB Atlas)', () => {
  const ns = createTestNamespace();
  let conn: Connection;

  beforeAll(async () => {
    const cfg = loadEnv();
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

  it('creates indexes idempotently, creates TTL indexes, and applies validators', async () => {
    const db = conn.db!;
    const coll = 'helper_test';

    const first = await createIndexSafe(
      db,
      coll,
      { email: 1 },
      { unique: true, name: 'uq_email' },
    );
    const second = await createIndexSafe(
      db,
      coll,
      { email: 1 },
      { unique: true, name: 'uq_email' },
    );
    expect(first).toBe(true);
    expect(second).toBe(false);

    const ttlCreated = await createTtlIndex(db, coll, 'expiresAt', 3600);
    const ttlDuplicate = await createTtlIndex(db, coll, 'expiresAt', 3600);
    expect(ttlCreated).toBe(true);
    expect(ttlDuplicate).toBe(false);

    await ensureValidator(db, coll, {
      bsonType: 'object',
      required: ['email'],
      properties: { email: { bsonType: 'string' } },
    });

    await expect(
      db.collection(coll).insertOne({ email: 123 }),
    ).rejects.toThrow();
    await db.collection(coll).insertOne({ email: 'ok@example.com' });
  }, 20000);
});
