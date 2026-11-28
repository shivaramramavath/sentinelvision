import mongoose, { Schema } from 'mongoose';
import { loadEnv } from '../libs/configuration/env.schema.js';
import {
  checkIndexDrift,
  type SchemaIndexTarget,
} from '../libs/infrastructure/database/index-drift.js';
import { OutboxMessageSchema } from '../libs/infrastructure/messaging/outbox/outbox.entity.js';

const migrationsSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    appliedAt: { type: Date, required: true },
    checksum: { type: String, required: true },
  },
  { collection: 'migrations' },
);

export const registeredSchemas: SchemaIndexTarget[] = [
  { collection: 'migrations', schema: migrationsSchema },
  { collection: 'outbox', schema: OutboxMessageSchema },
];

async function main(): Promise<void> {
  const [, , ...rest] = process.argv;
  const dbFlagIdx = rest.indexOf('--db');
  const overrideDb = dbFlagIdx >= 0 ? rest[dbFlagIdx + 1] : undefined;

  const config = loadEnv();
  const url = new URL(config.MONGODB_URI);
  if (overrideDb) {
    url.pathname = `/${overrideDb}`;
  }

  const conn = await mongoose
    .createConnection(url.toString(), { autoIndex: false })
    .asPromise();
  try {
    if (!conn.db) {
      throw new Error('MongoDB database handle unavailable');
    }
    const report = await checkIndexDrift(conn.db, registeredSchemas);
    if (!report.ok) {
      console.error('[migrate:drift] Index drift detected:');
      for (const diff of report.diffs) {
        console.error(`  - ${diff}`);
      }
      process.exit(1);
    }
    console.log(
      `[migrate:drift] OK (${registeredSchemas.length} schema(s) matched live DB indexes).`,
    );
  } finally {
    await conn.close();
  }
}

void main().catch((err: unknown) => {
  console.error(
    '[migrate:drift] Failed:',
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});
