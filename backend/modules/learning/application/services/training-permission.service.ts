import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { Types, type Connection } from 'mongoose';

@Injectable()
export class TrainingPermissionService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async setAllowTraining(params: {
    caseId: string;
    allowTraining: boolean;
    consentRef?: string;
    actorId: string;
  }): Promise<{ caseId: string; allowTraining: boolean; consentRef?: string }> {
    const db = this.connection.db;
    if (!db) {
      throw new NotFoundException('Database connection unavailable');
    }

    const filter = Types.ObjectId.isValid(params.caseId)
      ? { _id: new Types.ObjectId(params.caseId), deletedAt: null }
      : { caseNumber: params.caseId, deletedAt: null };

    const update: Record<string, unknown> = {
      allowTraining: params.allowTraining,
      trainingConsentRef: params.consentRef ?? null,
    };
    if (!params.allowTraining) {
      update.trainingWithdrawnAt = new Date();
    }

    const res = await db
      .collection('cases')
      .updateOne(filter, { $set: update });

    if (res.matchedCount === 0) {
      throw new NotFoundException(`Case ${params.caseId} not found`);
    }

    if (!params.allowTraining) {
      await db
        .collection('training_datasets')
        .updateMany(
          { caseIds: params.caseId, deletedAt: null },
          { $set: { deletedAt: new Date() } },
        );
    }

    this.events.emit('learning.permission.changed', {
      caseId: params.caseId,
      allowTraining: params.allowTraining,
      actorId: params.actorId,
    });

    return {
      caseId: params.caseId,
      allowTraining: params.allowTraining,
      consentRef: params.consentRef,
    };
  }

  async purgeExpiredAndWithdrawn(now = new Date()): Promise<number> {
    const db = this.connection.db;
    if (!db) return 0;

    const withdrawnCases = await db
      .collection('cases')
      .find({ allowTraining: false, trainingWithdrawnAt: { $ne: null } })
      .project({ _id: 1 })
      .toArray();
    const withdrawnIds = withdrawnCases.map((c) => String(c._id));

    const orClauses: Record<string, unknown>[] = [{ expiresAt: { $lte: now } }];
    if (withdrawnIds.length > 0) {
      orClauses.push({ caseIds: { $in: withdrawnIds } });
    }

    const res = await db
      .collection('training_datasets')
      .updateMany(
        { deletedAt: null, $or: orClauses },
        { $set: { deletedAt: now } },
      );

    return res.modifiedCount;
  }
}
