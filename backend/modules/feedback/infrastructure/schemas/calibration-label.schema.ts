import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'calibration_labels' })
export class CalibrationLabel {
  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop()
  candidateId?: string;

  @Prop()
  sightingId?: string;

  @Prop({ type: Object, default: {} })
  features!: Record<string, number>;

  @Prop({ required: true, enum: [0, 1] })
  label!: 0 | 1;

  @Prop({ required: true })
  source!: string;

  @Prop({ default: 'gold' })
  quality?: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type CalibrationLabelDocument = HydratedDocument<CalibrationLabel> & {
  createdAt: Date;
  updatedAt: Date;
};

export const CalibrationLabelSchema =
  SchemaFactory.createForClass(CalibrationLabel);
