import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type {
  Bands,
  ThresholdScope,
  VerifyThresholds,
} from '../../domain/entities/threshold-profile.entity.js';

@Schema({ collection: 'threshold_profiles', timestamps: true })
export class ThresholdProfileDocument {
  @Prop({
    type: String,
    enum: ['default', 'site', 'camera_group'],
    default: 'default',
  })
  scope!: ThresholdScope;

  @Prop()
  scopeRef?: string;

  @Prop({
    type: { low: Number, medium: Number, high: Number },
    required: true,
  })
  bands!: Bands;

  @Prop({
    type: { low: Number, medium: Number, high: Number },
    required: true,
  })
  reidOnlyBands!: Bands;

  @Prop({
    type: { auto: Number, faceOnlyStrict: Number, margin: Number },
    required: true,
  })
  verify!: VerifyThresholds;

  @Prop({ default: true })
  active!: boolean;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ThresholdProfileHydratedDocument =
  HydratedDocument<ThresholdProfileDocument>;
export const ThresholdProfileSchema = SchemaFactory.createForClass(
  ThresholdProfileDocument,
);
ThresholdProfileSchema.index({ scope: 1, scopeRef: 1, active: 1 });
