import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  CaseGender,
  CasePriority,
  CaseStatus,
} from '../../domain/enums/case.enums.js';

export type CaseDocument = HydratedDocument<Case>;

@Schema({ collection: 'cases', timestamps: true })
export class Case {
  @Prop({ type: String, required: true, unique: true })
  caseNumber!: string;

  @Prop({ type: String, required: true, trim: true })
  personName!: string;

  @Prop({ type: Number, min: 0, max: 120 })
  age?: number;

  @Prop({ type: String, enum: CaseGender })
  gender?: CaseGender;

  @Prop({ type: Number, min: 0, max: 300 })
  heightCm?: number;

  @Prop({ type: String, trim: true })
  clothing?: string;

  @Prop({ type: String, trim: true })
  bag?: string;

  @Prop({ type: String, trim: true })
  distinguishingMarks?: string;

  @Prop({
    type: {
      placeText: { type: String, required: true },
      location: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number],
          required: true,
        },
      },
      time: { type: Date, required: true },
    },
    _id: false,
  })
  lastSeen?: {
    placeText: string;
    location: {
      type: 'Point';
      coordinates: [number, number]; // [lng, lat]
    };
    time: Date;
  };

  @Prop({
    type: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      relation: { type: String, required: true },
    },
    _id: false,
  })
  reporter?: {
    name: string;
    phone: string;
    relation: string;
  };

  @Prop({
    type: String,
    enum: CaseStatus,
    default: CaseStatus.Draft,
    index: true,
  })
  status!: CaseStatus;

  @Prop({
    type: String,
    enum: CasePriority,
    default: CasePriority.Normal,
    index: true,
  })
  priority!: CasePriority;

  @Prop({ type: String, required: true })
  createdBy!: string;

  @Prop({ type: Date })
  activatedAt?: Date;

  @Prop({ type: String })
  closedBy?: string;

  @Prop({ type: Date })
  closedAt?: Date;

  @Prop({ type: String })
  closeReason?: string;

  @Prop({ type: Boolean, default: true })
  autoVerify!: boolean;

  @Prop({ type: Boolean, default: false })
  allowTraining!: boolean;

  @Prop({ type: String })
  trainingConsentRef?: string;

  @Prop({ type: Date })
  trainingWithdrawnAt?: Date;

  @Prop({ type: Boolean, default: false })
  legalHold!: boolean;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CaseSchema = SchemaFactory.createForClass(Case);

CaseSchema.index({ caseNumber: 1 }, { unique: true });
CaseSchema.index({ status: 1, priority: -1, createdAt: -1 });
CaseSchema.index({ personName: 'text' });
CaseSchema.index({ deletedAt: 1 });
