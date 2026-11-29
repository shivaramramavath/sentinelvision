import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  NotificationSeverity,
  NotificationType,
} from '../../domain/enums/alert.enums.js';

@Schema({ timestamps: true, collection: 'notifications' })
export class Notification {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true, enum: Object.values(NotificationType) })
  type!: NotificationType;

  @Prop({
    required: true,
    enum: Object.values(NotificationSeverity),
    default: NotificationSeverity.Info,
  })
  severity!: NotificationSeverity;

  @Prop({ default: false })
  actionRequired!: boolean;

  @Prop({ required: true })
  title!: string;

  @Prop()
  body?: string;

  @Prop({ index: true })
  caseId?: string;

  @Prop()
  candidateId?: string;

  @Prop()
  sightingId?: string;

  @Prop()
  band?: string;

  @Prop({ type: [String], default: [] })
  reasons!: string[];

  @Prop({ type: Date, default: null })
  readAt!: Date | null;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type NotificationDocument = HydratedDocument<Notification> & {
  createdAt: Date;
  updatedAt: Date;
};

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
NotificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 180 * 24 * 3600 },
);
