import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model, Types } from 'mongoose';
import type { TxContext } from '../../database/transactions/unit-of-work.interface.js';
import {
  type OutboxInput,
  OutboxMessage,
  type OutboxMessageDocument,
} from './outbox.entity.js';

export interface OutboxMetrics {
  pendingCount: number;
  oldestPendingAgeMs: number;
  failedCount: number;
}

@Injectable()
export class OutboxRepository {
  constructor(
    @InjectModel(OutboxMessage.name)
    private readonly model: Model<OutboxMessageDocument>,
  ) {}

  async insert(msg: OutboxInput, ctx?: TxContext): Promise<void> {
    const session = ctx?.session as ClientSession | undefined;
    const doc = new this.model({
      messageId: msg.messageId,
      type: msg.type,
      destination: msg.destination,
      payload: msg.payload,
      state: 'pending',
      attempts: 0,
      nextAttemptAt: new Date(),
    });
    await doc.save(session ? { session } : undefined);
  }

  async reclaimStaleClaims(staleBefore: Date): Promise<number> {
    const res = await this.model
      .updateMany(
        { state: 'claimed', claimedAt: { $lt: staleBefore } },
        {
          $set: {
            state: 'pending',
            claimedBy: undefined,
            claimedAt: undefined,
          },
        },
      )
      .exec();
    return res.modifiedCount;
  }

  async claimNext(
    workerId: string,
    now = new Date(),
  ): Promise<OutboxMessageDocument | null> {
    return this.model
      .findOneAndUpdate(
        {
          state: 'pending',
          $or: [
            { nextAttemptAt: { $lte: now } },
            { nextAttemptAt: { $exists: false } },
          ],
        },
        {
          $set: {
            state: 'claimed',
            claimedBy: workerId,
            claimedAt: now,
          },
        },
        {
          sort: { nextAttemptAt: 1, createdAt: 1 },
          returnDocument: 'after',
        },
      )
      .exec();
  }

  async markSent(id: Types.ObjectId | string): Promise<void> {
    await this.model
      .updateOne(
        { _id: id },
        {
          $set: {
            state: 'sent',
            sentAt: new Date(),
            claimedBy: undefined,
            claimedAt: undefined,
          },
        },
      )
      .exec();
  }

  async scheduleRetry(
    id: Types.ObjectId | string,
    attempts: number,
    nextAttemptAt: Date,
    lastError: string,
  ): Promise<void> {
    await this.model
      .updateOne(
        { _id: id },
        {
          $set: {
            state: 'pending',
            attempts,
            nextAttemptAt,
            lastError,
            claimedBy: undefined,
            claimedAt: undefined,
          },
        },
      )
      .exec();
  }

  async markFailed(
    id: Types.ObjectId | string,
    attempts: number,
    lastError: string,
  ): Promise<void> {
    await this.model
      .updateOne(
        { _id: id },
        {
          $set: {
            state: 'failed',
            attempts,
            lastError,
            claimedBy: undefined,
            claimedAt: undefined,
          },
        },
      )
      .exec();
  }

  async getMetrics(): Promise<OutboxMetrics> {
    const [pendingCount, failedCount, oldestPending] = await Promise.all([
      this.model.countDocuments({ state: 'pending' }).exec(),
      this.model.countDocuments({ state: 'failed' }).exec(),
      this.model
        .findOne({ state: 'pending' }, { createdAt: 1 })
        .sort({ createdAt: 1 })
        .lean<{ createdAt?: Date }>()
        .exec(),
    ]);

    const oldestPendingAgeMs = oldestPending?.createdAt
      ? Math.max(0, Date.now() - new Date(oldestPending.createdAt).getTime())
      : 0;

    return { pendingCount, oldestPendingAgeMs, failedCount };
  }
}
