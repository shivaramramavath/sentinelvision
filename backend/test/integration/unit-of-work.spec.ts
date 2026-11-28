import mongoose, { Schema, type Connection } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { MongoUnitOfWork } from '../../libs/infrastructure/database/transactions/mongo.unit-of-work.js';
import { createTestNamespace } from '../support/namespace.js';

describe('MongoUnitOfWork (real MongoDB Atlas transactions)', () => {
  const ns = createTestNamespace();
  let conn: Connection;
  let uow: MongoUnitOfWork;

  beforeAll(async () => {
    const cfg = loadEnv();
    const url = new URL(cfg.MONGODB_URI);
    url.pathname = `/${ns.mongoDb}`;
    conn = await mongoose
      .createConnection(url.toString(), { autoIndex: false })
      .asPromise();
    await conn.createCollection('uow_items');
    uow = new MongoUnitOfWork(conn);
  }, 30000);

  afterAll(async () => {
    if (conn) {
      await conn.dropDatabase();
      await conn.close();
    }
  }, 30000);

  it('commits on success and aborts on error', async () => {
    const model = conn.model(
      'UowItem',
      new Schema({ name: String }, { collection: 'uow_items' }),
    );

    await uow.run(async (ctx) => {
      await model.create([{ name: 'committed' }], {
        session: ctx.session as mongoose.ClientSession,
      });
    });

    await expect(
      uow.run(async (ctx) => {
        await model.create([{ name: 'rolled-back' }], {
          session: ctx.session as mongoose.ClientSession,
        });
        throw new Error('abort tx');
      }),
    ).rejects.toThrow(/abort tx/);

    const docs = await model.find({}).lean();
    expect(docs.map((d) => d.name)).toEqual(['committed']);
  }, 20000);
});
