import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

export interface AccessReviewReport {
  generatedAt: string;
  windowDays: number;
  byActor: Array<{ actorId: string; actions: number }>;
}

@Injectable()
export class AccessReviewService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async enforceConsentExpiry(now: Date = new Date()): Promise<number> {
    const db = this.connection.db;
    if (!db) return 0;
    const res = await db
      .collection('consent_records')
      .updateMany(
        { status: 'active', validTo: { $lte: now }, deletedAt: null },
        { $set: { status: 'expired' } },
      );
    if (res.modifiedCount > 0) {
      this.events.emit('compliance.consent.expired', {
        count: res.modifiedCount,
      });
    }
    return res.modifiedCount;
  }

  async generateMonthlyAccessReview(
    windowDays = 30,
  ): Promise<AccessReviewReport> {
    const db = this.connection.db;
    const since = new Date(Date.now() - windowDays * 86_400_000);
    const rows = db
      ? await db
          .collection('audit_ledger')
          .aggregate<{ _id: string; actions: number }>([
            { $match: { ts: { $gte: since } } },
            { $group: { _id: '$actorId', actions: { $sum: 1 } } },
            { $sort: { actions: -1 } },
            { $limit: 50 },
          ])
          .toArray()
      : [];

    return {
      generatedAt: new Date().toISOString(),
      windowDays,
      byActor: rows.map((r) => ({
        actorId: String(r._id ?? 'system'),
        actions: r.actions,
      })),
    };
  }
}
