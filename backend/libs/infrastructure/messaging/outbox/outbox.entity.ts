import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { TxContext } from '../../database/transactions/unit-of-work.interface.js';

export const OUTBOX = Symbol('OUTBOX');

export type OutboxType = 'domain.event' | 'queue.job' | 'kafka.event';
export type OutboxState = 'pending' | 'claimed' | 'sent' | 'failed';

export interface OutboxInput {
  messageId: string;
  type: OutboxType;
  destination: string;
  payload: Record<string, unknown>;
}

export interface IOutbox {
  add(msg: OutboxInput, ctx?: TxContext): Promise<void>;
}

@Schema({ timestamps: true, collection: 'outbox' })
export class OutboxMessage {
  @Prop({ required: true })
  messageId: string;

  @Prop({
    type: String,
    required: true,
    enum: ['domain.event', 'queue.job', 'kafka.event'],
  })
  type: OutboxType;

  @Prop({ required: true })
  destination: string;

  @Prop({ type: Object, required: true })
  payload: Record<string, unknown>;

  @Prop({
    type: String,
    required: true,
    enum: ['pending', 'claimed', 'sent', 'failed'],
    default: 'pending',
  })
  state: OutboxState;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ type: Date })
  nextAttemptAt?: Date;

  @Prop({ type: String })
  claimedBy?: string;

  @Prop({ type: Date })
  claimedAt?: Date;

  @Prop({ type: Date })
  sentAt?: Date;

  @Prop({ type: String })
  lastError?: string;
}

export type OutboxMessageDocument = HydratedDocument<OutboxMessage>;
export const OutboxMessageSchema = SchemaFactory.createForClass(OutboxMessage);

OutboxMessageSchema.index({ messageId: 1 }, { unique: true });
OutboxMessageSchema.index({ state: 1, nextAttemptAt: 1 });
OutboxMessageSchema.index({ sentAt: 1 }, { expireAfterSeconds: 604800 });
