import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type {
  JourneyPath,
  JourneyStep,
} from '../../domain/interfaces/journey-strategy.interface.js';

@Schema({ timestamps: true, collection: 'journeys' })
export class Journey {
  @Prop({ required: true, unique: true })
  caseId!: string;

  @Prop({ type: Object, required: true })
  best!: JourneyPath;

  @Prop({ type: [Object], default: [] })
  alternatives!: JourneyPath[];

  @Prop({ type: [Object], default: [] })
  tentative!: JourneyStep[];

  @Prop({ required: true })
  computedAt!: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type JourneyDocument = HydratedDocument<Journey> & {
  createdAt: Date;
  updatedAt: Date;
};

export const JourneySchema = SchemaFactory.createForClass(Journey);
