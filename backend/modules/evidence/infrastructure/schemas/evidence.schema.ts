import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { EvidenceKind } from '../../domain/enums/evidence.enums.js';

@Schema({ timestamps: true, collection: 'evidence' })
export class Evidence {
  @Prop({ required: true, index: true })
  candidateId!: string;

  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop({ required: true, enum: Object.values(EvidenceKind) })
  kind!: EvidenceKind;

  @Prop({ required: true })
  publicId!: string;

  @Prop({ required: true })
  sha256!: string;

  @Prop({ type: Number, default: null })
  ledgerSeq!: number | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type EvidenceDocument = HydratedDocument<Evidence> & {
  createdAt: Date;
  updatedAt: Date;
};

export const EvidenceSchema = SchemaFactory.createForClass(Evidence);
EvidenceSchema.index({ candidateId: 1, kind: 1 });
