import type { mongo } from 'mongoose';
import type { Db } from './migration.types.js';

export type IndexSpec = Record<string, 1 | -1>;

export interface SafeIndexOptions {
  name?: string;
  unique?: boolean;
  expireAfterSeconds?: number;
  partialFilterExpression?: Record<string, unknown>;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

function sameIndexSpec(
  existing: mongo.IndexDescription,
  targetKey: IndexSpec,
  opts: SafeIndexOptions,
): boolean {
  if (stableStringify(existing.key) !== stableStringify(targetKey))
    return false;
  if (Boolean(existing.unique) !== Boolean(opts.unique)) return false;
  if (
    (existing.expireAfterSeconds ?? undefined) !==
    (opts.expireAfterSeconds ?? undefined)
  ) {
    return false;
  }
  if (
    stableStringify(existing.partialFilterExpression ?? null) !==
    stableStringify(opts.partialFilterExpression ?? null)
  ) {
    return false;
  }
  return true;
}

export async function createIndexSafe(
  db: Db,
  collName: string,
  spec: IndexSpec,
  opts: SafeIndexOptions = {},
): Promise<boolean> {
  const exists = await db.listCollections({ name: collName }).hasNext();
  if (!exists) {
    await db.createCollection(collName);
  }

  const coll = db.collection(collName);
  const existingIndexes = await coll.listIndexes().toArray();
  const alreadyExists = existingIndexes.some((idx) =>
    sameIndexSpec(idx, spec, opts),
  );
  if (alreadyExists) {
    return false;
  }

  await coll.createIndex(spec, opts);
  return true;
}

export async function createTtlIndex(
  db: Db,
  collName: string,
  field: string,
  seconds: number,
): Promise<boolean> {
  return createIndexSafe(
    db,
    collName,
    { [field]: 1 },
    { expireAfterSeconds: seconds },
  );
}

export async function ensureValidator(
  db: Db,
  collName: string,
  jsonSchema: Record<string, unknown>,
): Promise<void> {
  const validator = { $jsonSchema: jsonSchema };
  const exists = await db.listCollections({ name: collName }).hasNext();
  if (!exists) {
    await db.createCollection(collName, { validator });
    return;
  }
  await db.command({ collMod: collName, validator });
}
