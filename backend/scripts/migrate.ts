import mongoose from 'mongoose';
import { loadEnv } from '../libs/configuration/env.schema.js';
import {
  MIGRATE_LOCK_KEY,
  MIGRATE_LOCK_TTL_MS,
  RedisMigrationLock,
} from '../libs/infrastructure/database/migration.lock.js';
import { MongoMigrationRunner } from '../libs/infrastructure/database/migration.runner.js';
import { migrations } from '../libs/infrastructure/database/migrations/index.js';

async function main(): Promise<void> {
  const [, , command = 'status', ...rest] = process.argv;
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
    const runner = new MongoMigrationRunner(conn.db, migrations);

    if (command === 'up') {
      const lock = new RedisMigrationLock(config.REDIS_HOST, config.REDIS_PORT);
      const token = await lock.acquire(MIGRATE_LOCK_KEY, MIGRATE_LOCK_TTL_MS);
      if (!token) {
        throw new Error(
          `Migration lock "${MIGRATE_LOCK_KEY}" is already held by another process.`,
        );
      }
      try {
        const applied = await runner.up();
        console.log(
          applied.length > 0
            ? `Applied: ${applied.join(', ')}`
            : 'No pending migrations.',
        );
      } finally {
        await lock.release(token, MIGRATE_LOCK_KEY);
      }
    } else if (command === 'down') {
      const stepsArg = rest.find(
        (arg, idx) => !arg.startsWith('--') && idx !== dbFlagIdx + 1,
      );
      const steps = stepsArg ? Number(stepsArg) : 1;
      const reverted = await runner.down(steps);
      console.log(
        reverted.length > 0
          ? `Reverted: ${reverted.join(', ')}`
          : 'No migrations to revert.',
      );
    } else if (command === 'status') {
      const items = await runner.status();
      if (items.length === 0) {
        console.log('No migrations registered.');
      } else {
        for (const item of items) {
          console.log(`${item.applied ? '[x]' : '[ ]'} ${item.name}`);
        }
      }
    } else {
      throw new Error(`Unknown migrate command: ${command}`);
    }
  } finally {
    await conn.close();
  }
}

void main().catch((err: unknown) => {
  console.error('[migrate] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
