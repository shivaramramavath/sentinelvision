import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'model_metrics_daily' })
export class ModelMetricDaily {
  @Prop({ required: true })
  date!: string;

  @Prop({ required: true })
  modelVersion!: string;

  @Prop()
  cameraId?: string;

  @Prop({ default: 0 })
  candidates!: number;

  @Prop({ type: Object, default: {} })
  bandMix!: Record<string, number>;

  @Prop({ default: 0 })
  confirmed!: number;

  @Prop({ default: 0 })
  rejected!: number;

  @Prop({ default: 0 })
  hardNegativeRate!: number;

  @Prop({ default: 0 })
  autoVerifiedOverrides!: number;

  @Prop({ default: 0 })
  autoVerifiedTotal!: number;

  @Prop()
  psi?: number;

  @Prop()
  ks?: number;
}

export type ModelMetricDailyDocument = HydratedDocument<ModelMetricDaily>;
export const ModelMetricDailySchema =
  SchemaFactory.createForClass(ModelMetricDaily);

ModelMetricDailySchema.index(
  { date: 1, modelVersion: 1, cameraId: 1 },
  { unique: true, name: 'uq_model_metrics_daily_date_ver_cam' },
);
