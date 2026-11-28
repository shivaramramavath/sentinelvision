import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type {
  AuditEntryRecord,
  AuditQuery,
  PaginatedAudit,
} from '../../domain/entities/audit-entry.entity.js';
import type { IAuditRepository } from '../../domain/interfaces/audit-entry-repository.interface.js';
import {
  AuditEntry,
  type AuditEntryDocument,
} from '../schemas/audit-entry.schema.js';

function toRecord(doc: AuditEntry): AuditEntryRecord {
  return {
    seq: doc.seq,
    type: doc.type,
    ...(doc.actorId !== undefined ? { actorId: doc.actorId } : {}),
    ...(doc.subjectType !== undefined ? { subjectType: doc.subjectType } : {}),
    ...(doc.subjectId !== undefined ? { subjectId: doc.subjectId } : {}),
    payload: doc.payload ?? {},
    ts: doc.ts instanceof Date ? doc.ts : new Date(doc.ts),
    prevHash: doc.prevHash,
    hash: doc.hash,
    hashVersion: doc.hashVersion ?? 1,
  };
}

@Injectable()
export class AuditRepository implements IAuditRepository {
  constructor(
    @InjectModel(AuditEntry.name)
    private readonly model: Model<AuditEntryDocument>,
  ) {}

  async append(entry: AuditEntryRecord): Promise<void> {
    await this.model.create(entry);
  }

  async last(): Promise<AuditEntryRecord | null> {
    const doc = await this.model
      .findOne()
      .sort({ seq: -1 })
      .lean<AuditEntry>()
      .exec();
    return doc ? toRecord(doc) : null;
  }

  async *stream(
    fromSeq?: number,
    toSeq?: number,
  ): AsyncIterable<AuditEntryRecord> {
    const filter: Record<string, unknown> = {};
    if (fromSeq !== undefined || toSeq !== undefined) {
      const seqRange: Record<string, number> = {};
      if (fromSeq !== undefined) seqRange.$gte = fromSeq;
      if (toSeq !== undefined) seqRange.$lte = toSeq;
      filter.seq = seqRange;
    }

    const cursor = this.model
      .find(filter)
      .sort({ seq: 1 })
      .lean<AuditEntry>()
      .cursor();

    for await (const doc of cursor) {
      yield toRecord(doc);
    }
  }

  async search(query: AuditQuery): Promise<PaginatedAudit> {
    const filter: Record<string, unknown> = {};
    if (query.type) filter.type = query.type;
    if (query.actorId) filter.actorId = query.actorId;
    if (query.subjectType) filter.subjectType = query.subjectType;
    if (query.subjectId) filter.subjectId = query.subjectId;
    if (query.from || query.to) {
      const tsRange: Record<string, Date> = {};
      if (query.from) tsRange.$gte = query.from;
      if (query.to) tsRange.$lte = query.to;
      filter.ts = tsRange;
    }

    const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
    const offset = Math.max(query.offset ?? 0, 0);

    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ seq: -1 })
        .skip(offset)
        .limit(limit)
        .lean<AuditEntry[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toRecord),
      total,
      limit,
      offset,
    };
  }
}
