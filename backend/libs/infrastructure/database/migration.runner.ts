import crypto from 'node:crypto';
import { Umzug, type UmzugStorage } from 'umzug';
import type { Db, IMigrationRunner, Migration } from './migration.types.js';

interface MigrationRecord {
  name: string;
  appliedAt: Date;
  checksum: string;
}

function computeChecksum(migration: Migration): string {
  const source = `${migration.name}:${migration.up.toString()}:${migration.down.toString()}`;
  return crypto.createHash('sha256').update(source).digest('hex');
}

class MongoMigrationStorage implements UmzugStorage<Db> {
  constructor(
    private readonly db: Db,
    private readonly checksums: Map<string, string>,
  ) {}

  async logMigration({ name }: { name: string }): Promise<void> {
    await this.db.collection<MigrationRecord>('migrations').updateOne(
      { name },
      {
        $setOnInsert: {
          name,
          appliedAt: new Date(),
          checksum: this.checksums.get(name) ?? '',
        },
      },
      { upsert: true },
    );
  }

  async unlogMigration({ name }: { name: string }): Promise<void> {
    await this.db.collection<MigrationRecord>('migrations').deleteOne({ name });
  }

  async executed(): Promise<string[]> {
    const exists = await this.db
      .listCollections({ name: 'migrations' })
      .hasNext();
    if (!exists) return [];
    const docs = await this.db
      .collection<MigrationRecord>('migrations')
      .find({}, { projection: { name: 1 }, sort: { name: 1 } })
      .toArray();
    return docs.map((d) => d.name);
  }
}

export class MongoMigrationRunner implements IMigrationRunner {
  private readonly umzug: Umzug<Db>;
  private readonly migrationList: Migration[];

  constructor(
    private readonly db: Db,
    migrationList: Migration[],
  ) {
    this.migrationList = migrationList;
    const checksums = new Map<string, string>();
    for (const m of migrationList) {
      checksums.set(m.name, computeChecksum(m));
    }

    this.umzug = new Umzug<Db>({
      migrations: migrationList.map((m) => ({
        name: m.name,
        up: async ({ context }) => m.up(context),
        down: async ({ context }) => m.down(context),
      })),
      context: db,
      storage: new MongoMigrationStorage(db, checksums),
      logger: undefined,
    });
  }

  async up(): Promise<string[]> {
    const executed = await this.umzug.up();
    return executed.map((m) => m.name);
  }

  async down(steps = 1): Promise<string[]> {
    const executed = await this.umzug.down({ step: steps });
    return executed.map((m) => m.name);
  }

  async status(): Promise<{ name: string; applied: boolean }[]> {
    const executed = new Set((await this.umzug.executed()).map((m) => m.name));
    return this.migrationList.map((m) => ({
      name: m.name,
      applied: executed.has(m.name),
    }));
  }
}
