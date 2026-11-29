import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'verification_settings' })
export class VerificationSettings {
  @Prop({ required: true, unique: true, default: 'singleton' })
  key!: string;

  @Prop({ default: true })
  globalEnabled!: boolean;

  @Prop({ default: 0.1 })
  spotCheckRate!: number;

  @Prop({
    type: {
      auto: { type: Number, default: 0.9 },
      faceOnlyStrict: { type: Number, default: 0.95 },
      margin: { type: Number, default: 0.12 },
    },
    default: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
    _id: false,
  })
  thresholds!: { auto: number; faceOnlyStrict: number; margin: number };

  @Prop({ default: 6 })
  segmentGapHours!: number;

  @Prop({ default: 5 })
  dwellMergeMinutes!: number;

  @Prop({ default: 0.15 })
  overrideRateLimit!: number;

  @Prop({ default: 50 })
  overrideWindow!: number;

  @Prop({ default: 10 })
  reminderMinutes!: number;

  @Prop({ default: 30 })
  escalationMinutes!: number;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type VerificationSettingsDocument =
  HydratedDocument<VerificationSettings> & {
    createdAt: Date;
    updatedAt: Date;
  };

export const VerificationSettingsSchema =
  SchemaFactory.createForClass(VerificationSettings);
