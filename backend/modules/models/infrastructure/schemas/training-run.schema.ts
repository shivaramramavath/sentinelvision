import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'training_runs' })
export class TrainingRun {
  @Prop({ required: true, enum: ['fusion', 'reid'] })
  type!: 'fusion' | 'reid';

  @Prop()
  datasetVersion?: string;

  @Prop({
    required: true,
    enum: ['skipped', 'pending_approval', 'failed'],
  })
  status!: 'skipped' | 'pending_approval' | 'failed';

  @Prop()
  reason?: string;

  @Prop()
  mlflowRunId?: string;

  @Prop({ type: Object })
  gateReport?: Record<string, unknown>;
}

export type TrainingRunDocument = HydratedDocument<TrainingRun> & {
  createdAt: Date;
  updatedAt: Date;
};

export const TrainingRunSchema = SchemaFactory.createForClass(TrainingRun);
TrainingRunSchema.index({ createdAt: -1 });
