import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'shadow_reports' })
export class ShadowReport {
  @Prop({ required: true })
  date!: string;

  @Prop({ required: true })
  candidateVersion!: string;

  @Prop({ required: true, default: 1 })
  agreementRate!: number;

  @Prop({ required: true, default: 0 })
  scoreDeltaMean!: number;

  @Prop({ required: true, default: 0 })
  wouldEmit!: number;

  @Prop({ required: true, default: 0 })
  activeEmit!: number;

  @Prop({ type: Object, default: {} })
  perCamera!: Record<string, Record<string, number>>;
}

export type ShadowReportDocument = HydratedDocument<ShadowReport> & {
  createdAt: Date;
  updatedAt: Date;
};

export const ShadowReportSchema = SchemaFactory.createForClass(ShadowReport);
ShadowReportSchema.index(
  { date: 1, candidateVersion: 1 },
  { unique: true, name: 'uq_shadow_reports_date_version' },
);
