import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  ILedgerHasher,
  LedgerHashInput,
} from '../../domain/interfaces/audit-entry-repository.interface.js';

function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      const val = obj[key];
      if (val !== undefined) {
        sorted[key] = canonicalizeValue(val);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

@Injectable()
export class LedgerHasher implements ILedgerHasher {
  readonly genesisPrevHash = '0'.repeat(64);

  hash(prevHash: string, entry: LedgerHashInput): string {
    const tsIso = (
      entry.ts instanceof Date ? entry.ts : new Date(entry.ts)
    ).toISOString();

    const json = canonicalJson({
      seq: entry.seq,
      type: entry.type,
      ...(entry.actorId !== undefined ? { actorId: entry.actorId } : {}),
      ...(entry.subjectType !== undefined
        ? { subjectType: entry.subjectType }
        : {}),
      ...(entry.subjectId !== undefined ? { subjectId: entry.subjectId } : {}),
      payload: entry.payload ?? {},
    });

    return createHash('sha256')
      .update(`${prevHash}|${json}|${tsIso}`)
      .digest('hex');
  }
}
