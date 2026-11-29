import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../domain/enums/candidate.enums.js';

@Schema({ timestamps: true, collection: 'candidates' })
export class Candidate {
  @Prop({ required: true, unique: true })
  eventId!: string;

  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop({ required: true })
  trackId!: string;

  @Prop({ required: true, index: true })
  cameraId!: string;

  @Prop({ required: true, index: true })
  ts!: Date;

  @Prop({ required: true })
  tsUtc!: Date;

  @Prop({ type: Object, default: null })
  location!: { lat: number; lng: number } | null;

  @Prop({ type: Object, default: {} })
  scores!: Record<string, number>;

  @Prop({ required: true, min: 0, max: 1 })
  probability!: number;

  @Prop({ required: true, enum: Object.values(Band) })
  band!: Band;

  @Prop({ type: [String], default: [] })
  modalities!: string[];

  @Prop({
    required: true,
    enum: Object.values(CandidateStatus),
    default: CandidateStatus.Pending,
    index: true,
  })
  status!: CandidateStatus;

  @Prop({
    required: true,
    enum: Object.values(EvidenceStatus),
    default: EvidenceStatus.Pending,
  })
  evidenceStatus!: EvidenceStatus;

  @Prop({ required: true })
  modelVersion!: string;

  @Prop({ type: Object, default: {} })
  explanation!: Record<string, unknown>;

  @Prop({ type: [String], default: [] })
  cropKeys!: string[];

  @Prop({ type: Object, default: null })
  verification!: Record<string, unknown> | null;

  @Prop({ type: String, default: null })
  sightingId!: string | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type CandidateDocument = HydratedDocument<Candidate> & {
  createdAt: Date;
  updatedAt: Date;
};

export const CandidateSchema = SchemaFactory.createForClass(Candidate);
CandidateSchema.index({ caseId: 1, ts: -1 });
CandidateSchema.index({ status: 1, band: -1, ts: -1 });
