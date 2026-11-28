import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';

export type CameraDeviceDocument = HydratedDocument<CameraDevice>;

@Schema({ collection: 'camera_devices', timestamps: true })
export class CameraDevice {
  @Prop({ type: String, required: true, index: true })
  ownerId!: string;

  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: String, required: true })
  fingerprint!: string;

  @Prop({ type: String, default: '' })
  userAgent!: string;

  @Prop({
    type: String,
    enum: ApprovalStatus,
    default: ApprovalStatus.Pending,
    index: true,
  })
  approvalStatus!: ApprovalStatus;

  @Prop({ type: String })
  approvedBy?: string;

  @Prop({ type: Date })
  approvedAt?: Date;

  @Prop({ type: String })
  cameraId?: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CameraDeviceSchema = SchemaFactory.createForClass(CameraDevice);
CameraDeviceSchema.index(
  { ownerId: 1, approvalStatus: 1 },
  { name: 'idx_owner_status' },
);
