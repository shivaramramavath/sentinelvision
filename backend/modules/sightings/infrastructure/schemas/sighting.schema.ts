import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type {
  SightingDecision,
  SightingLocation,
} from '../../domain/entities/sighting.entity.js';
import { SightingStatus } from '../../domain/enums/sighting.enums.js';

@Schema({ timestamps: true, collection: 'sightings' })
export class Sighting {
  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop({ required: true, index: true })
  cameraId!: string;

  @Prop({ required: true })
  firstSeenUtc!: Date;

  @Prop({ required: true, index: true })
  lastSeenUtc!: Date;

  @Prop({ default: 1 })
  frameCount!: number;

  @Prop({ default: 1 })
  candidateCount!: number;

  @Prop({
    type: { lat: Number, lng: Number, cameraName: String },
    required: true,
  })
  location!: SightingLocation;

  @Prop({
    required: true,
    enum: Object.values(SightingStatus),
    default: SightingStatus.Unverified,
    index: true,
  })
  status!: SightingStatus;

  @Prop({ type: Object, default: null })
  decision!: SightingDecision | null;

  @Prop({ type: [String], default: [] })
  candidateIds!: string[];

  @Prop({ required: true })
  bestProbability!: number;

  @Prop({ required: true })
  band!: string;

  @Prop({ default: 0 })
  bestFaceQuality!: number;

  @Prop({ default: 0 })
  bestBodyQuality!: number;

  @Prop({ default: false })
  spotCheck!: boolean;

  @Prop({ type: String, default: null })
  reviewedBy!: string | null;

  @Prop({ type: Date, default: null })
  reviewedAt!: Date | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type SightingDocument = HydratedDocument<Sighting> & {
  createdAt: Date;
  updatedAt: Date;
};

export const SightingSchema = SchemaFactory.createForClass(Sighting);
SightingSchema.index({ caseId: 1, firstSeenUtc: 1 });
SightingSchema.index({ status: 1, caseId: 1 });
SightingSchema.index({ cameraId: 1, lastSeenUtc: -1 });
