export const AUTH_EVENTS = {
  UserRegistered: 'auth.user.registered',
  EmailVerified: 'auth.email.verified',
  PasswordChanged: 'auth.password.changed',
} as const;

export class UserRegistered {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class EmailVerified {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class PasswordChanged {
  readonly occurredAt: Date;

  constructor(
    public readonly userId: string,
    public readonly email: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
