import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { CONSENT_PURPOSE_MISSING_PERSON } from '../../domain/enums/consent.enums.js';

export type ConsentRecordDocument = HydratedDocument<ConsentRecord>;

@Schema({ collection: 'consent_records', timestamps: true })
export class ConsentRecord {
  @Prop({ type: String, required: true, index: true })
  cameraId!: string;

  @Prop({ type: String, required: true, trim: true })
  authorisationRef!: string;

  @Prop({ type: String, required: true, trim: true })
  owner!: string;

  @Prop({ type: String, default: CONSENT_PURPOSE_MISSING_PERSON })
  purpose!: string;

  @Prop({ type: String, required: true, trim: true })
  legalBasis!: string;

  @Prop({ type: Date, required: true })
  validFrom!: Date;

  @Prop({ type: Date, required: true })
  validTo!: Date;

  @Prop({ type: Boolean, default: false })
  signageConfirmed!: boolean;

  @Prop({ type: String })
  notes?: string;

  @Prop({ type: Date })
  revokedAt?: Date;

  @Prop({ type: String })
  revokedBy?: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ConsentRecordSchema = SchemaFactory.createForClass(ConsentRecord);

ConsentRecordSchema.index({ cameraId: 1, validTo: -1 });
ConsentRecordSchema.index({ deletedAt: 1 });
