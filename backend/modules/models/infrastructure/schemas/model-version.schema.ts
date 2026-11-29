import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { ModelVersionStatus } from '../../domain/entities/model-version.entity.js';

@Schema({ collection: 'model_versions', timestamps: true })
export class ModelVersionDocument {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  version!: string;

  @Prop({
    type: String,
    required: true,
    enum: ['pending', 'active', 'retired'],
    default: 'pending',
  })
  status!: ModelVersionStatus;

  @Prop({ type: Object, default: {} })
  metrics!: Record<string, number>;

  @Prop({ default: '' })
  datasetSha256!: string;

  @Prop()
  embeddingDim?: number;

  @Prop()
  embeddingVersion?: string;

  @Prop()
  activatedBy?: string;

  @Prop()
  activatedAt?: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ModelVersionHydratedDocument =
  HydratedDocument<ModelVersionDocument>;
export const ModelVersionSchema =
  SchemaFactory.createForClass(ModelVersionDocument);
ModelVersionSchema.index({ name: 1, version: 1 }, { unique: true });
ModelVersionSchema.index({ name: 1, status: 1 });
