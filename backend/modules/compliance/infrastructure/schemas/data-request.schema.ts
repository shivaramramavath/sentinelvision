import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'data_requests' })
export class DataRequest {
  @Prop({ required: true, enum: ['access', 'erasure'] })
  type!: 'access' | 'erasure';

  @Prop({ required: true, index: true })
  subjectRef!: string;

  @Prop({
    required: true,
    enum: ['open', 'in_progress', 'done', 'rejected'],
    default: 'open',
  })
  status!: 'open' | 'in_progress' | 'done' | 'rejected';

  @Prop()
  handledBy?: string;

  @Prop()
  notes?: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type DataRequestDocument = HydratedDocument<DataRequest> & {
  createdAt: Date;
  updatedAt: Date;
};

export const DataRequestSchema = SchemaFactory.createForClass(DataRequest);
