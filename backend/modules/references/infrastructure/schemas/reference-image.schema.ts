import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  EnrollmentStatus,
  ReferenceSource,
  type ReferenceModality,
} from '../../domain/enums/reference.enums.js';

export type ReferenceImageDocument = HydratedDocument<ReferenceImage>;

@Schema({ collection: 'reference_images', timestamps: true })
export class ReferenceImage {
  @Prop({ type: String, required: true, index: true })
  caseId!: string;

  @Prop({ type: String, required: true })
  publicId!: string;

  @Prop({ type: String, required: true })
  sha256!: string;

  @Prop({ type: Number, required: true })
  width!: number;

  @Prop({ type: Number, required: true })
  height!: number;

  @Prop({ type: Number, required: true })
  bytes!: number;

  @Prop({
    type: String,
    enum: ReferenceSource,
    default: ReferenceSource.Uploaded,
  })
  source!: ReferenceSource;

  @Prop({ type: String })
  poseBin?: string;

  @Prop({ type: Number })
  quality?: number;

  @Prop({ type: [String], default: [] })
  vectorIds!: string[];

  @Prop({ type: String })
  modelVersion?: string;

  @Prop({
    type: String,
    enum: EnrollmentStatus,
    default: EnrollmentStatus.Pending,
  })
  enrollmentStatus!: EnrollmentStatus;

  @Prop({ type: [String], default: undefined })
  modalities?: ReferenceModality[];

  @Prop({ type: String })
  rejectReason?: string;

  @Prop({ type: String, required: true })
  uploadedBy!: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ReferenceImageSchema =
  SchemaFactory.createForClass(ReferenceImage);

ReferenceImageSchema.index({ caseId: 1, createdAt: -1 });
ReferenceImageSchema.index({ deletedAt: 1 });
