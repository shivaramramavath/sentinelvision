import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { CameraStatus, CameraType } from '../../domain/enums/camera.enums.js';

export type CameraDocument = HydratedDocument<Camera>;

@Schema({ collection: 'cameras', timestamps: true })
export class Camera {
  @Prop({ type: String, enum: CameraType, required: true })
  type!: CameraType;

  @Prop({ type: String, required: true, unique: true, trim: true })
  name!: string;

  @Prop({ type: String })
  description?: string;

  @Prop({
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  })
  location!: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };

  @Prop({ type: Number, min: 0, max: 359, required: true })
  heading!: number;

  @Prop({ type: Number, min: 10, max: 360, required: true })
  fovDeg!: number;

  @Prop({ type: Number, default: 40, min: 5, max: 300 })
  rangeM!: number;

  @Prop({ type: String })
  rtspUrlEncrypted?: string;

  @Prop({ type: String })
  deviceId?: string;

  @Prop({
    type: {
      ingest: { type: String, required: true },
      preview: { type: String, required: true },
      ai: { type: String, required: true },
    },
    _id: false,
  })
  streamPaths?: {
    ingest: string;
    preview: string;
    ai: string;
  };

  @Prop({ type: Number, default: 0 })
  clockOffsetMs!: number;

  @Prop({
    type: [
      {
        theta: { type: Number, required: true },
        rtt: { type: Number, required: true },
        at: { type: Date, required: true },
      },
    ],
    default: [],
    _id: false,
  })
  clockSamples?: { theta: number; rtt: number; at: Date }[];

  @Prop({ type: Date })
  clockSyncedAt?: Date;

  @Prop({ type: String, enum: ['auto', 'manual'], default: 'auto' })
  clockOffsetSource?: 'auto' | 'manual';

  @Prop({ type: String, enum: CameraStatus, default: CameraStatus.Registered })
  status!: CameraStatus;

  @Prop({ type: Boolean, default: true })
  autoVerifyEnabled!: boolean;

  @Prop({ type: Date })
  lastHeartbeatAt?: Date;

  @Prop({ type: String, required: true })
  createdBy!: string;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CameraSchema = SchemaFactory.createForClass(Camera);

CameraSchema.index({ location: '2dsphere' }, { name: 'idx_location_2dsphere' });
CameraSchema.index({ status: 1, type: 1 }, { name: 'idx_status_type' });
CameraSchema.index({ name: 1 }, { unique: true, name: 'uq_name' });
