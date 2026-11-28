import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { AuditEventType } from '../../domain/enums/audit-event-type.enum.js';

export type AuditEntryDocument = HydratedDocument<AuditEntry>;

@Schema({ collection: 'audit_ledger', timestamps: false })
export class AuditEntry {
  @Prop({ required: true, unique: true })
  seq!: number;

  @Prop({ required: true, type: String, enum: AuditEventType, index: true })
  type!: AuditEventType;

  @Prop({ type: String })
  actorId?: string;

  @Prop({ type: String })
  subjectType?: string;

  @Prop({ type: String })
  subjectId?: string;

  @Prop({ type: Object, default: {} })
  payload!: Record<string, unknown>;

  @Prop({ required: true, type: Date })
  ts!: Date;

  @Prop({ required: true, type: String })
  prevHash!: string;

  @Prop({ required: true, type: String })
  hash!: string;

  @Prop({ type: Number, default: 1 })
  hashVersion?: number;
}

export const AuditEntrySchema = SchemaFactory.createForClass(AuditEntry);

AuditEntrySchema.index({ seq: 1 }, { unique: true, name: 'uq_seq' });
AuditEntrySchema.index({ type: 1, ts: -1 }, { name: 'idx_type_ts' });
AuditEntrySchema.index({ actorId: 1, ts: -1 }, { name: 'idx_actor_ts' });
AuditEntrySchema.index(
  { subjectType: 1, subjectId: 1, ts: -1 },
  { name: 'idx_subject_ts' },
);
