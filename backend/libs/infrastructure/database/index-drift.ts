import type { Schema } from 'mongoose';
import type { Db } from './migration.types.js';

export interface SchemaIndexTarget {
  collection: string;
  schema: Schema;
}

export interface NormalizedIndex {
  key: Record<string, unknown>;
  unique: boolean;
  expireAfterSeconds?: number;
  partialFilterExpression?: Record<string, unknown>;
}

export interface DriftReport {
  ok: boolean;
  diffs: string[];
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
}

function normalizeIndex(
  key: Record<string, unknown>,
  opts: Record<string, unknown> = {},
): NormalizedIndex {
  const norm: NormalizedIndex = {
    key,
    unique: Boolean(opts.unique),
  };
  if (typeof opts.expireAfterSeconds === 'number') {
    norm.expireAfterSeconds = opts.expireAfterSeconds;
  }
  if (
    opts.partialFilterExpression &&
    typeof opts.partialFilterExpression === 'object'
  ) {
    norm.partialFilterExpression = opts.partialFilterExpression as Record<
      string,
      unknown
    >;
  }
  return norm;
}

function signature(idx: NormalizedIndex): string {
  return stableStringify(idx);
}

export async function checkIndexDrift(
  db: Db,
  targets: SchemaIndexTarget[],
): Promise<DriftReport> {
  const diffs: string[] = [];

  for (const target of targets) {
    const declared = target.schema
      .indexes()
      .map(([spec, opts]) =>
        normalizeIndex(
          spec as Record<string, unknown>,
          opts as Record<string, unknown>,
        ),
      );

    const collExists = await db
      .listCollections({ name: target.collection })
      .hasNext();
    const liveRaw = collExists
      ? await db.collection(target.collection).listIndexes().toArray()
      : [];
    const live = liveRaw
      .filter((idx) => idx.name !== '_id_')
      .map((idx) =>
        normalizeIndex(idx.key as Record<string, unknown>, {
          unique: idx.unique,
          expireAfterSeconds: idx.expireAfterSeconds,
          partialFilterExpression: idx.partialFilterExpression,
        }),
      );

    const declaredMap = new Map(declared.map((d) => [signature(d), d]));
    const liveMap = new Map(live.map((l) => [signature(l), l]));

    for (const [sig, idx] of declaredMap) {
      if (!liveMap.has(sig)) {
        diffs.push(
          `[${target.collection}] Missing in DB: ${JSON.stringify(idx)}`,
        );
      }
    }
    for (const [sig, idx] of liveMap) {
      if (!declaredMap.has(sig)) {
        diffs.push(
          `[${target.collection}] Extra in DB: ${JSON.stringify(idx)}`,
        );
      }
    }
  }

  return { ok: diffs.length === 0, diffs };
}
