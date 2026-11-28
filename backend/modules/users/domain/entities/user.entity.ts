import {
  BaseEntity,
  type BaseEntityProps,
} from '../../../../libs/core/domain/entities/base.entity.js';
import { Role, UserStatus } from '../enums/user.enums.js';

export interface AuthProviderLink {
  provider: string;
  providerId: string;
}

export interface UserEntityProps extends BaseEntityProps {
  email: string;
  passwordHash?: string;
  name: string;
  role: Role;
  status: UserStatus;
  emailVerified: boolean;
  providers: AuthProviderLink[];
  lastLoginAt?: Date;
}

export class UserEntity extends BaseEntity {
  readonly email: string;
  readonly passwordHash?: string;
  readonly name: string;
  readonly role: Role;
  readonly status: UserStatus;
  readonly emailVerified: boolean;
  readonly providers: AuthProviderLink[];
  readonly lastLoginAt?: Date;

  constructor(props: UserEntityProps) {
    super(props);
    this.email = props.email.trim().toLowerCase();
    this.passwordHash = props.passwordHash;
    this.name = props.name.trim();
    this.role = props.role;
    this.status = props.status;
    this.emailVerified = props.emailVerified;
    this.providers = props.providers;
    this.lastLoginAt = props.lastLoginAt;
  }
}
