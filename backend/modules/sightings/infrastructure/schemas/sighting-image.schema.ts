import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { SightingImageKind } from '../../domain/enums/sighting.enums.js';

@Schema({ timestamps: true, collection: 'sighting_images' })
export class SightingImage {
  @Prop({ required: true, index: true })
  sightingId!: string;

  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop({ required: true, enum: Object.values(SightingImageKind) })
  kind!: SightingImageKind;

  @Prop({ required: true })
  publicId!: string;

  @Prop({ required: true })
  sha256!: string;

  @Prop({ type: Number, default: null })
  quality!: number | null;

  @Prop({ type: Number, default: null })
  ledgerSeq!: number | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type SightingImageDocument = HydratedDocument<SightingImage> & {
  createdAt: Date;
  updatedAt: Date;
};

export const SightingImageSchema = SchemaFactory.createForClass(SightingImage);
SightingImageSchema.index({ sightingId: 1, kind: 1 });
