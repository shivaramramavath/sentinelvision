import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'reports' })
export class Report {
  @Prop({ required: true, index: true })
  caseId!: string;

  @Prop({
    required: true,
    enum: ['queued', 'ready', 'failed'],
    default: 'queued',
  })
  status!: 'queued' | 'ready' | 'failed';

  @Prop()
  publicId?: string;

  @Prop()
  sha256?: string;

  @Prop({ required: true })
  requestedBy!: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type ReportDocument = HydratedDocument<Report> & {
  createdAt: Date;
  updatedAt: Date;
};

export const ReportSchema = SchemaFactory.createForClass(Report);
