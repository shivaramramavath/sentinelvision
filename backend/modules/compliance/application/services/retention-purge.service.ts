import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { createHash } from 'node:crypto';
import type { Connection } from 'mongoose';
import { RETENTION_POLICY } from '../../compliance.tokens.js';
import { DataClass } from '../../domain/enums/data-class.enum.js';
import type {
  IRetentionPolicy,
  PurgeResult,
} from '../../domain/interfaces/retention-policy.interface.js';

@Injectable()
export class RetentionPurgeService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(RETENTION_POLICY) private readonly policy: IRetentionPolicy,
    private readonly events: EventEmitter2,
  ) {}

  async purgeAll(now: Date = new Date()): Promise<PurgeResult[]> {
    const db = this.connection.db;
    if (!db) return [];

    const heldCases = await db
      .collection('cases')
      .find({ legalHold: true })
      .project({ _id: 1 })
      .toArray();
    const heldIds = heldCases.map((c) => String(c._id));

    const results: PurgeResult[] = [];
    const targets: Array<{
      dataClass: DataClass;
      collection: string;
      dateField: string;
      caseScoped: boolean;
    }> = [
      {
        dataClass: DataClass.Evidence,
        collection: 'evidence',
        dateField: 'createdAt',
        caseScoped: true,
      },
      {
        dataClass: DataClass.Sightings,
        collection: 'sightings',
        dateField: 'createdAt',
        caseScoped: true,
      },
      {
        dataClass: DataClass.Candidates,
        collection: 'candidates',
        dateField: 'createdAt',
        caseScoped: true,
      },
      {
        dataClass: DataClass.Notifications,
        collection: 'notifications',
        dateField: 'createdAt',
        caseScoped: false,
      },
      {
        dataClass: DataClass.Reports,
        collection: 'reports',
        dateField: 'createdAt',
        caseScoped: true,
      },
      {
        dataClass: DataClass.TrainingData,
        collection: 'training_datasets',
        dateField: 'expiresAt',
        caseScoped: false,
      },
    ];

    for (const target of targets) {
      const cutoff = this.policy.cutoffFor(target.dataClass, now);
      const filter: Record<string, unknown> = {
        [target.dateField]: { $lte: cutoff },
        deletedAt: null,
      };
      let skippedHeld = 0;
      if (target.caseScoped && heldIds.length > 0) {
        skippedHeld = await db
          .collection(target.collection)
          .countDocuments({ ...filter, caseId: { $in: heldIds } });
        filter.caseId = { $nin: heldIds };
      }

      const toDelete = await db
        .collection(target.collection)
        .find(filter)
        .project({ _id: 1 })
        .toArray();
      const ids = toDelete.map((d) => String(d._id));

      let deleted = 0;
      if (ids.length > 0) {
        const res = await db
          .collection(target.collection)
          .updateMany(filter, { $set: { deletedAt: now } });
        deleted = res.modifiedCount;
      }

      const idsHash = createHash('sha256')
        .update(JSON.stringify(ids))
        .digest('hex');

      const result: PurgeResult = {
        dataClass: target.dataClass,
        deleted,
        skippedHeld,
        idsHash,
      };
      results.push(result);
      this.events.emit('compliance.retention.purged', result);
    }

    return results;
  }
}
