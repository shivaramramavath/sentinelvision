import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'training_datasets' })
export class TrainingDataset {
  @Prop({ required: true, unique: true })
  version!: string;

  @Prop({ required: true })
  manifestSha256!: string;

  @Prop({ type: Object, default: {} })
  counts!: Record<string, number>;

  @Prop({ type: [String], default: [] })
  caseIds!: string[];

  @Prop({ type: Object, default: {} })
  splits!: Record<string, string[]>;

  @Prop({ required: true })
  createdBy!: string;

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type TrainingDatasetDocument = HydratedDocument<TrainingDataset> & {
  createdAt: Date;
  updatedAt: Date;
};

export const TrainingDatasetSchema =
  SchemaFactory.createForClass(TrainingDataset);
