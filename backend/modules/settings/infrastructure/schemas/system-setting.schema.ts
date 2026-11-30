import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'system_settings' })
export class SystemSetting {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ type: Object, required: true })
  value!: unknown;

  @Prop({ required: true })
  updatedBy!: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type SystemSettingDocument = HydratedDocument<SystemSetting> & {
  createdAt: Date;
  updatedAt: Date;
};

export const SystemSettingSchema = SchemaFactory.createForClass(SystemSetting);
