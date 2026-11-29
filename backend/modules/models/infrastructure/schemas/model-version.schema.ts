import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ModelVersionStatus = 'pending' | 'active' | 'retired';

@Schema({ collection: 'model_versions', timestamps: true })
export class ModelVersionDocument {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  version!: string;

  @Prop({
    required: true,
    enum: ['pending', 'active', 'retired'],
    default: 'pending',
  })
  status!: ModelVersionStatus;

  @Prop({ type: Object, default: {} })
  metrics!: Record<string, unknown>;
}

export type ModelVersionHydratedDocument =
  HydratedDocument<ModelVersionDocument>;
export const ModelVersionSchema =
  SchemaFactory.createForClass(ModelVersionDocument);
ModelVersionSchema.index({ name: 1, version: 1 }, { unique: true });
