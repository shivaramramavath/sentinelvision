import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true, collection: 'reviews' })
export class Review {
  @Prop({ index: true })
  candidateId?: string;

  @Prop({ index: true })
  sightingId?: string;

  @Prop({ required: true })
  reviewerId!: string;

  @Prop({ required: true, enum: ['confirmed', 'rejected'] })
  decision!: 'confirmed' | 'rejected';

  @Prop()
  note?: string;

  @Prop({ type: String, default: null })
  secondApproverId!: string | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type ReviewDocument = HydratedDocument<Review> & {
  createdAt: Date;
  updatedAt: Date;
};

export const ReviewSchema = SchemaFactory.createForClass(Review);
