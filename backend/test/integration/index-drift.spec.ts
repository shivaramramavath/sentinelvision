import mongoose, { Schema, type Connection } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { checkIndexDrift } from '../../libs/infrastructure/database/index-drift.js';
import { createIndexSafe } from '../../libs/infrastructure/database/migration.helpers.js';
import { createTestNamespace } from '../support/namespace.js';

describe('Index drift check (real MongoDB Atlas)', () => {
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

  it('passes when indexes match and fails when an extra index is added by hand', async () => {
    const db = conn.db!;
    const schema = new Schema({ code: { type: String } });
    schema.index({ code: 1 }, { unique: true });

    await createIndexSafe(db, 'drift_items', { code: 1 }, { unique: true });

    const clean = await checkIndexDrift(db, [
      { collection: 'drift_items', schema },
    ]);
    expect(clean.ok).toBe(true);
    expect(clean.diffs).toEqual([]);

    // Hand-added index not declared in schema
    await db
      .collection('drift_items')
      .createIndex({ extraField: 1 }, { name: 'manual_extra' });

    const drifted = await checkIndexDrift(db, [
      { collection: 'drift_items', schema },
    ]);
    expect(drifted.ok).toBe(false);
    expect(drifted.diffs.some((d) => d.includes('Extra in DB'))).toBe(true);
  }, 20000);
});
