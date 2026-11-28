import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { Role, UserStatus } from '../../domain/enums/user.enums.js';

@Schema({ collection: 'users', timestamps: true, autoIndex: false })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop()
  passwordHash?: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ type: String, enum: Role, default: Role.Viewer })
  role!: Role;

  @Prop({ type: String, enum: UserStatus, default: UserStatus.Pending })
  status!: UserStatus;

  @Prop({ default: false })
  emailVerified!: boolean;

  @Prop({
    type: [{ provider: String, providerId: String, _id: false }],
    default: [],
  })
  providers!: Array<{ provider: string; providerId: string }>;

  @Prop()
  lastLoginAt?: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ email: 1 }, { unique: true, name: 'uq_email' });
UserSchema.index({ role: 1, status: 1 }, { name: 'idx_role_status' });
